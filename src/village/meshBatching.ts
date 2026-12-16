import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface MergeStaticGroupOptions {
  skipObjects?: Set<THREE.Object3D>;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

/**
 * Merges static THREE.Mesh children under `group` by material and vertex attribute
 * signature to dramatically cut WebGL draw calls without altering visual appearance,
 * dynamic shared material color mutations, or excluded animated subtrees.
 */
export function mergeStaticGroupByMaterial(
  group: THREE.Object3D,
  disposables: THREE.BufferGeometry[],
  options?: MergeStaticGroupOptions
): void {
  const skipObjects = options?.skipObjects;
  group.updateMatrixWorld(true);
  const invGroupMatrix = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  const isSkipped = (obj: THREE.Object3D): boolean => {
    if (!skipObjects || skipObjects.size === 0) return false;
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== group) {
      if (skipObjects.has(cur)) return true;
      cur = cur.parent;
    }
    return false;
  };

  interface Bucket {
    material: THREE.Material;
    geometries: THREE.BufferGeometry[];
    castShadow: boolean;
    receiveShadow: boolean;
    sourceMeshes: THREE.Mesh[];
  }

  const buckets = new Map<string, Bucket>();

  const visit = (node: THREE.Object3D) => {
    if (node !== group && isSkipped(node)) return;

    if (node instanceof THREE.Mesh && !(node instanceof THREE.InstancedMesh)) {
      if (!Array.isArray(node.material) && node.geometry instanceof THREE.BufferGeometry) {
        const mat = node.material;
        // Never merge invisible raycast hitboxes or custom-shader helper meshes
        if (mat && mat.visible !== false) {
          let geom = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
          // Ensure position exists and drop extraneous attributes like tangent if mixed
          if (geom.attributes.position) {
            if (geom.attributes.tangent) {
              geom.deleteAttribute('tangent');
            }
            const hasNormal = Boolean(geom.attributes.normal);
            const hasUv = Boolean(geom.attributes.uv);
            const hasColor = Boolean(geom.attributes.color);
            const sig = `${mat.uuid}|${hasNormal ? 1 : 0}|${hasUv ? 1 : 0}|${hasColor ? 1 : 0}`;

            relMatrix.multiplyMatrices(invGroupMatrix, node.matrixWorld);
            geom.applyMatrix4(relMatrix);

            let bucket = buckets.get(sig);
            if (!bucket) {
              bucket = {
                material: mat,
                geometries: [],
                castShadow: false,
                receiveShadow: false,
                sourceMeshes: [],
              };
              buckets.set(sig, bucket);
            }
            bucket.geometries.push(geom);
            bucket.sourceMeshes.push(node);
            if (node.castShadow) bucket.castShadow = true;
            if (node.receiveShadow) bucket.receiveShadow = true;
          } else {
            geom.dispose();
          }
        }
      }
      // Recurse children in case a Mesh has child Meshes attached to it
      for (const child of node.children) {
        visit(child);
      }
      return;
    }

    for (const child of node.children) {
      visit(child);
    }
  };

  visit(group);

  for (const bucket of buckets.values()) {
    // Only worth merging if 2+ sub-meshes share this bucket, OR even 1 flattened mesh is fine,
    // but skipping singletons avoids extra transform work when already 1 mesh.
    if (bucket.geometries.length < 2) {
      for (const g of bucket.geometries) g.dispose();
      continue;
    }

    const merged = mergeGeometries(bucket.geometries, false);
    for (const g of bucket.geometries) g.dispose();

    if (!merged) continue;

    // Remove original source meshes from their parents
    for (const src of bucket.sourceMeshes) {
      if (src.parent) {
        src.parent.remove(src);
      }
    }

    const mergedMesh = new THREE.Mesh(merged, bucket.material);
    mergedMesh.castShadow = options?.castShadow ?? bucket.castShadow;
    mergedMesh.receiveShadow = options?.receiveShadow ?? bucket.receiveShadow;
    mergedMesh.matrixAutoUpdate = true;
    group.add(mergedMesh);
    disposables.push(merged);
  }
}
