import * as THREE from 'three';

/**
 * Upgrade Three.js 0.187 SHADOWMAP_TYPE_PCF chunk to a denser 9-tap Vogel disk soft PCSS filter
 * with per-pixel IGN rotation for buttery-smooth soft penumbras across the carrier deck & island.
 */
export function enablePcssSoftShadows(): void {
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (!chunk || chunk.includes('vogelDiskSample( 8, 9, phi )')) return;

  const targetBlock = `shadow = (
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
\t\t\t\t) * 0.2;`;

  const pcssReplacement = `// 9-tap PCSS-inspired dual-radius Vogel disk soft shadow filter
\t\t\t\tvec2 wideRadius = radius * 1.45;
\t\t\t\tshadow = (
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 9, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 9, phi ) * wideRadius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 9, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 9, phi ) * wideRadius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 9, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 5, 9, phi ) * wideRadius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 6, 9, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 7, 9, phi ) * wideRadius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 8, 9, phi ) * radius, shadowCoord.z ) )
\t\t\t\t) / 9.0;`;

  if (chunk.includes(targetBlock)) {
    THREE.ShaderChunk.shadowmap_pars_fragment = chunk.replace(targetBlock, pcssReplacement);
  }
}

/**
 * Recursive 3D Fractal Tree generator using branching tapering cylinders + alpha-masked leaf cards.
 * Placed tastefully on the distant coastal naval headland island far on the horizon.
 */
function buildFractalTree(
  foliageMat: THREE.MeshStandardMaterial,
  barkMat: THREE.MeshStandardMaterial,
  seed: number,
): THREE.Group {
  const tree = new THREE.Group();
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const leafGeo = new THREE.PlaneGeometry(2.3, 2.3);
  leafGeo.translate(0, 0.9, 0);

  const growBranch = (
    parent: THREE.Object3D,
    depth: number,
    length: number,
    radius: number,
  ) => {
    const segGeo = new THREE.CylinderGeometry(radius * 0.68, radius, length, depth > 1 ? 6 : 5);
    segGeo.translate(0, length * 0.5, 0);
    const branch = new THREE.Mesh(segGeo, barkMat);
    branch.castShadow = false;
    parent.add(branch);

    if (depth <= 0) {
      // Crossed alpha-masked foliage frond cards at terminal tips
      for (let i = 0; i < 3; i++) {
        const card = new THREE.Mesh(leafGeo, foliageMat);
        card.position.y = length * 0.85;
        card.rotation.y = (i * Math.PI) / 3 + rand() * 0.4;
        card.rotation.x = 0.25 + (rand() - 0.5) * 0.35;
        branch.add(card);
      }
      return;
    }

    const numKids = depth === 3 ? 3 : 2;
    for (let i = 0; i < numKids; i++) {
      const pivot = new THREE.Group();
      pivot.position.y = length * (0.86 + rand() * 0.14);
      pivot.rotation.y = (i * Math.PI * 2) / numKids + (rand() - 0.5) * 0.6;
      pivot.rotation.z = 0.36 + rand() * 0.32;
      branch.add(pivot);
      growBranch(pivot, depth - 1, length * (0.68 + rand() * 0.12), radius * 0.64);
    }
  };

  growBranch(tree, 3, 2.8 + rand() * 0.8, 0.34);
  return tree;
}

/**
 * Distant rocky naval headland island on the outer horizon populated with recursive fractal trees
 * and a tiny white coastal lighthouse beacon — grounds the strike group in a real maritime world!
 */
export function buildCoastalIslandWithFractalTrees(
  foliageAlphaTex: THREE.CanvasTexture,
  displacementTex: THREE.CanvasTexture,
): THREE.Group {
  const group = new THREE.Group();

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x5c6864,
    roughness: 0.92,
    metalness: 0.04,
    displacementMap: displacementTex,
    displacementScale: 0.9,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x3f623d,
    roughness: 0.94,
    metalness: 0.02,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x4b3b2d,
    roughness: 0.95,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x4d7c46,
    alphaMap: foliageAlphaTex,
    alphaTest: 0.44,
    side: THREE.DoubleSide,
    roughness: 0.82,
  });

  // Layered rocky headland landmass
  const mainGeo = new THREE.SphereGeometry(26, 20, 14);
  mainGeo.scale(1.55, 0.46, 0.95);
  const mainMass = new THREE.Mesh(mainGeo, rockMat);
  mainMass.position.y = -2.2;
  group.add(mainMass);

  const bluffGeo = new THREE.SphereGeometry(14, 16, 12);
  bluffGeo.scale(1.3, 0.56, 1.0);
  const bluff = new THREE.Mesh(bluffGeo, grassMat);
  bluff.position.set(-8, 3.8, 2);
  group.add(bluff);

  const ridgeGeo = new THREE.SphereGeometry(11, 14, 10);
  ridgeGeo.scale(1.2, 0.65, 0.9);
  const ridge = new THREE.Mesh(ridgeGeo, rockMat);
  ridge.position.set(16, 2.5, -2);
  group.add(ridge);

  // Small distant coastal lighthouse tower with warm emissive beacon (triggers subtle bloom!)
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 1.05, 7.5, 10),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 }),
  );
  tower.position.set(18, 9.5, -2.5);
  group.add(tower);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.65, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xfde68a),
      emissiveIntensity: 3.0,
      toneMapped: false,
    }),
  );
  lamp.position.set(18, 13.7, -2.5);
  group.add(lamp);

  // 7 Recursive 3D Fractal Trees perched naturally along the headland ridges
  const treeSpots: [number, number, number, number, number][] = [
    [-14, 8.6, 4.5, 1.25, 101],
    [-9.5, 10.6, -1.2, 1.45, 207],
    [-3.5, 9.8, 5.2, 1.15, 313],
    [1.8, 9.2, -3.5, 1.32, 419],
    [-16.5, 7.5, -2.8, 1.1, 523],
    [8.2, 7.8, 2.5, 1.22, 641],
    [13.0, 8.1, 1.2, 1.05, 757],
  ];
  for (const [tx, ty, tz, scale, seed] of treeSpots) {
    const t = buildFractalTree(foliageMat, barkMat, seed);
    t.position.set(tx, ty, tz);
    t.scale.setScalar(scale);
    group.add(t);
  }

  return group;
}

export interface FleetParticleSystem {
  points: THREE.Points;
  emit: (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    life: number,
    r: number,
    g: number,
    b: number,
  ) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

/**
 * High-performance GPU Vertex-Shader `THREE.Points` Particle System.
 * Physics integration (ballistic velocity, sea gravity, curl breeze drift, expansion & fade)
 * executes entirely on the GPU via `uTime` + birth attributes — zero CPU loop per frame!
 */
export function createFleetParticleSystem(
  softTex: THREE.CanvasTexture,
  maxCount = 520,
): FleetParticleSystem {
  const startPos = new Float32Array(maxCount * 3);
  const vel = new Float32Array(maxCount * 3);
  const colors = new Float32Array(maxCount * 3);
  const sizes = new Float32Array(maxCount);
  const birthTimes = new Float32Array(maxCount);
  const lives = new Float32Array(maxCount);

  let cursor = 0;
  let currentTime = 0;

  for (let i = 0; i < maxCount; i++) {
    startPos[i * 3 + 1] = -999;
    birthTimes[i] = -999;
    lives[i] = 0.001;
    sizes[i] = 1;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(startPos, 3));
  geo.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aBirth', new THREE.BufferAttribute(birthTimes, 1));
  geo.setAttribute('aLife', new THREE.BufferAttribute(lives, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: softTex },
      uTime: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      attribute vec3 aVel;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aBirth;
      attribute float aLife;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float age = uTime - aBirth;
        if (age < 0.0 || age >= aLife) {
          vAlpha = 0.0;
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          return;
        }
        float p = age / aLife;
        // GPU ballistic kinematics: velocity + subtle ocean breeze curl + gravity
        vec3 pPos = position + aVel * age;
        pPos.y -= 0.28 * age * age;
        pPos.x += sin(age * 3.1 + aBirth * 1.7) * 0.35 * p;
        pPos.z += cos(age * 2.4 + aBirth * 2.3) * 0.25 * p;

        vColor = aColor;
        vAlpha = sin(p * 3.14159265) * 0.65;
        vec4 mvPos = modelViewMatrix * vec4(pPos, 1.0);
        gl_PointSize = (aSize + age * 1.45) * (270.0 / max(-mvPos.z, 1.0));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * vAlpha;
        if (a < 0.02) discard;
        gl_FragColor = vec4(vColor * tex.rgb, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const velAttr = geo.attributes.aVel as THREE.BufferAttribute;
  const colAttr = geo.attributes.aColor as THREE.BufferAttribute;
  const sizeAttr = geo.attributes.aSize as THREE.BufferAttribute;
  const birthAttr = geo.attributes.aBirth as THREE.BufferAttribute;
  const lifeAttr = geo.attributes.aLife as THREE.BufferAttribute;

  const emit: FleetParticleSystem['emit'] = (x, y, z, vx, vy, vz, size, life, r, g, b) => {
    const i = cursor;
    cursor = (cursor + 1) % maxCount;
    startPos[i * 3] = x;
    startPos[i * 3 + 1] = y;
    startPos[i * 3 + 2] = z;
    vel[i * 3] = vx;
    vel[i * 3 + 1] = vy;
    vel[i * 3 + 2] = vz;
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
    sizes[i] = size;
    birthTimes[i] = currentTime;
    lives[i] = life;

    posAttr.needsUpdate = true;
    velAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    birthAttr.needsUpdate = true;
    lifeAttr.needsUpdate = true;
  };

  const update = (dt: number) => {
    currentTime += dt;
    mat.uniforms.uTime.value = currentTime;
  };

  return {
    points,
    emit,
    update,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

/** Subtle additive volumetric sun god-ray light shafts angling across the carrier strike group */
export function createVolumetricSunShafts(): THREE.Group {
  const group = new THREE.Group();
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xfff5e0) },
      uOpacity: { value: 0.032 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewPos))), 1.6);
        float vertical = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
        float alpha = edge * vertical * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const configs: [number, number, number, number, number][] = [
    [-16, 26, -12, 11, 68],
    [12, 30, -8, 14, 72],
    [34, 24, -18, 9, 64],
  ];
  for (const [x, y, z, rad, len] of configs) {
    const geo = new THREE.CylinderGeometry(rad * 0.35, rad, len, 12, 1, true);
    const cone = new THREE.Mesh(geo, shaftMat);
    cone.position.set(x, y, z);
    cone.rotation.z = 0.42;
    cone.rotation.x = -0.22;
    group.add(cone);
  }
  return group;
}
