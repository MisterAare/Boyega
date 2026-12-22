import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { getIslandDist, getStreamZ } from './builders';

// ---------------------------------------------------------------------------
// 1. SOFT SHADOWS (PCSS - Percentage-Closer Soft Shadows)
// ---------------------------------------------------------------------------

let pcssPatched = false;

/**
 * Replaces Three.js BasicShadowMap lookup in `ShaderChunk.shadowmap_pars_fragment`
 * with true Percentage-Closer Soft Shadows (PCSS):
 *  - Per-pixel interleaved gradient noise rotation
 *  - 8-tap Vogel disk blocker search -> average blocker depth
 *  - Dynamic penumbra estimation based on blocker-to-receiver distance
 *  - 12-tap variable-radius Vogel disk PCF filtering
 *
 * Call once before `createVillageMaterials()` / `renderer.compile()`.
 * Pair with `renderer.shadowMap.type = THREE.BasicShadowMap`.
 */
export function installPCSSShadowPatch(): void {
  if (pcssPatched) return;
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  const marker = '#else\n\t\tfloat getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {';
  const startIdx = chunk.lastIndexOf(marker);
  if (startIdx === -1) return;

  const endMarker = '\n\t#endif\n\t#if NUM_SUN_LIGHT_SHADOWS > 0';
  const endIdx = chunk.indexOf(endMarker, startIdx);
  if (endIdx === -1) return;

  const pcssBlock = `#else
		float pcssIGN( vec2 p ) {
			return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 pcssVogel( int idx, int count, float phi ) {
			float r = sqrt( ( float( idx ) + 0.5 ) / float( count ) );
			float theta = float( idx ) * 2.399963229728653 + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0 && shadowCoord.z >= 0.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				float phi = pcssIGN( gl_FragCoord.xy ) * 6.28318530718;
				float receiverZ = shadowCoord.z;

				// Step 1: Blocker search (5-tap Vogel disk)
				float searchRadius = max( 3.5, shadowRadius * 3.4 );
				float blockerSum = 0.0;
				float blockerCount = 0.0;
				for ( int i = 0; i < 5; i ++ ) {
					vec2 uvOff = pcssVogel( i, 5, phi ) * searchRadius * texelSize;
					float sampleDepth = texture2D( shadowMap, clamp( shadowCoord.xy + uvOff, 0.0, 1.0 ) ).r;
					#ifdef USE_REVERSED_DEPTH_BUFFER
						if ( sampleDepth > receiverZ ) { blockerSum += sampleDepth; blockerCount += 1.0; }
					#else
						if ( sampleDepth < receiverZ ) { blockerSum += sampleDepth; blockerCount += 1.0; }
					#endif
				}
				if ( blockerCount < 0.5 ) {
					return 1.0; // Early-out: fully lit surface
				}

				// Step 2: Penumbra size estimation (contact-hardening -> soft spread)
				float avgBlocker = blockerSum / blockerCount;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float depthGap = max( 0.0, avgBlocker - receiverZ );
				#else
					float depthGap = max( 0.0, receiverZ - avgBlocker );
				#endif
				float penumbraRatio = depthGap / max( avgBlocker, 0.02 );
				float filterTexels = clamp( 1.0 + penumbraRatio * shadowRadius * 17.0, 1.0, 7.5 );

				// Step 3: Variable-radius PCF filter (8-tap Vogel disk)
				float sum = 0.0;
				for ( int i = 0; i < 8; i ++ ) {
					vec2 uvOff = pcssVogel( i, 8, phi + 0.618 ) * filterTexels * texelSize;
					float d = texture2D( shadowMap, clamp( shadowCoord.xy + uvOff, 0.0, 1.0 ) ).r;
					#ifdef USE_REVERSED_DEPTH_BUFFER
						sum += step( d, receiverZ );
					#else
						sum += step( receiverZ, d );
					#endif
				}
				shadow = sum / 8.0;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}`;

  THREE.ShaderChunk.shadowmap_pars_fragment =
    chunk.slice(0, startIdx) + pcssBlock + chunk.slice(endIdx);
  pcssPatched = true;
}

// ---------------------------------------------------------------------------
// 2. FLOW MAP + PLANAR REFLECTION OCEAN SYSTEM
// ---------------------------------------------------------------------------

export interface PlanarFlowWater {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
  flowMap: THREE.DataTexture;
  setGtaoSkip: (skip: boolean) => void;
  setHideDuringReflection: (objs: THREE.Object3D[]) => void;
  setReflectionInterval: (frames: number) => void;
  update: (
    elapsed: number,
    waterColor: THREE.Color,
    sunDir: THREE.Vector3,
    sunColor: THREE.Color,
    fogColor: THREE.Color,
    fogNear: number,
    fogFar: number,
    reflectionStrength: number,
  ) => void;
  dispose: () => void;
}

/**
 * Generates a world-aligned 2D RG flow map (`DataTexture`, linear `NoColorSpace`)
 * encoding eastward channel flow, bridge-pier acceleration, tangential deflection
 * around the Southern Harbor Island, and swirling harbor breakwater eddies.
 *
 * World coverage: x in [-115, 115], z in [-10, 130]
 */
function createHarborFlowMapTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / (size - 1);
    const wz = -10 + v * 140;
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      const wx = -115 + u * 230;

      const streamZ = getStreamZ(wx);
      const streamSlope = (getStreamZ(wx + 1.2) - getStreamZ(wx - 1.2)) / 2.4;
      const tLen = Math.hypot(1, streamSlope) || 1;
      // Base eastward open-sea current aligned with coastline
      let fx = (1.0 / tLen) * 0.72;
      let fz = (streamSlope / tLen) * 0.72;

      // Channel acceleration through mainland-island gap
      const channelDist = Math.abs(wz - streamZ);
      const channelBoost = Math.exp(-(channelDist * channelDist) / 28.0);
      fx *= 1.0 + channelBoost * 0.55;
      fz *= 1.0 + channelBoost * 0.55;

      // Tangential deflection wrapping smoothly around the Southern Harbor Island
      const idx = (wx - 0.8) / 21.8;
      const idz = (wz - 27.8) / 7.2;
      const iDist = Math.hypot(idx, idz);
      if (iDist > 0.72 && iDist < 1.9) {
        const nx = idx / (iDist || 1);
        const nz = idz / (iDist || 1);
        const dot = fx * nx + fz * nz;
        const wrapWeight = THREE.MathUtils.smoothstep(1.9, 1.05, iDist);
        fx -= nx * dot * 1.45 * wrapWeight;
        fz -= nz * dot * 1.45 * wrapWeight;
      }

      // Gentle eddy swirl inside the Grand Sea Harbor cove (~15.8, 12.2)
      const hx = wx - 16.5;
      const hz = wz - 14.8;
      const hDist = Math.hypot(hx, hz);
      if (hDist < 9.5 && hDist > 0.2) {
        const eddy = (1 - hDist / 9.5) * 0.55;
        fx += (-hz / hDist) * eddy;
        fz += (hx / hDist) * eddy;
      }

      // Minor wake deflection near the stone channel bridge (-2.5, 17.8)
      const bx = wx + 2.5;
      const bz = wz - 17.8;
      const bDist = Math.hypot(bx, bz);
      if (bDist < 4.5 && bDist > 0.2) {
        const wake = (1 - bDist / 4.5) * 0.35;
        fx += wake * 0.9;
        fz += Math.sin(bz * 1.6) * wake * 0.55;
      }

      // Clamp magnitude and encode [-1, 1] -> [0, 255]
      const mag = Math.hypot(fx, fz);
      if (mag > 1.0) {
        fx /= mag;
        fz /= mag;
      }
      const p = (y * size + x) * 4;
      data[p] = Math.round((fx * 0.5 + 0.5) * 255);
      data[p + 1] = Math.round((fz * 0.5 + 0.5) * 255);
      // B channel stores foam/shoreline intensity proxy
      const shoreFoam = Math.max(
        Math.exp(-Math.pow((wz - (streamZ - 2.0)) * 0.85, 2)),
        iDist >= 0.88 && iDist <= 1.15 ? Math.exp(-Math.pow((iDist - 0.96) * 14.0, 2)) : 0,
      );
      data[p + 2] = Math.round(THREE.MathUtils.clamp(shoreFoam, 0, 1) * 255);
      data[p + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createPlanarFlowWater(
  scene: THREE.Scene,
  normalA: THREE.DataTexture,
  normalB: THREE.DataTexture,
  usePlanarReflector: boolean,
  reflectionSize: number,
  disposables: THREE.BufferGeometry[],
): PlanarFlowWater {
  const flowMap = createHarborFlowMapTexture();

  // Build coastal ocean geometry in Reflector-local XY plane (local +Z will point world +Y after rotation.x = -PI/2)
  const cols = 88;
  const rows = 40;
  const positions: number[] = [];
  const uvs: number[] = [];
  const shoreMasks: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const vPow = Math.pow(v, 1.32);
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const wx = -115 + u * 230;
      const zStart = getStreamZ(wx) - 2.15;
      const zEnd = 128;
      const wz = zStart + (zEnd - zStart) * vPow;

      const iDist = getIslandDist(wx, wz);
      const wy =
        iDist < 0.91
          ? -0.58
          : iDist < 0.94
            ? THREE.MathUtils.lerp(-0.58, 0.0, (iDist - 0.91) / 0.03)
            : 0.0;

      // Local XY mapped so rotating mesh by (-PI/2, 0, 0) puts (lx, ly, lz) -> (lx, lz, -ly)
      positions.push(wx, -wz, wy);
      uvs.push(wx * 0.05, wz * 0.05);

      const mainShore = Math.exp(-Math.pow((wz - zStart) * 0.42, 2));
      const islShore = iDist >= 0.88 && iDist <= 1.24 ? Math.exp(-Math.pow((iDist - 0.96) * 9.5, 2)) : 0;
      shoreMasks.push(THREE.MathUtils.clamp(Math.max(mainShore, islShore), 0, 1));
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const cIdx = a + stride;
      const dIdx = cIdx + 1;
      // CCW winding in local XY so normals point +Z local (+Y world after rotation.x = -PI/2)
      indices.push(a, cIdx, b, b, cIdx, dIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aShore', new THREE.Float32BufferAttribute(shoreMasks, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  disposables.push(geo);

  const flowWaterShader = {
    name: 'PlanarFlowWaterShader',
    uniforms: {
      color: { value: new THREE.Color(0x1b8ad1) },
      tDiffuse: { value: null as THREE.Texture | null },
      textureMatrix: { value: new THREE.Matrix4() },
      tFlowMap: { value: flowMap },
      tNormalA: { value: normalA },
      tNormalB: { value: normalB },
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.35).normalize() },
      uSunColor: { value: new THREE.Color(0xfff2d2) },
      uFogColor: { value: new THREE.Color(0x7cb8de) },
      uFogNear: { value: 72 },
      uFogFar: { value: 190 },
      uHasPlanar: { value: usePlanarReflector ? 1.0 : 0.0 },
      uReflectStrength: { value: 0.65 },
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      uniform float uTime;
      attribute float aShore;

      varying vec4 vReflectUv;
      varying vec3 vWorldPos;
      varying vec2 vWorldUv;
      varying float vShore;
      varying float vWaveCrest;

      void main() {
        vec3 pos = position;
        // Convert local XY (z = height) to world-like coords for coherent Gerstner swell
        float wx = pos.x;
        float wz = -pos.y;

        // Suppress wave displacement beneath the dry harbor island cutout
        float activeMask = step(-0.15, pos.z);
        float shoreAtten = 1.0 - aShore * 0.65;
        float w1 = sin(wx * 0.34 + uTime * 1.45) * cos(wz * 0.28 + uTime * 1.05);
        float w2 = sin((wx * 0.62 - wz * 0.44) + uTime * 2.15) * 0.45;
        float waveH = (w1 + w2) * 0.048 * shoreAtten * activeMask;
        pos.z += waveH;

        vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPosition.xyz;
        vWorldUv = vec2(wx, wz);
        vShore = aShore;
        vWaveCrest = clamp((w1 + w2) * 0.5 + 0.5, 0.0, 1.0);
        vReflectUv = textureMatrix * vec4(pos, 1.0);

        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform sampler2D tFlowMap;
      uniform sampler2D tNormalA;
      uniform sampler2D tNormalB;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform float uHasPlanar;
      uniform float uReflectStrength;

      varying vec4 vReflectUv;
      varying vec3 vWorldPos;
      varying vec2 vWorldUv;
      varying float vShore;
      varying float vWaveCrest;

      vec3 decodeNormal(vec4 s) {
        return normalize(s.xyz * 2.0 - 1.0);
      }

      void main() {
        // Sample world-aligned RG Flow Map + B shoreline foam channel
        vec2 flowUv = vec2(
          clamp((vWorldUv.x + 115.0) / 230.0, 0.0, 1.0),
          clamp((vWorldUv.y + 10.0) / 140.0, 0.0, 1.0)
        );
        vec3 flowSample = texture2D(tFlowMap, flowUv).rgb;
        vec2 flowVec = (flowSample.rg * 2.0 - 1.0) * 0.65;
        float mapFoam = flowSample.b;

        // Dual-phase flow-map advection (zero stretching reset!)
        float cycle = 0.24;
        float phase0 = fract(uTime * cycle);
        float phase1 = fract(uTime * cycle + 0.5);
        float flowBlend = abs((0.5 - phase0) / 0.5);

        vec2 tileUv = vWorldUv * 0.14;
        vec2 uv0 = tileUv - flowVec * phase0 * 1.45;
        vec2 uv1 = tileUv - flowVec * phase1 * 1.45;

        vec3 nA0 = decodeNormal(texture2D(tNormalA, uv0));
        vec3 nA1 = decodeNormal(texture2D(tNormalA, uv1));
        vec3 nFlowA = mix(nA0, nA1, flowBlend);

        vec2 detailUv0 = vWorldUv * 0.29 - flowVec * phase0 * 2.1 + vec2(uTime * 0.02, -uTime * 0.015);
        vec2 detailUv1 = vWorldUv * 0.29 - flowVec * phase1 * 2.1 + vec2(uTime * 0.02, -uTime * 0.015);
        vec3 nB0 = decodeNormal(texture2D(tNormalB, detailUv0));
        vec3 nB1 = decodeNormal(texture2D(tNormalB, detailUv1));
        vec3 nFlowB = mix(nB0, nB1, flowBlend);

        // Convert tangent-space ripple normal to world-space water normal (Y-up)
        vec3 blendedN = normalize(vec3(
          (nFlowA.x + nFlowB.x * 0.65) * 0.28,
          1.0,
          (nFlowA.y + nFlowB.y * 0.65) * 0.28
        ));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float NdotV = max(0.0, dot(blendedN, viewDir));

        // Schlick Fresnel reflection coefficient
        float fresnel = clamp(0.08 + 0.92 * pow(1.0 - NdotV, 3.6), 0.0, 1.0);

        // Depth-tinted shallow turquoise -> deep cerulean/sapphire open ocean
        vec3 shallowTint = mix(color, vec3(0.14, 0.68, 0.78), 0.52);
        vec3 deepTint = color * vec3(0.32, 0.52, 0.78);
        vec3 baseWater = mix(deepTint, shallowTint, clamp(vShore * 1.15 + mapFoam * 0.4, 0.0, 1.0));

        // Planar reflection distorted physically by flow-map water normals
        vec3 reflCol = mix(uFogColor * 0.85, uSunColor * 0.42 + uFogColor * 0.58, 0.25);
        if (uHasPlanar > 0.5 && vReflectUv.w > 0.001) {
          vec4 proj = vReflectUv;
          proj.xy += blendedN.xz * (0.26 * proj.w * (0.45 + vShore * 0.35));
          vec2 reflCoord = clamp(proj.xy / proj.w, 0.002, 0.998);
          reflCol = texture2D(tDiffuse, reflCoord).rgb;
        }

        float mixRefl = clamp((0.12 + fresnel * 0.68) * uReflectStrength, 0.0, 0.78);
        vec3 col = mix(baseWater, reflCol, mixRefl);

        // Diffuse sun lighting + sharp Blinn-Phong sun sparkle glints
        vec3 L = normalize(uSunDir);
        float diff = max(0.0, dot(blendedN, L));
        col += baseWater * uSunColor * diff * 0.32;

        // Animated shallow-water caustic shimmer near mainland shore & harbor island
        vec2 cUvA = vWorldUv * 0.62 + flowVec * (uTime * 0.14) + vec2(nFlowA.x, nFlowA.y) * 0.25;
        vec2 cUvB = vWorldUv * 0.88 - vec2(uTime * 0.08, -uTime * 0.11) + vec2(nFlowB.x, nFlowB.y) * 0.2;
        float caustA = sin(cUvA.x * 4.2 + sin(cUvA.y * 3.7)) * 0.5 + 0.5;
        float caustB = cos(cUvB.y * 4.6 + cos(cUvB.x * 3.9)) * 0.5 + 0.5;
        float caust = pow(caustA * caustB, 2.2) * clamp(vShore * 1.15, 0.0, 1.0);
        float dayLitMask = clamp(L.y * 1.6, 0.15, 1.0);
        col += mix(vec3(0.45, 0.92, 0.98), uSunColor, 0.35) * caust * 0.34 * dayLitMask;

        vec3 H = normalize(L + viewDir);
        float specSharp = pow(max(0.0, dot(blendedN, H)), 160.0);
        float specBroad = pow(max(0.0, dot(blendedN, H)), 28.0);
        col += uSunColor * (specSharp * 1.75 + specBroad * 0.16);

        // Pulsing shoreline & crest foam driven by flow noise
        float foamWave = sin(vShore * 16.0 - uTime * 2.8 + nFlowB.x * 3.5) * 0.5 + 0.5;
        float shoreFoam = smoothstep(0.36, 0.82, max(vShore, mapFoam) * (0.68 + foamWave * 0.55));
        float crestFoam = smoothstep(0.85, 0.98, vWaveCrest) * 0.22 * (1.0 - vShore);
        vec3 foamColor = mix(vec3(0.88, 0.96, 1.0), uSunColor, 0.16);
        col = mix(col, foamColor, clamp(shoreFoam * 0.65 + crestFoam, 0.0, 0.78));

        // Linear distance fog matching scene.fog
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = smoothstep(uFogNear, uFogFar, dist);
        col = mix(col, uFogColor, fogFactor);

        gl_FragColor = vec4(col, 0.96);
      }
    `,
  };

  let mesh: THREE.Mesh;
  let reflectorRef: Reflector | null = null;
  let gtaoSkip = false;
  let reflFrame = 0;
  let reflInterval = 3;
  let hideDuringReflection: THREE.Object3D[] = [];
  let uniforms: Record<string, THREE.IUniform>;

  if (usePlanarReflector) {
    const reflector = new Reflector(geo, {
      clipBias: 0.004,
      textureWidth: reflectionSize,
      textureHeight: reflectionSize,
      color: 0x1b8ad1,
      shader: flowWaterShader,
      multisample: 0,
    });
    reflector.position.set(0, 0.056, 0);
    reflector.rotation.x = -Math.PI / 2;
    const origBeforeRender = reflector.onBeforeRender.bind(reflector);
    reflector.onBeforeRender = (renderer, scn, cam, geometry, material, group) => {
      if (gtaoSkip) return;
      // Render reflection every Nth frame to halve full-scene GPU cost while staying fluid
      reflFrame++;
      if (reflFrame > 1 && reflFrame % reflInterval !== 0) return;
      const savedVis: boolean[] = [];
      for (let i = 0; i < hideDuringReflection.length; i++) {
        savedVis.push(hideDuringReflection[i].visible);
        hideDuringReflection[i].visible = false;
      }
      try {
        origBeforeRender(renderer, scn, cam, geometry, material, group);
      } finally {
        for (let i = 0; i < hideDuringReflection.length; i++) {
          hideDuringReflection[i].visible = savedVis[i];
        }
      }
    };
    const mat = reflector.material as THREE.ShaderMaterial;
    mat.transparent = true;
    mat.depthWrite = true;
    uniforms = mat.uniforms;
    reflectorRef = reflector;
    mesh = reflector;
  } else {
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(flowWaterShader.uniforms),
      vertexShader: flowWaterShader.vertexShader,
      fragmentShader: flowWaterShader.fragmentShader,
      transparent: true,
      depthWrite: true,
    });
    mat.uniforms.uHasPlanar.value = 0.0;
    mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0.056, 0);
    mesh.rotation.x = -Math.PI / 2;
    uniforms = mat.uniforms;
  }

  scene.add(mesh);

  return {
    mesh,
    uniforms,
    flowMap,
    setGtaoSkip: (skip: boolean) => {
      gtaoSkip = skip;
    },
    setHideDuringReflection: (objs: THREE.Object3D[]) => {
      hideDuringReflection = objs;
    },
    setReflectionInterval: (frames: number) => {
      reflInterval = Math.max(1, Math.min(6, Math.round(frames)));
    },
    update: (elapsed, waterColor, sunDir, sunColor, fogColor, fogNear, fogFar, reflectionStrength) => {
      uniforms.uTime.value = elapsed;
      uniforms.color.value.copy(waterColor);
      uniforms.uSunDir.value.copy(sunDir).normalize();
      uniforms.uSunColor.value.copy(sunColor);
      uniforms.uFogColor.value.copy(fogColor);
      uniforms.uFogNear.value = fogNear;
      uniforms.uFogFar.value = fogFar;
      uniforms.uReflectStrength.value = reflectionStrength;
    },
    dispose: () => {
      flowMap.dispose();
      if (reflectorRef) {
        reflectorRef.dispose();
      }
      (mesh.material as THREE.Material).dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 3. GPU-DRIVEN PARTICLE SYSTEM
// ---------------------------------------------------------------------------

export interface AtmosphericParticleSystem {
  group: THREE.Group;
  update: (elapsed: number, isNight: boolean, isMorning: boolean) => void;
  dispose: () => void;
}

/**
 * Unified GPU-driven particle system featuring:
 *  - Kind 0: Rising campfire sparks & glowing embers (additive)
 *  - Kind 1: Village chimney smoke wisps drifting in wind (soft alpha)
 *  - Kind 2: Coastal sea spray mist around harbor breakwater & island
 *  - Kind 3: Sunlit golden pollen motes (Day/Morning) -> glowing fireflies (Night!)
 */
export function createAtmosphericParticleSystem(
  scene: THREE.Scene,
  firePos: [number, number],
  chimneyPositions: [number, number, number][],
): AtmosphericParticleSystem {
  const group = new THREE.Group();
  const disposablesGeo: THREE.BufferGeometry[] = [];
  const disposablesMat: THREE.Material[] = [];

  // Shared procedural soft radial sprite texture
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 64;
  pCanvas.height = 64;
  const pCtx = pCanvas.getContext('2d')!;
  const grad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.72)');
  grad.addColorStop(0.75, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  pCtx.fillStyle = grad;
  pCtx.fillRect(0, 0, 64, 64);
  const spriteTex = new THREE.CanvasTexture(pCanvas);
  spriteTex.needsUpdate = true;

  let s = 92831;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  // --- Additive glowing particles (Campfire Embers + Pollen/Fireflies) ---
  const EMBER_COUNT = 55;
  const MOTES_COUNT = 160;
  const glowTotal = EMBER_COUNT + MOTES_COUNT;
  const gPos = new Float32Array(glowTotal * 3);
  const gSeed = new Float32Array(glowTotal);
  const gSize = new Float32Array(glowTotal);
  const gKind = new Float32Array(glowTotal);

  for (let i = 0; i < EMBER_COUNT; i++) {
    gPos[i * 3] = firePos[0] + (rand() - 0.5) * 0.4;
    gPos[i * 3 + 1] = 0.45;
    gPos[i * 3 + 2] = firePos[1] + (rand() - 0.5) * 0.4;
    gSeed[i] = rand();
    gSize[i] = 10.0 + rand() * 12.0;
    gKind[i] = 0.0;
  }
  for (let i = 0; i < MOTES_COUNT; i++) {
    const idx = EMBER_COUNT + i;
    const angle = rand() * Math.PI * 2;
    const rad = 2.0 + Math.sqrt(rand()) * 26.0;
    gPos[idx * 3] = Math.cos(angle) * rad;
    gPos[idx * 3 + 1] = 0.8 + rand() * 4.4;
    gPos[idx * 3 + 2] = Math.sin(angle) * rad - 2.0;
    gSeed[idx] = rand();
    gSize[idx] = 8.0 + rand() * 11.0;
    gKind[idx] = 1.0;
  }

  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
  glowGeo.setAttribute('aSeed', new THREE.BufferAttribute(gSeed, 1));
  glowGeo.setAttribute('aSize', new THREE.BufferAttribute(gSize, 1));
  glowGeo.setAttribute('aKind', new THREE.BufferAttribute(gKind, 1));
  disposablesGeo.push(glowGeo);

  const glowUniforms = {
    uTime: { value: 0 },
    uTex: { value: spriteTex },
    uNightMix: { value: 0 },
    uMorningMix: { value: 0 },
  };
  const glowMat = new THREE.ShaderMaterial({
    uniforms: glowUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uNightMix;
      attribute float aSeed;
      attribute float aSize;
      attribute float aKind;
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        vec3 p = position;
        if (aKind < 0.5) {
          // Rising flickering campfire sparks & embers
          float life = fract(uTime * (0.42 + aSeed * 0.25) + aSeed);
          p.y += life * 3.8;
          p.x += sin(uTime * 3.2 + aSeed * 19.0) * 0.26 * life + life * 0.35;
          p.z += cos(uTime * 2.7 + aSeed * 15.0) * 0.22 * life;
          vAlpha = sin(life * 3.14159) * (0.72 + uNightMix * 0.28);
          vColor = mix(vec3(1.6, 0.92, 0.25), vec3(1.2, 0.32, 0.08), life);
        } else {
          // Floating sunlit pollen motes -> glowing night fireflies
          float t = uTime * (0.35 + aSeed * 0.22) + aSeed * 25.0;
          p.x += sin(t * 0.8 + aSeed * 12.0) * 1.4;
          p.y += sin(t * 1.3 + aSeed * 7.0) * 0.65;
          p.z += cos(t * 0.7 + aSeed * 9.0) * 1.4;
          float twinkle = 0.5 + 0.5 * sin(uTime * (2.6 + aSeed * 3.5) + aSeed * 40.0);
          vAlpha = mix(0.28 * twinkle, 0.95 * pow(twinkle, 1.8), uNightMix);
          vColor = mix(vec3(1.0, 0.94, 0.62), vec3(1.15, 1.55, 0.45), uNightMix);
        }
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = aSize * (34.0 / max(4.0, -mvPos.z));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec4 s = texture2D(uTex, gl_PointCoord);
        float a = s.a * vAlpha;
        if (a < 0.02) discard;
        gl_FragColor = vec4(vColor * s.rgb, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposablesMat.push(glowMat);
  const glowPoints = new THREE.Points(glowGeo, glowMat);
  glowPoints.frustumCulled = false;
  group.add(glowPoints);

  // --- Soft alpha smoke & coastal sea spray particles ---
  const SMOKE_PER_CHIMNEY = 12;
  const SPRAY_COUNT = 75;
  const smokeTotal = chimneyPositions.length * SMOKE_PER_CHIMNEY + SPRAY_COUNT;
  const sPos = new Float32Array(smokeTotal * 3);
  const sSeed = new Float32Array(smokeTotal);
  const sSize = new Float32Array(smokeTotal);
  const sKind = new Float32Array(smokeTotal);

  let cursor = 0;
  for (const [cx, cy, cz] of chimneyPositions) {
    for (let i = 0; i < SMOKE_PER_CHIMNEY; i++) {
      sPos[cursor * 3] = cx;
      sPos[cursor * 3 + 1] = cy;
      sPos[cursor * 3 + 2] = cz;
      sSeed[cursor] = i / SMOKE_PER_CHIMNEY + rand() * 0.08;
      sSize[cursor] = 16.0 + rand() * 14.0;
      sKind[cursor] = 0.0;
      cursor++;
    }
  }
  for (let i = 0; i < SPRAY_COUNT; i++) {
    const wx = -26 + rand() * 58;
    const wz = getStreamZ(wx) - 1.5 + (rand() - 0.5) * 4.5;
    sPos[cursor * 3] = wx;
    sPos[cursor * 3 + 1] = 0.14;
    sPos[cursor * 3 + 2] = wz;
    sSeed[cursor] = rand();
    sSize[cursor] = 22.0 + rand() * 20.0;
    sKind[cursor] = 1.0;
    cursor++;
  }

  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  smokeGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 1));
  smokeGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
  smokeGeo.setAttribute('aKind', new THREE.BufferAttribute(sKind, 1));
  disposablesGeo.push(smokeGeo);

  const smokeUniforms = {
    uTime: { value: 0 },
    uTex: { value: spriteTex },
    uNightMix: { value: 0 },
    uMorningMix: { value: 0 },
  };
  const smokeMat = new THREE.ShaderMaterial({
    uniforms: smokeUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uNightMix;
      uniform float uMorningMix;
      attribute float aSeed;
      attribute float aSize;
      attribute float aKind;
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        vec3 p = position;
        float life = 0.0;
        if (aKind < 0.5) {
          // Chimney smoke curling gently downwind
          life = fract(uTime * 0.18 + aSeed);
          p.y += life * 4.2;
          p.x += life * 1.9 + sin(uTime * 1.1 + aSeed * 18.0) * 0.36 * life;
          p.z += life * 0.6 + cos(uTime * 0.9 + aSeed * 12.0) * 0.25 * life;
          vAlpha = sin(life * 3.14159) * 0.24 * (1.0 - life * 0.35);
          vec3 daySmoke = vec3(0.84, 0.85, 0.88);
          vec3 mornSmoke = vec3(0.95, 0.84, 0.72);
          vec3 nightSmoke = vec3(0.32, 0.38, 0.48);
          vColor = mix(mix(daySmoke, mornSmoke, uMorningMix), nightSmoke, uNightMix);
        } else {
          // Harbor & shoreline sea spray mist
          life = fract(uTime * 0.28 + aSeed);
          p.y += sin(life * 3.14159) * 0.85;
          p.x += (life - 0.5) * 1.6;
          vAlpha = sin(life * 3.14159) * 0.16;
          vColor = mix(vec3(0.88, 0.96, 1.0), vec3(0.45, 0.62, 0.78), uNightMix);
        }
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        float scaleGrow = aKind < 0.5 ? (0.7 + life * 1.45) : (0.85 + life * 0.5);
        gl_PointSize = aSize * scaleGrow * (34.0 / max(4.0, -mvPos.z));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec4 s = texture2D(uTex, gl_PointCoord);
        float a = s.a * vAlpha;
        if (a < 0.015) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  disposablesMat.push(smokeMat);
  const smokePoints = new THREE.Points(smokeGeo, smokeMat);
  smokePoints.frustumCulled = false;
  group.add(smokePoints);

  scene.add(group);

  return {
    group,
    update: (elapsed, isNight, isMorning) => {
      const nT = isNight ? 1.0 : 0.0;
      const mT = isMorning ? 1.0 : 0.0;
      glowUniforms.uTime.value = elapsed;
      glowUniforms.uNightMix.value += (nT - glowUniforms.uNightMix.value) * 0.08;
      glowUniforms.uMorningMix.value += (mT - glowUniforms.uMorningMix.value) * 0.08;
      smokeUniforms.uTime.value = elapsed;
      smokeUniforms.uNightMix.value = glowUniforms.uNightMix.value;
      smokeUniforms.uMorningMix.value = glowUniforms.uMorningMix.value;
    },
    dispose: () => {
      spriteTex.dispose();
      disposablesGeo.forEach((g) => g.dispose());
      disposablesMat.forEach((m) => m.dispose());
    },
  };
}

// ---------------------------------------------------------------------------
// 4. VOLUMETRIC LIGHTING (Crepuscular Sun Shafts + Sweeping Lighthouse Beams)
// ---------------------------------------------------------------------------

export interface VolumetricLightingRig {
  group: THREE.Group;
  update: (elapsed: number, sunPos: THREE.Vector3, sunColor: THREE.Color, atmosphere: 'morning' | 'afternoon' | 'night') => void;
  dispose: () => void;
}

export function createVolumetricLightingRig(
  scene: THREE.Scene,
  lighthouseWorldPos: [number, number, number],
  campfirePos: [number, number],
): VolumetricLightingRig {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  // Shared custom volumetric cone shader with view-angle Fresnel edge fade & axial attenuation
  const makeVolumetricMaterial = (colorHex: number, opacity: number) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: opacity },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vNormalView = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vec3 V = normalize(vViewPos);
          float rim = pow(abs(dot(normalize(vNormalView), V)), 1.9);
          // Smooth axial fade from source apex (vUv.y = 1) toward soft base (vUv.y = 0)
          float axial = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
          float dustBand = 0.84 + 0.16 * sin(vUv.y * 12.0 - uTime * 0.85 + vUv.x * 6.283);
          float alpha = rim * axial * dustBand * uOpacity;
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    mats.push(mat);
    return mat;
  };

  // A. Sweeping Coastal Lighthouse Twin Volumetric Beams
  const beaconPivot = new THREE.Group();
  beaconPivot.position.set(lighthouseWorldPos[0], lighthouseWorldPos[1], lighthouseWorldPos[2]);
  const beamGeo = new THREE.ConeGeometry(2.85, 22.0, 20, 1, true);
  // Orient apex at origin, radiating horizontally along +Z
  beamGeo.translate(0, -11.0, 0);
  beamGeo.rotateX(-Math.PI / 2);
  geos.push(beamGeo);

  const beamMat = makeVolumetricMaterial(0xffe094, 0.14);
  const beamA = new THREE.Mesh(beamGeo, beamMat);
  const beamB = new THREE.Mesh(beamGeo, beamMat);
  beamB.rotation.y = Math.PI;
  beaconPivot.add(beamA, beamB);

  // Glowing HDR Lighthouse beacon lens core (triggers selective Bloom!)
  const lensGeo = new THREE.SphereGeometry(0.32, 12, 10);
  geos.push(lensGeo);
  const lensMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.8, 2.2, 1.1),
    toneMapped: false,
  });
  mats.push(lensMat);
  beaconPivot.add(new THREE.Mesh(lensGeo, lensMat));
  group.add(beaconPivot);

  // B. Slanted Atmospheric Crepuscular Sun/Moon God-Ray Shafts over village & harbor
  const shaftGeo = new THREE.ConeGeometry(4.4, 34.0, 16, 1, true);
  shaftGeo.translate(0, -17.0, 0);
  geos.push(shaftGeo);
  const shaftMat = makeVolumetricMaterial(0xffe7b8, 0.065);
  const shaftCoords: [number, number, number, number][] = [
    [-6.0, 22.0, -4.0, 0.92],
    [7.5, 24.0, -1.5, 1.1],
    [14.5, 21.0, 10.5, 0.85],
    [-12.5, 20.0, 6.0, 0.78],
  ];
  const shafts: THREE.Mesh[] = [];
  for (const [sx, sy, sz, sc] of shaftCoords) {
    const m = new THREE.Mesh(shaftGeo, shaftMat);
    m.position.set(sx, sy, sz);
    m.scale.set(sc, 1.0, sc);
    group.add(m);
    shafts.push(m);
  }

  // C. Campfire & Harbor Volumetric Warm Glow Halo
  const haloGeo = new THREE.SphereGeometry(1.85, 14, 12);
  geos.push(haloGeo);
  const haloMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xff9234) },
      uOpacity: { value: 0.22 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float intensity = pow(max(0.0, dot(normalize(vNormalView), normalize(vViewPos))), 2.6);
        gl_FragColor = vec4(uColor, intensity * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  mats.push(haloMat);
  const fireHalo = new THREE.Mesh(haloGeo, haloMat);
  fireHalo.position.set(campfirePos[0], 0.85, campfirePos[1]);
  group.add(fireHalo);

  scene.add(group);
  const _dir = new THREE.Vector3();
  const _down = new THREE.Vector3(0, -1, 0);

  return {
    group,
    update: (elapsed, sunPos, sunColor, atmosphere) => {
      beaconPivot.rotation.y = elapsed * 0.58;

      const beamTarget = atmosphere === 'night' ? 0.42 : atmosphere === 'morning' ? 0.16 : 0.04;
      const shaftTarget = atmosphere === 'morning' ? 0.068 : atmosphere === 'afternoon' ? 0.022 : 0.03;
      const haloTarget = atmosphere === 'night' ? 0.36 : atmosphere === 'morning' ? 0.22 : 0.12;

      beamMat.uniforms.uOpacity.value += (beamTarget - beamMat.uniforms.uOpacity.value) * 0.06;
      beamMat.uniforms.uTime.value = elapsed;

      shaftMat.uniforms.uOpacity.value += (shaftTarget - shaftMat.uniforms.uOpacity.value) * 0.06;
      shaftMat.uniforms.uTime.value = elapsed;
      shaftMat.uniforms.uColor.value.lerp(sunColor, 0.08);

      haloMat.uniforms.uOpacity.value += (haloTarget - haloMat.uniforms.uOpacity.value) * 0.06;
      fireHalo.scale.setScalar(0.95 + Math.sin(elapsed * 7.4) * 0.06);

      // Align volumetric god rays downward along the active sun/moon vector
      _dir.copy(sunPos).negate().normalize();
      for (let i = 0; i < shafts.length; i++) {
        shafts[i].quaternion.setFromUnitVectors(_down, _dir);
      }
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

// ---------------------------------------------------------------------------
// 5. POST-PROCESSING PIPELINE: GTAO + HDR UNREAL BLOOM + OUTPUT PASS
// ---------------------------------------------------------------------------

export interface PostProcessingPipeline {
  composer: EffectComposer;
  gtaoPass: GTAOPass;
  bloomPass: UnrealBloomPass;
  setGtaoEnabled: (enabled: boolean) => void;
  render: (bloomStrengthTarget: number) => void;
  setSize: (w: number, h: number, pixelRatio: number) => void;
  dispose: () => void;
}

export function createPostProcessingPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  hideDuringGtao: THREE.Object3D[],
  setWaterGtaoSkip: (skip: boolean) => void,
): PostProcessingPipeline {
  const isCompact = width < 900;
  const rt = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 0,
  });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Ground Truth Ambient Occlusion (GTAO) tuned for silky-smooth framerate
  const aoScale = isCompact ? 0.3 : 0.38;
  const gtaoPass = new GTAOPass(
    scene,
    camera,
    Math.max(128, Math.floor(width * aoScale)),
    Math.max(128, Math.floor(height * aoScale)),
  );
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.blendIntensity = 0.85;
  gtaoPass.updateGtaoMaterial({
    radius: 1.75,
    distanceExponent: 1.35,
    thickness: 1.4,
    scale: 1.0,
    samples: isCompact ? 4 : 6,
    distanceFallOff: 0.9,
    screenSpaceRadius: false,
  });
  gtaoPass.updatePdMaterial({
    lumaPhi: 10,
    depthPhi: 2,
    normalPhi: 3,
    radius: 3,
    radiusExponent: 1,
    rings: 1,
    samples: 4,
  });

  // Skip volumetric cones, additive particles, and planar Reflector during GTAO normal/depth pass
  const origGtaoRender = gtaoPass.render.bind(gtaoPass);
  gtaoPass.render = (r, writeBuffer, readBuffer, deltaTime, maskActive) => {
    const savedVis: boolean[] = [];
    for (let i = 0; i < hideDuringGtao.length; i++) {
      savedVis.push(hideDuringGtao[i].visible);
      hideDuringGtao[i].visible = false;
    }
    setWaterGtaoSkip(true);
    try {
      origGtaoRender(r, writeBuffer, readBuffer, deltaTime, maskActive);
    } finally {
      setWaterGtaoSkip(false);
      for (let i = 0; i < hideDuringGtao.length; i++) {
        hideDuringGtao[i].visible = savedVis[i];
      }
    }
  };
  composer.addPass(gtaoPass);

  // Selective HDR Unreal Bloom (fractional res yields softer halos at much lower fill cost)
  const bloomScale = isCompact ? 0.28 : 0.35;
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(96, Math.floor(width * bloomScale)), Math.max(96, Math.floor(height * bloomScale))),
    0.18,
    0.38,
    1.35,
  );
  composer.addPass(bloomPass);

  // ACES Filmic tone mapping + linear-to-sRGB OutputPass
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return {
    composer,
    gtaoPass,
    bloomPass,
    setGtaoEnabled: (enabled: boolean) => {
      gtaoPass.enabled = enabled;
    },
    render: (bloomStrengthTarget: number) => {
      bloomPass.strength += (bloomStrengthTarget - bloomPass.strength) * 0.1;
      composer.render();
    },
    setSize: (w: number, h: number, pixelRatio: number) => {
      composer.setPixelRatio(pixelRatio);
      composer.setSize(w, h);
      const compactNow = w < 900;
      const scale = compactNow ? 0.3 : 0.38;
      const bScale = compactNow ? 0.28 : 0.35;
      gtaoPass.setSize(Math.max(128, Math.floor(w * scale)), Math.max(128, Math.floor(h * scale)));
      bloomPass.resolution.set(Math.max(96, Math.floor(w * bScale)), Math.max(96, Math.floor(h * bScale)));
    },
    dispose: () => {
      gtaoPass.dispose();
      bloomPass.dispose();
      outputPass.dispose();
      rt.dispose();
      composer.dispose();
    },
  };
}
