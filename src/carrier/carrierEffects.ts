import * as THREE from 'three';
import { buildErodedIslandTerrain } from './atmosphereAndTerrain';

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
  _displacementTex: THREE.CanvasTexture,
): THREE.Group {
  const group = new THREE.Group();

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

  // Baked hydraulically eroded headland terrain with texture-splatting PBR shader
  const eroded = buildErodedIslandTerrain(82, 56, 13.8);
  group.add(eroded.mesh);
  group.userData.erodedDispose = eroded.dispose;

  // Small distant coastal lighthouse tower perched cleanly on eastern eroded peak
  const lhX = 16.0;
  const lhZ = -2.2;
  const lhBaseY = eroded.sampleHeight(lhX, lhZ);
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 1.05, 7.5, 10),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 }),
  );
  tower.position.set(lhX, lhBaseY + 3.4, lhZ);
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
  lamp.position.set(lhX, lhBaseY + 7.5, lhZ);
  group.add(lamp);

  // 7 Recursive 3D Fractal Trees seated flush onto eroded terrain heightmap
  const treeSpots: [number, number, number, number][] = [
    [-14, 4.5, 1.25, 101],
    [-9.5, -1.2, 1.45, 207],
    [-3.5, 5.2, 1.15, 313],
    [1.8, -3.5, 1.32, 419],
    [-16.5, -2.8, 1.1, 523],
    [8.2, 2.5, 1.22, 641],
    [11.8, 1.2, 1.05, 757],
  ];
  for (const [tx, tz, scale, seed] of treeSpots) {
    const ty = eroded.sampleHeight(tx, tz);
    if (ty < 1.2) continue;
    const t = buildFractalTree(foliageMat, barkMat, seed);
    t.position.set(tx, ty - 0.15, tz);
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
  shiftZ: (dz: number) => void;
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

  const shiftZ = (dz: number) => {
    for (let i = 0; i < maxCount; i++) {
      startPos[i * 3 + 2] += dz;
    }
    posAttr.needsUpdate = true;
  };

  return {
    points,
    emit,
    update,
    shiftZ,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

export interface WorldWakeRibbon {
  mesh: THREE.Mesh;
  push: (sternX: number, sternZ: number, yaw?: number) => void;
  shiftZ: (dz: number) => void;
  dispose: () => void;
}

/**
 * True World-Space Trailing Kelvin V-Wake & Prop-Wash Foam Ribbon.
 * Records real world-space stern coordinates as each vessel physically advances forward,
 * so the frothy wake stays where the ship actually was, widens organically, and fades astern.
 */
export function createWorldWakeRibbon(
  wakeTex: THREE.CanvasTexture,
  segments = 42,
  sternHalfWidth = 3.2,
  spreadFactor = 2.8,
  opacity = 0.62,
): WorldWakeRibbon {
  const vertCount = segments * 2;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i < segments; i++) {
    const t = i / (segments - 1);
    uvs[i * 4] = 0;
    uvs[i * 4 + 1] = t;
    uvs[i * 4 + 2] = 1;
    uvs[i * 4 + 3] = t;
    if (i < segments - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: wakeTex },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float t = vUv.y; // 0 = stern, 1 = far astern
        float u = vUv.x; // 0..1 across width
        float edgeDist = abs(u - 0.5) * 2.0; // 0 center .. 1 outer edge

        // Crisp turbulent centerline prop-wash + sharper widening Kelvin V-wake chevron arms
        float texA = texture2D(uMap, vec2(u, t * 2.6)).a;
        float texB = texture2D(uMap, vec2(1.0 - u, t * 1.8)).r;
        float propCore = exp(-edgeDist * edgeDist * 8.2) * (1.0 - smoothstep(0.0, 0.82, t));
        float propBreak = smoothstep(0.16, 0.88, texA * 0.75 + texB * 0.35);
        float armPos = mix(0.42, 0.86, pow(t, 0.92));
        float kelvinArms = exp(-pow((edgeDist - armPos) * 6.8, 2.0)) * (1.0 - smoothstep(0.18, 0.96, t));
        float fade = smoothstep(0.0, 0.045, t) * (1.0 - smoothstep(0.58, 1.0, t));
        float edgeFade = 1.0 - smoothstep(0.84, 1.0, edgeDist);

        float wakeStrength = propCore * (0.42 + 0.78 * propBreak) + kelvinArms * (0.56 + 0.54 * texB);
        float alpha = clamp(wakeStrength * fade * edgeFade * uOpacity, 0.0, 0.94);
        if (alpha < 0.015) discard;
        vec3 col = mix(vec3(0.72, 0.85, 0.94), vec3(0.97, 0.99, 1.0), clamp(propCore * 0.75 + kelvinArms * 0.62, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  const historyX = new Float32Array(segments);
  const historyZ = new Float32Array(segments);
  const historyYaw = new Float32Array(segments);
  let initialized = false;

  const rebuild = () => {
    const pos = geo.attributes.position.array as Float32Array;
    for (let i = 0; i < segments; i++) {
      const t = i / (segments - 1);
      const halfW = sternHalfWidth * (1.0 + t * spreadFactor);
      const cy = Math.cos(historyYaw[i]);
      const sy = Math.sin(historyYaw[i]);
      const hx = historyX[i];
      const hz = historyZ[i];
      pos[i * 6] = hx - cy * halfW;
      pos[i * 6 + 1] = 0.24;
      pos[i * 6 + 2] = hz + sy * halfW;
      pos[i * 6 + 3] = hx + cy * halfW;
      pos[i * 6 + 4] = 0.24;
      pos[i * 6 + 5] = hz - sy * halfW;
    }
    geo.attributes.position.needsUpdate = true;
  };

  const push = (sternX: number, sternZ: number, yaw = 0) => {
    if (!initialized) {
      // Seed a realistic initial trail behind the vessel so frame 1 looks underway immediately
      for (let i = 0; i < segments; i++) {
        historyX[i] = sternX + Math.sin(yaw) * i * 1.45;
        historyZ[i] = sternZ + Math.cos(yaw) * i * 1.45;
        historyYaw[i] = yaw;
      }
      initialized = true;
      rebuild();
      return;
    }
    for (let i = segments - 1; i > 0; i--) {
      historyX[i] = historyX[i - 1];
      historyZ[i] = historyZ[i - 1];
      historyYaw[i] = historyYaw[i - 1];
    }
    historyX[0] = sternX;
    historyZ[0] = sternZ;
    historyYaw[0] = yaw;
    rebuild();
  };

  const shiftZ = (dz: number) => {
    for (let i = 0; i < segments; i++) {
      historyZ[i] += dz;
    }
    rebuild();
  };

  return {
    mesh,
    push,
    shiftZ,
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
