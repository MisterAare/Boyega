import * as THREE from 'three';
import { TownAtmosphere } from '../data/villageData';

export interface AtmosphericSkyDome {
  mesh: THREE.Mesh;
  update: (
    elapsed: number,
    sunDir: THREE.Vector3,
    atmosphere: TownAtmosphere,
    dt: number,
  ) => void;
  dispose: () => void;
}

interface SkyPalette {
  zenith: THREE.Color;
  horizon: THREE.Color;
  sunHalo: THREE.Color;
  cloudBright: THREE.Color;
  cloudShadow: THREE.Color;
  cloudOpacity: number;
  sunDiscIntensity: number;
}

const SKY_PALETTES: Record<TownAtmosphere, SkyPalette> = {
  morning: {
    zenith: new THREE.Color(0x3a64a8),
    horizon: new THREE.Color(0xf2ba88),
    sunHalo: new THREE.Color(0xffd28a),
    cloudBright: new THREE.Color(0xffe9d0),
    cloudShadow: new THREE.Color(0x8a8ab2),
    cloudOpacity: 0.62,
    sunDiscIntensity: 1.5,
  },
  afternoon: {
    zenith: new THREE.Color(0x1f64b5),
    horizon: new THREE.Color(0xa6d8f5),
    sunHalo: new THREE.Color(0xfff5d4),
    cloudBright: new THREE.Color(0xffffff),
    cloudShadow: new THREE.Color(0x9ab8d4),
    cloudOpacity: 0.52,
    sunDiscIntensity: 1.25,
  },
  night: {
    zenith: new THREE.Color(0x050b18),
    horizon: new THREE.Color(0x15284c),
    sunHalo: new THREE.Color(0xa8c8ff),
    cloudBright: new THREE.Color(0x334d7a),
    cloudShadow: new THREE.Color(0x0d172c),
    cloudOpacity: 0.28,
    sunDiscIntensity: 0.9,
  },
};

/**
 * Procedural atmospheric scattering sky dome with:
 *  - Smooth Rayleigh zenith-to-horizon vertical gradient
 *  - Mie solar/lunar scattering glow & soft celestial disc tracking `sunDir`
 *  - Drifting multi-octave FBM volumetric cumulus clouds (zero external assets)
 *
 * Reflected physically in the planar water ocean mesh for rich coastal depth.
 */
export function createAtmosphericSkyDome(
  scene: THREE.Scene,
  initialAtmosphere: TownAtmosphere,
): AtmosphericSkyDome {
  const initPal = SKY_PALETTES[initialAtmosphere];

  const geo = new THREE.SphereGeometry(185, 32, 20);
  const uniforms = {
    uZenith: { value: initPal.zenith.clone() },
    uHorizon: { value: initPal.horizon.clone() },
    uSunHalo: { value: initPal.sunHalo.clone() },
    uCloudBright: { value: initPal.cloudBright.clone() },
    uCloudShadow: { value: initPal.cloudShadow.clone() },
    uCloudOpacity: { value: initPal.cloudOpacity },
    uSunDiscIntensity: { value: initPal.sunDiscIntensity },
    uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.35).normalize() },
    uTime: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunHalo;
      uniform vec3 uCloudBright;
      uniform vec3 uCloudShadow;
      uniform float uCloudOpacity;
      uniform float uSunDiscIntensity;
      uniform vec3 uSunDir;
      uniform float uTime;

      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float val = 0.0;
        float amp = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 3; i++) {
          val += amp * vnoise(p);
          p = rot * p * 2.05 + vec2(1.7, 9.2);
          amp *= 0.5;
        }
        return val;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);

        // Smooth Rayleigh vertical gradient with warm crisp horizon scatter
        float gradT = pow(h, 0.52);
        vec3 sky = mix(uHorizon, uZenith, gradT);

        // Subtle atmospheric horizon band
        float horizonGlow = pow(1.0 - h, 5.2) * 0.28;
        sky = mix(sky, mix(uHorizon, uSunHalo, 0.35), horizonGlow);

        // Mie forward scattering halo + soft celestial disc
        vec3 L = normalize(uSunDir);
        float sunCos = max(0.0, dot(dir, L));
        float mieWide = pow(sunCos, 6.0) * 0.26;
        float mieTight = pow(sunCos, 48.0) * 0.45;
        float disc = smoothstep(0.9968, 0.9986, sunCos) * uSunDiscIntensity;
        sky += uSunHalo * (mieWide + mieTight + disc);

        // Drifting volumetric-lit cumulus cloud deck above the horizon
        if (dir.y > 0.03) {
          float planeT = 1.0 / (dir.y + 0.14);
          vec2 cloudUv = dir.xz * planeT * 0.88 + vec2(uTime * 0.011, uTime * 0.004);
          float c1 = fbm(cloudUv);
          float c2 = vnoise(cloudUv * 2.4 - vec2(uTime * 0.008, 0.0));
          float density = smoothstep(0.45, 0.78, c1 * 0.82 + c2 * 0.24);

          // Lightweight directional self-shadow approximation offset toward sun
          vec2 lightOff = normalize(L.xz + vec2(0.001, 0.0)) * 0.22;
          float litSample = vnoise(cloudUv * 1.35 + lightOff);
          float sunLit = clamp(1.0 - (litSample - c1) * 2.2, 0.32, 1.0);
          vec3 cloudCol = mix(uCloudShadow, uCloudBright, sunLit);
          // Warm silver lining near sun
          cloudCol += uSunHalo * pow(sunCos, 8.0) * 0.26 * (1.0 - density * 0.5);

          float horizonFade = smoothstep(0.03, 0.24, dir.y) * smoothstep(0.98, 0.55, dir.y);
          sky = mix(sky, cloudCol, density * uCloudOpacity * horizonFade);
        }

        // Ground hemisphere below horizon softly matches fog so camera tilts never show seams
        if (dir.y < 0.0) {
          sky = mix(uHorizon, uHorizon * 0.78, clamp(-dir.y * 3.0, 0.0, 1.0));
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'AtmosphericSkyDome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  scene.add(mesh);

  return {
    mesh,
    update: (elapsed, sunDir, atmosphere, dt) => {
      const pal = SKY_PALETTES[atmosphere];
      const lerp = 1 - Math.exp(-3.0 * dt);
      uniforms.uZenith.value.lerp(pal.zenith, lerp);
      uniforms.uHorizon.value.lerp(pal.horizon, lerp);
      uniforms.uSunHalo.value.lerp(pal.sunHalo, lerp);
      uniforms.uCloudBright.value.lerp(pal.cloudBright, lerp);
      uniforms.uCloudShadow.value.lerp(pal.cloudShadow, lerp);
      uniforms.uCloudOpacity.value = THREE.MathUtils.damp(
        uniforms.uCloudOpacity.value,
        pal.cloudOpacity,
        3.0,
        dt,
      );
      uniforms.uSunDiscIntensity.value = THREE.MathUtils.damp(
        uniforms.uSunDiscIntensity.value,
        pal.sunDiscIntensity,
        3.0,
        dt,
      );
      uniforms.uSunDir.value.copy(sunDir).normalize();
      uniforms.uTime.value = elapsed;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}
