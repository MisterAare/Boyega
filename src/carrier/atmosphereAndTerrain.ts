import * as THREE from 'three';

export type QualityTier = 'low' | 'med' | 'high';

export interface ErodedTerrainResult {
  mesh: THREE.Mesh;
  heightMap: THREE.DataTexture;
  flowMap: THREE.DataTexture;
  sampleHeight: (localX: number, localZ: number) => number;
  dispose: () => void;
}

/**
 * 1. Offline Droplet-Based Hydraulic Erosion + Cached Height/Flow Maps
 * Runs once at startup on a 64x64 coastal island grid (<10ms) to carve channels,
 * ridges, sediment deposits, and talus slopes with zero runtime CPU cost.
 */
function bakeHydraulicErosion(size = 64, droplets = 1100): {
  heights: Float32Array;
  flow: Float32Array;
  sediment: Float32Array;
} {
  const heights = new Float32Array(size * size);
  const flow = new Float32Array(size * size);
  const sediment = new Float32Array(size * size);

  // Deterministic pseudo-random helper
  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Seed multi-peak volcanic headland island heightfield
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      const nz = (z / (size - 1)) * 2 - 1;
      const rMain = Math.hypot((nx + 0.08) * 1.0, nz * 1.32);
      const rEast = Math.hypot((nx - 0.36) * 1.3, (nz + 0.08) * 1.5);
      const ridge =
        Math.sin(nx * 5.2 + 0.4) * Math.cos(nz * 4.4 - 0.2) * 0.14 +
        Math.sin(nx * 11.4 - nz * 9.2) * 0.06;
      const dome = Math.max(0, 1.0 - rMain * rMain * 1.35);
      const eastPeak = Math.max(0, 1.0 - rEast * rEast * 2.2) * 0.72;
      heights[z * size + x] = Math.max(0, Math.pow(dome, 1.25) + eastPeak + ridge * dome);
    }
  }

  // Droplet hydraulic erosion loop
  const inertia = 0.12;
  const capacityFactor = 3.2;
  const erodeRate = 0.22;
  const depositRate = 0.26;
  const evaporate = 0.025;

  const sampleBilinear = (px: number, pz: number): { h: number; gx: number; gz: number } => {
    const cx = Math.floor(px);
    const cz = Math.floor(pz);
    const fx = px - cx;
    const fz = pz - cz;
    const i00 = cz * size + cx;
    const h00 = heights[i00];
    const h10 = heights[i00 + 1];
    const h01 = heights[i00 + size];
    const h11 = heights[i00 + size + 1];
    const gx = (h10 - h00) * (1 - fz) + (h11 - h01) * fz;
    const gz = (h01 - h00) * (1 - fx) + (h11 - h10) * fx;
    const h =
      h00 * (1 - fx) * (1 - fz) +
      h10 * fx * (1 - fz) +
      h01 * (1 - fx) * fz +
      h11 * fx * fz;
    return { h, gx, gz };
  };

  for (let d = 0; d < droplets; d++) {
    let px = 4 + rand() * (size - 9);
    let pz = 4 + rand() * (size - 9);
    let dx = 0;
    let dz = 0;
    let speed = 1;
    let water = 1;
    let carry = 0;

    for (let step = 0; step < 26; step++) {
      const ix = Math.floor(px);
      const iz = Math.floor(pz);
      if (ix < 1 || iz < 1 || ix >= size - 2 || iz >= size - 2) break;
      const idx = iz * size + ix;
      const { h, gx, gz } = sampleBilinear(px, pz);
      dx = dx * inertia - gx * (1 - inertia);
      dz = dz * inertia - gz * (1 - inertia);
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;

      px += dx;
      pz += dz;
      const nix = Math.floor(px);
      const niz = Math.floor(pz);
      if (nix < 1 || niz < 1 || nix >= size - 2 || niz >= size - 2) break;

      const nh = sampleBilinear(px, pz).h;
      const dh = nh - h;
      const cap = Math.max(-dh * speed * water * capacityFactor, 0.01);
      flow[idx] = Math.min(1, flow[idx] + water * 0.14);

      if (carry > cap || dh > 0) {
        const amt = dh > 0 ? Math.min(dh, carry) : (carry - cap) * depositRate;
        carry -= amt;
        heights[idx] += amt;
        sediment[idx] = Math.min(1, sediment[idx] + amt * 4.5);
      } else {
        const amt = Math.min((cap - carry) * erodeRate, -dh * 0.8 + 0.008);
        carry += amt;
        heights[idx] = Math.max(0, heights[idx] - amt);
      }

      speed = Math.sqrt(Math.max(0.05, speed * speed - dh * 2.0));
      water *= 1 - evaporate;
      if (water < 0.05) break;
    }
  }

  return { heights, flow, sediment };
}

/**
 * 2. Texture Splatting on Hydraulically Eroded Coastal Island Terrain
 * Blends wet shoreline, sandy beach, cliff rock (slope + triplanar projection),
 * erosion flow sediment, and coastal scrub vegetation with zero tiling seams.
 */
export function buildErodedIslandTerrain(
  radiusX = 82,
  radiusZ = 56,
  maxElevation = 13.5,
  sunDir: THREE.Vector3 = new THREE.Vector3(48, 68, 28).normalize(),
): ErodedTerrainResult {
  const size = 64;
  const { heights, flow, sediment } = bakeHydraulicErosion(size, 1100);

  // Pack RGBA DataTexture: R = height, G = flow, B = sediment
  const packed = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    packed[i * 4] = Math.min(255, Math.floor(heights[i] * 210));
    packed[i * 4 + 1] = Math.min(255, Math.floor(flow[i] * 255));
    packed[i * 4 + 2] = Math.min(255, Math.floor(sediment[i] * 255));
    packed[i * 4 + 3] = 255;
  }
  const heightMap = new THREE.DataTexture(packed, size, size, THREE.RGBAFormat);
  heightMap.needsUpdate = true;
  heightMap.magFilter = THREE.LinearFilter;
  heightMap.minFilter = THREE.LinearFilter;

  const flowMap = heightMap; // Packed into G channel for zero extra texture bindings

  const segs = 56;
  const geo = new THREE.PlaneGeometry(radiusX, radiusZ, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const aFlow = new Float32Array(pos.count);
  const aSediment = new Float32Array(pos.count);

  const sampleHeight = (localX: number, localZ: number): number => {
    const u = THREE.MathUtils.clamp(localX / radiusX + 0.5, 0, 1);
    const v = THREE.MathUtils.clamp(localZ / radiusZ + 0.5, 0, 1);
    const ix = Math.min(size - 1, Math.floor(u * (size - 1)));
    const iz = Math.min(size - 1, Math.floor(v * (size - 1)));
    return heights[iz * size + ix] * maxElevation - 1.6;
  };

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const u = THREE.MathUtils.clamp(lx / radiusX + 0.5, 0, 1);
    const v = THREE.MathUtils.clamp(lz / radiusZ + 0.5, 0, 1);
    const ix = Math.min(size - 1, Math.floor(u * (size - 1)));
    const iz = Math.min(size - 1, Math.floor(v * (size - 1)));
    const idx = iz * size + ix;
    const h = heights[idx] * maxElevation - 1.6;
    pos.setY(i, h);
    aFlow[i] = flow[idx];
    aSediment[i] = sediment[idx];
  }
  geo.setAttribute('aFlow', new THREE.BufferAttribute(aFlow, 1));
  geo.setAttribute('aSediment', new THREE.BufferAttribute(aSediment, 1));
  geo.computeVertexNormals();

  // Texture-splatting PBR shader (wet shoreline, sand, triplanar cliff, sediment, vegetation)
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uFogColor: { value: new THREE.Color(0xc4d6e6) },
      uFogDensity: { value: 0.002 },
    },
    vertexShader: `
      attribute float aFlow;
      attribute float aSediment;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vHeight;
      varying float vFlow;
      varying float vSed;
      varying float vFogDepth;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vHeight = position.y;
        vFlow = aFlow;
        vSed = aSediment;
        vec4 mvPos = viewMatrix * wp;
        vFogDepth = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vHeight;
      varying float vFlow;
      varying float vSed;
      varying float vFogDepth;

      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Triplanar-style blend so cliff faces never stretch UVs
      float triplanarDetail(vec3 wp, vec3 n, float scale) {
        vec3 w = abs(n);
        w = pow(w, vec3(3.0));
        w /= (w.x + w.y + w.z + 0.001);
        float tx = noise2(wp.zy * scale);
        float ty = noise2(wp.xz * scale);
        float tz = noise2(wp.xy * scale);
        return tx * w.x + ty * w.y + tz * w.z;
      }

      void main() {
        vec3 n = normalize(vNormalW);
        float slope = 1.0 - max(n.y, 0.0);
        float det = triplanarDetail(vWorldPos, n, 0.24);
        float micro = triplanarDetail(vWorldPos, n, 0.85);

        vec3 wetShore = vec3(0.20, 0.20, 0.17);
        vec3 sandCol = vec3(0.62, 0.56, 0.44) * (0.85 + 0.3 * det);
        vec3 cliffCol = vec3(0.32, 0.34, 0.35) * (0.78 + 0.44 * micro);
        vec3 grassCol = vec3(0.23, 0.36, 0.22) * (0.82 + 0.36 * det);
        vec3 sedCol = vec3(0.46, 0.40, 0.31);

        // Splat weights driven by height, slope, flow, and deposited sediment
        float sandW = smoothstep(-0.8, 0.6, vHeight) * (1.0 - smoothstep(1.2, 2.8, vHeight));
        float grassW = smoothstep(1.5, 4.6, vHeight) * (1.0 - smoothstep(0.24, 0.52, slope));
        float cliffW = smoothstep(0.18, 0.48, slope);
        float foamW = 1.0 - smoothstep(-0.2, 0.42, vHeight);

        vec3 col = mix(wetShore, sandCol, smoothstep(0.0, 1.0, sandW + 0.15));
        col = mix(col, grassCol, clamp(grassW, 0.0, 1.0));
        col = mix(col, cliffCol, clamp(cliffW, 0.0, 1.0));
        col = mix(col, sedCol, clamp(vSed * 0.65 + vFlow * 0.35, 0.0, 0.72));
        col = mix(col, vec3(0.84, 0.90, 0.93), foamW * 0.55);

        float ndl = max(dot(n, uSunDir), 0.0);
        vec3 lit = col * (0.48 + 0.62 * ndl);

        // Aerial perspective fog matching scene.fog
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 1.0));
        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;

  return {
    mesh,
    heightMap,
    flowMap,
    sampleHeight,
    dispose: () => {
      geo.dispose();
      mat.dispose();
      heightMap.dispose();
    },
  };
}

/**
 * 3. Geometry Clipmaps (Nested Concentric Horizon Bathymetry Rings)
 * Extends seamless deep-ocean horizon skirt around the fleet with minimal draw calls.
 */
export function createOceanClipmapRings(quality: QualityTier): {
  group: THREE.Group;
  setQuality: (q: QualityTier) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0b395c,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const geos: THREE.BufferGeometry[] = [];
  const rings: THREE.Mesh[] = [];
  const specs: [number, number, number][] = [
    [255, 360, -0.45],
    [358, 520, -0.52],
    [516, 740, -0.60],
  ];
  for (let i = 0; i < specs.length; i++) {
    const [innerR, outerR, y] = specs[i];
    const geo = new THREE.RingGeometry(innerR, outerR, quality === 'low' ? 32 : 48, 1);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = y;
    group.add(mesh);
    geos.push(geo);
    rings.push(mesh);
  }
  const applyQuality = (q: QualityTier) => {
    const count = q === 'low' ? 1 : q === 'med' ? 2 : 3;
    rings.forEach((m, i) => {
      m.visible = i < count;
    });
  };
  applyQuality(quality);
  return {
    group,
    setQuality: applyQuality,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mat.dispose();
    },
  };
}

/**
 * 4. Volumetric Crepuscular God-Ray Light Shafts
 * Lightweight clamped additive shafts synced to the sun vector (safe for mobile GPUs).
 */
export function createCrepuscularRays(
  sunDir: THREE.Vector3,
  quality: QualityTier,
): {
  group: THREE.Group;
  update: (t: number) => void;
  setQuality: (q: QualityTier) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: quality === 'low' ? 0.0 : quality === 'med' ? 0.048 : 0.072 },
      uColor: { value: new THREE.Color(0xfff1d6) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uStrength;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float beam = pow(sin(vUv.x * 3.14159265), 2.2);
        float verticalFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
        float shimmer = 0.78 + 0.22 * sin(vUv.x * 11.0 + uTime * 0.45);
        float alpha = beam * verticalFade * shimmer * uStrength;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const geo = new THREE.PlaneGeometry(46, 150);
  const rays: THREE.Mesh[] = [];
  const sunN = sunDir.clone().normalize();
  const offsets: [number, number, number][] = [
    [-46, 56, -98],
    [12, 62, -118],
    [68, 54, -84],
  ];
  for (let i = 0; i < offsets.length; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...offsets[i]);
    m.rotation.z = Math.atan2(sunN.x, sunN.y) * 0.65;
    m.rotation.y = -0.3 + i * 0.22;
    group.add(m);
    rays.push(m);
  }
  group.visible = quality !== 'low';

  return {
    group,
    update: (t: number) => {
      mat.uniforms.uTime.value = t;
    },
    setQuality: (q: QualityTier) => {
      mat.uniforms.uStrength.value = q === 'low' ? 0.0 : q === 'med' ? 0.048 : 0.072;
      group.visible = q !== 'low';
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * 5. Parallax Interior Mapping Shader for Ship Bridge & Pri-Fly Windows
 * Renders a 3D recessed bridge deck, bulkhead ceiling, mullions & emissive tactical consoles
 * directly in fragment space with zero extra interior room geometry.
 */
export function createInteriorMappedGlassMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(48, 68, 28).normalize() },
    },
    vertexShader: `
      varying vec3 vObjPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      void main() {
        vObjPos = position;
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vObjPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      void main() {
        vec3 viewDir = normalize(vWorldPos - cameraPosition);
        vec3 n = normalize(vWorldNormal);
        float fresnel = pow(1.0 - abs(dot(n, viewDir)), 3.2);

        // Simple tiled parallax box room behind each bridge window pane
        vec2 cellUv = fract(vUv * vec2(4.0, 1.0)) * 2.0 - 1.0;
        vec3 ray = normalize(viewDir + n * 0.25);
        vec2 wallUv = clamp(cellUv + ray.xy * 0.38, -1.0, 1.0);

        float isFloor = smoothstep(-0.35, -0.85, wallUv.y);
        float isCeiling = smoothstep(0.45, 0.90, wallUv.y);
        vec3 backWall = vec3(0.04, 0.08, 0.13);
        vec3 interior = mix(backWall, vec3(0.02, 0.05, 0.08), isFloor);
        interior = mix(interior, vec3(0.11, 0.16, 0.21), isCeiling);

        // Subtle emissive tactical radar console glow inside bridge windows
        float consoleMask =
          smoothstep(0.28, 0.04, abs(wallUv.y + 0.32)) *
          smoothstep(0.42, 0.10, abs(sin(wallUv.x * 5.0)));
        interior += vec3(0.08, 0.42, 0.62) * consoleMask * 0.72;

        // Window mullion framing + restrained sky reflection
        float mullion = smoothstep(0.90, 0.98, abs(cellUv.x));
        vec3 skyRefl = vec3(0.56, 0.72, 0.86);
        float sunSpec = pow(max(dot(reflect(viewDir, n), uSunDir), 0.0), 64.0) * 0.55;
        vec3 col = mix(interior, skyRefl, clamp(fresnel * 0.58 + 0.16, 0.0, 0.72));
        col += vec3(1.0, 0.96, 0.88) * sunSpec;
        col = mix(col, vec3(0.14, 0.19, 0.24), mullion);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 6. Emissive Mach-Disc Shock Diamond Shader for Jet Afterburners & Missile Plumes
 */
export function createShockDiamondMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uThrottle;
      varying vec2 vUv;
      void main() {
        float bands = pow(abs(sin(vUv.y * 20.0 - uTime * 36.0)), 6.0);
        float coreFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float flicker = 0.84 + 0.16 * sin(uTime * 52.0 + vUv.y * 8.0);
        vec3 col = mix(vec3(1.8, 0.75, 0.2), vec3(2.8, 2.9, 3.6), bands);
        float alpha = bands * coreFade * flicker * uThrottle * 0.85;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * 7. Transonic Prandtl-Glauert Vapor Cone Condensation Shell (Fresnel + soft dissolve)
 */
export function createVaporConeMesh(): THREE.Mesh {
  const geo = new THREE.ConeGeometry(1.45, 2.2, 18, 1, true);
  geo.rotateX(Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uOpacity: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 1.5);
        float edgeFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
        float a = rim * edgeFade * uOpacity;
        gl_FragColor = vec4(0.92, 0.96, 1.0, a);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.position.set(0, 0.62, 0.45);
  return mesh;
}
