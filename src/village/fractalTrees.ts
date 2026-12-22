import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface FractalTreeGeometries {
  woodGeo: THREE.BufferGeometry;
  leafGeo: THREE.BufferGeometry;
}

const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _scale = new THREE.Vector3(1, 1, 1);
const _euler = new THREE.Euler();

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates a recursive 3D fractal branching tree (L-system style) paired with
 * alpha-masked botanical leaf-card clusters mounted at terminal twigs.
 *
 * Returns two merged geometries suitable for low-draw-call `InstancedMesh` rendering:
 * - `woodGeo`: tapered recursive trunk, boughs, limbs, and twigs
 * - `leafGeo`: crossed angled alpha-cutout leaf cards with radial/height vertex AO
 */
export function buildFractalTreeTemplate(seed = 4093, maxDepth = 4): FractalTreeGeometries {
  const rand = seededRand(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];
  const crownTips: { pos: THREE.Vector3; radius: number }[] = [];

  // Shared curved quad card helper with UVs and radial vertex AO
  const makeLeafCard = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    size: number,
    roll: number,
    aoShade: number,
  ) => {
    const plane = new THREE.PlaneGeometry(size, size, 1, 2).toNonIndexed();
    const pos = plane.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      // Slight convex botanical cup/curl so cards catch directional sunlight organically
      const curl = -0.14 * size * ((lx * lx) / Math.max(0.01, size * size * 0.25)) + 0.06 * ly;
      pos.setZ(i, curl);

      const tipBoost = THREE.MathUtils.clamp((ly / size + 0.5) * 0.35 + aoShade, 0.36, 1.0);
      col.setRGB(tipBoost * 0.94, tipBoost, tipBoost * 0.88);
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    plane.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    plane.translate(0, size * 0.32, 0);
    plane.computeVertexNormals();

    _quat.setFromUnitVectors(_up, dir.clone().normalize());
    const rollQuat = new THREE.Quaternion().setFromAxisAngle(dir.clone().normalize(), roll);
    _quat.premultiply(rollQuat);
    _mat4.compose(origin, _quat, _scale);
    plane.applyMatrix4(_mat4);
    leafParts.push(plane);
  };

  const growBranch = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    length: number,
    radiusBottom: number,
    depth: number,
  ) => {
    const normDir = dir.clone().normalize();
    const radiusTop = depth <= 1 ? radiusBottom * 0.52 : radiusBottom * 0.68;
    const radialSegs = depth >= maxDepth ? 7 : depth >= 2 ? 5 : 4;

    const segGeo = new THREE.CylinderGeometry(radiusTop, radiusBottom, length, radialSegs, 1).toNonIndexed();
    // Slight midpoint bend for natural organic silhouette on lower boughs
    if (depth >= 2) {
      const sPos = segGeo.attributes.position;
      for (let i = 0; i < sPos.count; i++) {
        const py = sPos.getY(i);
        const hNorm = py / length + 0.5;
        sPos.setX(i, sPos.getX(i) + Math.sin(hNorm * Math.PI) * length * 0.04 * (depth % 2 === 0 ? 1 : -1));
      }
      segGeo.computeVertexNormals();
    }

    const mid = origin.clone().addScaledVector(normDir, length * 0.5);
    _quat.setFromUnitVectors(_up, normDir);
    _mat4.compose(mid, _quat, _scale);
    segGeo.applyMatrix4(_mat4);
    woodParts.push(segGeo);

    const tip = origin.clone().addScaledVector(normDir, length * 0.94);

    if (depth <= 1) {
      crownTips.push({ pos: tip, radius: length });
      // Attach dense crossed alpha-masked leaf cards at terminal twigs (3 angles for 360° lush volume)
      const cardSize = 1.42 + rand() * 0.52;
      const aoBase = THREE.MathUtils.clamp((tip.y - 1.0) / 3.0, 0.36, 0.88);
      makeLeafCard(tip, normDir, cardSize, rand() * Math.PI * 2, aoBase);
      const crossDirA = normDir
        .clone()
        .add(new THREE.Vector3((rand() - 0.5) * 1.15, 0.22, (rand() - 0.5) * 1.15))
        .normalize();
      makeLeafCard(tip, crossDirA, cardSize * 0.94, rand() * Math.PI * 2 + 1.1, aoBase + 0.06);
      const crossDirB = new THREE.Vector3((rand() - 0.5) * 0.65, 0.85, (rand() - 0.5) * 0.65).normalize();
      makeLeafCard(tip, crossDirB, cardSize * 0.88, rand() * Math.PI * 2 + 2.2, aoBase + 0.12);
      return;
    }

    // Secondary canopy tuft cards along upper-mid branches so interior crown feels full and grounded
    if (depth === 2) {
      crownTips.push({ pos: mid, radius: length * 0.85 });
      makeLeafCard(mid, normDir, 1.15 + rand() * 0.35, rand() * Math.PI * 2, 0.44);
      const sideDir = new THREE.Vector3((rand() - 0.5) * 0.9, 0.55, (rand() - 0.5) * 0.9).normalize();
      makeLeafCard(tip, sideDir, 1.05 + rand() * 0.3, rand() * Math.PI * 2 + 1.5, 0.52);
    }

    const childCount = depth === maxDepth ? 3 : depth === maxDepth - 1 ? 2 + (rand() > 0.38 ? 1 : 0) : 2;
    const baseAzimuth = rand() * Math.PI * 2;
    for (let c = 0; c < childCount; c++) {
      const az = baseAzimuth + (c * Math.PI * 2) / childCount + (rand() - 0.5) * 0.45;
      const spread = depth === maxDepth ? 0.56 + rand() * 0.22 : 0.48 + rand() * 0.28;

      const tangent = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
      const childDir = normDir
        .clone()
        .multiplyScalar(Math.cos(spread))
        .addScaledVector(tangent, Math.sin(spread))
        .add(new THREE.Vector3(0, 0.22, 0)) // gentle phototropism toward sunlight
        .normalize();

      const childLen = length * (0.68 + rand() * 0.14);
      // Leonardo da Vinci area-preserving branch tapering
      const childRad = radiusTop * (0.76 + rand() * 0.12);
      growBranch(tip, childDir, childLen, childRad, depth - 1);
    }
  };

  // Root flare collar
  const flareGeo = new THREE.CylinderGeometry(0.18, 0.32, 0.36, 7).toNonIndexed();
  flareGeo.translate(0, 0.16, 0);
  woodParts.push(flareGeo);

  // Start recursive growth from main gnarled trunk
  growBranch(
    new THREE.Vector3(0, 0.18, 0),
    new THREE.Vector3((rand() - 0.5) * 0.08, 1, (rand() - 0.5) * 0.08),
    1.18,
    0.2,
    maxDepth,
  );

  // Crown apex leaf cards for lush rounded silhouette from aerial & ground camera angles
  if (crownTips.length > 0) {
    const center = new THREE.Vector3();
    for (const ct of crownTips) center.add(ct.pos);
    center.divideScalar(crownTips.length);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + rand() * 0.35;
      const radial = k % 2 === 0 ? 0.48 : 0.26;
      const capOrigin = center.clone().add(
        new THREE.Vector3(Math.cos(a) * radial, 0.16 + rand() * 0.32, Math.sin(a) * radial),
      );
      const capDir = new THREE.Vector3(Math.cos(a) * 0.42, 0.88, Math.sin(a) * 0.42).normalize();
      makeLeafCard(capOrigin, capDir, 1.38 + rand() * 0.34, a, 0.68 + (k % 3) * 0.08);
    }
  }

  const woodGeo = mergeGeometries(woodParts, false);
  const leafGeo = mergeGeometries(leafParts, false);
  woodParts.forEach((p) => p.dispose());
  leafParts.forEach((p) => p.dispose());
  return { woodGeo, leafGeo };
}

/**
 * Crossed curved frond cluster geometry for alpha-masked coastal reeds and cattails.
 */
export function buildReedClusterGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const angles = [0, Math.PI / 3, (Math.PI * 2) / 3];
  for (let i = 0; i < angles.length; i++) {
    const card = new THREE.PlaneGeometry(0.95, 1.05, 1, 2).toNonIndexed();
    card.translate(0, 0.48, 0);
    _euler.set(0.08 * (i - 1), angles[i], 0.04 * (i % 2 === 0 ? 1 : -1));
    _quat.setFromEuler(_euler);
    _mat4.compose(new THREE.Vector3(0, 0, 0), _quat, _scale);
    card.applyMatrix4(_mat4);
    parts.push(card);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * High-subdivision sculpted rock outcrop geometry with smooth UVs designed for
 * real vertex displacement mapping (`mats.displacedRock`).
 */
export function buildDisplacedCoastalRockGeo(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.75, 14, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    // Flatten underside slightly so crags seat naturally into terrain & shoreline
    const squashY = vy < 0 ? 0.55 : 0.78;
    pos.setXYZ(i, vx * 1.24, vy * squashY, vz * 1.04);
  }
  geo.computeVertexNormals();
  return geo;
}
