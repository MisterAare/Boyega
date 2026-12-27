import * as THREE from 'three';

export interface GerstnerWaveSpec {
  dirX: number;
  dirZ: number;
  steepness: number;
  wavelength: number;
  speed: number;
}

/**
 * Forward cruising speed of the Strike Group relative to the ocean (m/s visual scale).
 * Shared identically between GPU wave advection and CPU 4-point hull buoyancy so hulls
 * physically crest and plunge over oncoming swells rushing bow-to-stern (+Z).
 */
export const FLEET_SEA_SPEED = 5.4;

/** Floating-origin wrap distance so the strike group sails endlessly with zero float jitter */
export const ORIGIN_WRAP_DISTANCE = 2000;

/**
 * 4-wave directional ocean spectrum — single source of truth shared identically between
 * the GPU vertex/fragment shaders and CPU 4-point hull buoyancy sampling.
 */
export const GERSTNER_WAVES: readonly GerstnerWaveSpec[] = [
  { dirX: 0.72, dirZ: 0.69, steepness: 0.21, wavelength: 44.0, speed: 1.15 },
  { dirX: -0.38, dirZ: 0.92, steepness: 0.16, wavelength: 29.0, speed: 1.05 },
  { dirX: 0.26, dirZ: 0.96, steepness: 0.13, wavelength: 18.0, speed: 1.28 },
  { dirX: -0.84, dirZ: 0.54, steepness: 0.09, wavelength: 11.4, speed: 1.32 },
];

export interface GerstnerSample {
  height: number;
  normalX: number;
  normalZ: number;
  jacobian: number;
}

/** Zero-GC CPU evaluator matching the GPU Gerstner vertex shader identically */
export function sampleGerstnerSurface(
  x: number,
  z: number,
  time: number,
  out: GerstnerSample,
  worldOffsetZ = 0,
): GerstnerSample {
  let y = 0;
  let dHdx = 0;
  let dHdz = 0;
  let jxx = 1;
  let jzz = 1;
  let jxz = 0;

  // True world-space Z coordinate (stationary ocean swells sliced by the moving strike group)
  const zEff = z + worldOffsetZ;

  for (let i = 0; i < GERSTNER_WAVES.length; i++) {
    const w = GERSTNER_WAVES[i];
    const k = (Math.PI * 2) / w.wavelength;
    const c = Math.sqrt(9.81 / k) * w.speed;
    const a = w.steepness / k;
    const phase = k * (w.dirX * x + w.dirZ * zEff - c * time);
    const s = Math.sin(phase);
    const co = Math.cos(phase);

    y += a * s;
    dHdx += w.dirX * w.steepness * co;
    dHdz += w.dirZ * w.steepness * co;

    const ks = w.steepness * s;
    jxx -= w.dirX * w.dirX * ks;
    jzz -= w.dirZ * w.dirZ * ks;
    jxz -= w.dirX * w.dirZ * ks;
  }

  out.height = y;
  out.normalX = -dHdx;
  out.normalZ = -dHdz;
  out.jacobian = jxx * jzz - jxz * jxz;
  return out;
}

const _sBow: GerstnerSample = { height: 0, normalX: 0, normalZ: 0, jacobian: 1 };
const _sStern: GerstnerSample = { height: 0, normalX: 0, normalZ: 0, jacobian: 1 };
const _sPort: GerstnerSample = { height: 0, normalX: 0, normalZ: 0, jacobian: 1 };
const _sStbd: GerstnerSample = { height: 0, normalX: 0, normalZ: 0, jacobian: 1 };

/**
 * Real 4-Point Hull Hydrostatic Buoyancy Solver.
 * Samples oncoming Gerstner wave heights at bow, stern, port & starboard stations so ships
 * physically pitch, heave, and roll as swells rush past them underway.
 */
export function applyHullBuoyancy(
  obj: THREE.Object3D,
  worldX: number,
  worldZ: number,
  halfLength: number,
  halfWidth: number,
  baseY: number,
  time: number,
  dt: number,
  stiffness = 1.0,
  damping = 4.2,
  yawOffset = 0,
  rollBias = 0,
  worldOffsetZ = 0,
): void {
  const sinY = Math.sin(yawOffset);
  const cosY = Math.cos(yawOffset);

  sampleGerstnerSurface(worldX - sinY * halfLength, worldZ - cosY * halfLength, time, _sBow, worldOffsetZ);
  sampleGerstnerSurface(worldX + sinY * halfLength, worldZ + cosY * halfLength, time, _sStern, worldOffsetZ);
  sampleGerstnerSurface(worldX - cosY * halfWidth, worldZ + sinY * halfWidth, time, _sPort, worldOffsetZ);
  sampleGerstnerSurface(worldX + cosY * halfWidth, worldZ - sinY * halfWidth, time, _sStbd, worldOffsetZ);

  const avgY = (_sBow.height + _sStern.height + _sPort.height + _sStbd.height) * 0.25;
  const targetY = baseY + avgY * 0.62 * stiffness;
  const targetPitch = Math.atan2(_sBow.height - _sStern.height, halfLength * 2) * 0.48 * stiffness;
  const targetRoll = Math.atan2(_sPort.height - _sStbd.height, halfWidth * 2) * 0.50 * stiffness + rollBias;

  obj.position.y = THREE.MathUtils.damp(obj.position.y, targetY, damping, dt);
  obj.rotation.x = THREE.MathUtils.damp(obj.rotation.x, targetPitch, damping * 0.85, dt);
  obj.rotation.z = THREE.MathUtils.damp(obj.rotation.z, targetRoll, damping * 0.85, dt);
}

function buildGerstnerGlsl(): string {
  const lines = GERSTNER_WAVES.map(
    (w, i) => `vec4(float(${w.dirX.toFixed(4)}), float(${w.dirZ.toFixed(4)}), float(${w.steepness.toFixed(4)}), float(${w.wavelength.toFixed(3)}))/*w${i}*/`,
  );
  const speeds = GERSTNER_WAVES.map((w) => w.speed.toFixed(3)).join(', ');

  return `
    uniform float uTime;
    uniform float uWorldOffsetZ;
    uniform float uSunIntensity;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uIslandPos;
    uniform float uIslandRadius;
    uniform sampler2D uFlowMap;
    uniform sampler2D uDispMap;
    varying float vWaveH;
    varying float vJacobian;
    varying vec2 vOceanUv;
    varying vec3 vWorldPos;
    varying vec3 vGerstnerNormal;

    void evalGerstner(vec2 xz, float t, out vec3 disp, out vec3 norm, out float jacobian) {
      vec4 waves[4];
      waves[0] = ${lines[0]};
      waves[1] = ${lines[1]};
      waves[2] = ${lines[2]};
      waves[3] = ${lines[3]};
      float speeds[4];
      speeds[0] = ${speeds.split(', ')[0]};
      speeds[1] = ${speeds.split(', ')[1]};
      speeds[2] = ${speeds.split(', ')[2]};
      speeds[3] = ${speeds.split(', ')[3]};

      // True world-space ocean coordinates (stationary swells sliced by moving hulls)
      vec2 xzEff = vec2(xz.x, xz.y + uWorldOffsetZ);

      disp = vec3(0.0);
      vec3 tangent = vec3(1.0, 0.0, 0.0);
      vec3 binormal = vec3(0.0, 0.0, 1.0);
      float jxx = 1.0;
      float jzz = 1.0;
      float jxz = 0.0;

      for (int i = 0; i < 4; i++) {
        vec2 d = normalize(waves[i].xy);
        float steep = waves[i].z;
        float k = 6.2831853 / waves[i].w;
        float c = sqrt(9.81 / k) * speeds[i];
        float f = k * (dot(d, xzEff) - c * t);
        float a = steep / k;
        float sinF = sin(f);
        float cosF = cos(f);

        disp.x += d.x * (a * cosF);
        disp.y += a * sinF;
        disp.z += d.y * (a * cosF);

        tangent += vec3(
          -d.x * d.x * (steep * sinF),
          d.x * (steep * cosF),
          -d.x * d.y * (steep * sinF)
        );
        binormal += vec3(
          -d.x * d.y * (steep * sinF),
          d.y * (steep * cosF),
          -d.y * d.y * (steep * sinF)
        );

        float ks = steep * sinF;
        jxx -= d.x * d.x * ks;
        jzz -= d.y * d.y * ks;
        jxz -= d.x * d.y * ks;
      }

      norm = normalize(cross(binormal, tangent));
      jacobian = jxx * jzz - jxz * jxz;
    }
  `;
}

export interface OceanUniforms {
  uTime: { value: number };
  uWorldOffsetZ: { value: number };
  uSunIntensity: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uIslandPos: { value: THREE.Vector3 };
  uIslandRadius: { value: number };
  uFlowMap: { value: THREE.CanvasTexture };
  uDispMap: { value: THREE.CanvasTexture };
}

/**
 * Matte Open-Ocean Surface (zero glassy clearcoat or mirror glare):
 * Uses MeshStandardMaterial with high roughness + very low envMapIntensity so the ocean
 * reads like crisp dark maritime seawater with choppy directional swells and whitecaps
 * physically stationary in world space while the Carrier Strike Group advances through them.
 */
export function createGerstnerOceanMaterial(
  flowMap: THREE.CanvasTexture,
  dispMap: THREE.CanvasTexture,
  _usePlanarReflector: boolean,
): { material: THREE.MeshStandardMaterial; uniforms: OceanUniforms } {
  const uniforms: OceanUniforms = {
    uTime: { value: 0 },
    uWorldOffsetZ: { value: 0 },
    uSunIntensity: { value: 1.0 },
    uSunDir: { value: new THREE.Vector3(48, 68, 28).normalize() },
    uSunColor: { value: new THREE.Color(0xfff4de) },
    uIslandPos: { value: new THREE.Vector3(102, 0, -138) },
    uIslandRadius: { value: 38.0 },
    uFlowMap: { value: flowMap },
    uDispMap: { value: dispMap },
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0x0b395c,
    roughness: 0.91,
    metalness: 0.0,
    envMapIntensity: 0.06,
    transparent: false,
    opacity: 1.0,
  });

  const gerstnerChunk = buildGerstnerGlsl();

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${gerstnerChunk}`)
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        vec4 _gWp = modelMatrix * vec4(position, 1.0);
        vec3 _gDisp;
        vec3 _gNorm;
        float _gJac;
        evalGerstner(_gWp.xz, uTime, _gDisp, _gNorm, _gJac);
        float _distAtten = 1.0 - smoothstep(140.0, 260.0, length(_gWp.xz - vec2(0.0, cameraPosition.z)));
        objectNormal = normalize(mix(objectNormal, _gNorm, _distAtten));`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed += _gDisp * _distAtten;
        vWaveH = _gDisp.y * _distAtten;
        vJacobian = mix(1.0, _gJac, _distAtten);
        vOceanUv = uv;
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vGerstnerNormal = _gNorm;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWorldOffsetZ;
        uniform float uSunIntensity;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uIslandPos;
        uniform float uIslandRadius;
        uniform sampler2D uFlowMap;
        uniform sampler2D uDispMap;
        varying float vWaveH;
        varying float vJacobian;
        varying vec2 vOceanUv;
        varying vec3 vWorldPos;
        varying vec3 vGerstnerNormal;

        float oceanHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float oceanNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(oceanHash(i), oceanHash(i + vec2(1.0, 0.0)), u.x),
            mix(oceanHash(i + vec2(0.0, 1.0)), oceanHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // True world-space ocean coordinates (stationary waves sliced by moving hulls)
        vec2 seaScroll = vec2(vWorldPos.x, vWorldPos.z + uWorldOffsetZ);
        vec2 flowDir = (texture2D(uFlowMap, seaScroll * 0.0045).rg * 2.0 - 1.0) * 0.07;

        // Multi-directional normal-map wave sampling via finite differences on uDispMap (3 octaves for crisp sea ripples)
        vec2 uvA = seaScroll * 0.032 + flowDir * 0.35;
        vec2 uvB = seaScroll * 0.095 + vec2(uTime * 0.016, -uTime * 0.044);
        vec2 uvC = seaScroll * 0.24 + vec2(-uTime * 0.028, uTime * 0.036);
        float eps = 0.011;
        float chopA = texture2D(uDispMap, uvA).r;
        float chopAx = texture2D(uDispMap, uvA + vec2(eps, 0.0)).r;
        float chopAz = texture2D(uDispMap, uvA + vec2(0.0, eps)).r;
        float chopB = texture2D(uDispMap, uvB).r;
        float chopBx = texture2D(uDispMap, uvB + vec2(eps, 0.0)).r;
        float chopBz = texture2D(uDispMap, uvB + vec2(0.0, eps)).r;
        float chopC = texture2D(uDispMap, uvC).r;
        float chopCx = texture2D(uDispMap, uvC + vec2(eps * 1.3, 0.0)).r;
        float chopCz = texture2D(uDispMap, uvC + vec2(0.0, eps * 1.3)).r;
        float microChop = mix(mix(chopA, chopB, 0.5), chopC, 0.28);
        vec3 waveNorm = normalize(vGerstnerNormal + vec3(
          ((chopA - chopAx) * 1.55 + (chopB - chopBx) * 1.15 + (chopC - chopCx) * 0.72),
          0.0,
          ((chopA - chopAz) * 1.55 + (chopB - chopBz) * 1.15 + (chopC - chopCz) * 0.72)
        ));

        // Deep dark-blue open-ocean Beer-Lambert absorption with subtle coastal turquoise shoaling
        float islandDist = length(vWorldPos.xz - uIslandPos.xz);
        float coastalShallow = 1.0 - smoothstep(uIslandRadius * 0.55, uIslandRadius * 2.15, islandDist);
        float waterDepth = mix(30.0, 1.8, coastalShallow);
        vec3 absorbSigma = vec3(0.52, 0.16, 0.068);
        vec3 transmittance = exp(-absorbSigma * (waterDepth * 0.28));
        vec3 deepPelagic = vec3(0.008, 0.044, 0.114);
        vec3 midOcean = vec3(0.017, 0.118, 0.236);
        vec3 shallowTurquoise = vec3(0.036, 0.295, 0.375);
        float crestT = smoothstep(-0.82, 0.90, vWaveH + (microChop - 0.5) * 0.78);
        vec3 baseOcean = mix(deepPelagic, midOcean, crestT);
        baseOcean = mix(baseOcean, shallowTurquoise, clamp(transmittance.g * 0.22 + coastalShallow * 0.62, 0.0, 1.0));

        // Natural sunlit wave-slope shading for rolling depth (matte, crisp maritime texture)
        vec3 sunDirN = normalize(uSunDir);
        vec3 viewDirW = normalize(cameraPosition - vWorldPos);
        float slopeShade = clamp(dot(waveNorm, sunDirN), 0.22, 1.0);
        float windFacet = oceanNoise(vec2(seaScroll.x * 0.34, seaScroll.y * 0.18));
        float crossChop = oceanNoise(vec2(seaScroll.x * 0.78 - uTime * 0.18, seaScroll.y * 0.58 + uTime * 0.08));
        baseOcean *= (0.72 + 0.42 * slopeShade) * (0.86 + 0.28 * (windFacet * 0.58 + crossChop * 0.42));

        // Subtle grazing-angle Fresnel sky reflection (gives depth near horizon, ZERO mirror glare)
        float fresnel = pow(1.0 - max(dot(waveNorm, viewDirW), 0.0), 4.0);
        vec3 skyReflCol = mix(vec3(0.24, 0.42, 0.56), vec3(0.68, 0.79, 0.89), fresnel);
        baseOcean = mix(baseOcean, skyReflCol, clamp(fresnel * 0.38, 0.0, 0.34));

        // Fast-scrolling wind lanes & frothy foam streaks rushing astern (+Z) past the hulls
        float streakWide = oceanNoise(vec2(seaScroll.x * 0.48, seaScroll.y * 0.075));
        float streakFine = oceanNoise(vec2(seaScroll.x * 1.18 + 3.7, seaScroll.y * 0.14));
        float speedStreak = smoothstep(0.68, 0.89, streakWide * 0.62 + streakFine * 0.38) * (0.42 + 0.58 * crestT);

        // Broad slow-drifting distant cloud shadows anchored in true world space
        float cloudShadow = oceanNoise(vec2(seaScroll.x * 0.011 + uTime * 0.012, seaScroll.y * 0.009 - uTime * 0.008));
        float cloudBand = smoothstep(0.32, 0.78, cloudShadow);
        baseOcean *= mix(0.76, 1.05, cloudBand);

        // Crest-breaking whitecaps + coastal surf
        float laceN = oceanNoise(seaScroll * 0.36 - vec2(uTime * 0.25, uTime * 0.15));
        float laceFine = oceanNoise(seaScroll * 1.38 + vec2(uTime * 0.18, -uTime * 0.22));
        float jFold = 1.0 - smoothstep(0.48, 0.90, vJacobian + (microChop - 0.5) * 0.18);
        float heightBias = smoothstep(0.08, 0.88, vWaveH);
        float surfLine = smoothstep(0.72, 0.96, coastalShallow) * (0.65 + 0.35 * sin(islandDist * 0.9 - uTime * 2.1));
        float whitecapMask = clamp(
          jFold * (0.66 + 0.74 * laceN) * (0.44 + 0.56 * heightBias) +
          surfLine * (0.52 + 0.48 * laceFine) +
          jFold * jFold * 0.56 +
          speedStreak * 0.40,
          0.0,
          1.0
        );
        whitecapMask = smoothstep(0.30, 0.74, whitecapMask);

        vec3 foamColor = mix(vec3(0.74, 0.84, 0.91), vec3(0.95, 0.98, 1.0), laceFine) * (0.62 + 0.36 * uSunIntensity) * mix(0.84, 1.0, cloudBand);
        diffuseColor.rgb = mix(baseOcean, foamColor, whitecapMask * 0.80);

        // Crisp dual-lobe sunlight glints sparkling across choppy capillary wave ripples (zero mirror glare)
        vec3 hVec = normalize(sunDirN + viewDirW);
        float ndh = max(dot(waveNorm, hVec), 0.0);
        float glintRipple = oceanNoise(vec2(seaScroll.x * 2.15 + uTime * 0.46, seaScroll.y * 1.48 - uTime * 0.38));
        float glintSharp = pow(ndh, 380.0) * (0.62 + 1.25 * glintRipple);
        float glintSheen = pow(ndh, 58.0) * 0.12 * (0.62 + 0.38 * crossChop);
        float glintMask = (1.0 - whitecapMask) * uSunIntensity * cloudBand;
        diffuseColor.rgb += uSunColor * (glintSharp * 0.68 + glintSheen) * glintMask;`,
      );
  };

  return { material, uniforms };
}
