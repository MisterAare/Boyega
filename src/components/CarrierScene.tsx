import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  AMBIENT_PARKED_JETS,
  CAMERA_PRESETS,
  CameraPresetId,
  CRUISER_POS,
  DECK_TOP_Y,
  DESTROYER_POS,
  FLEET_TABS,
  FleetLaunchState,
  FleetTabId,
  FleetTabSpec,
  FleetTelemetry,
  FpvMode,
  FRIGATE1_POS,
  FRIGATE2_POS,
  SUBMARINE_POS,
  SUPPLY_SHIP_POS,
  TimeOfDay,
} from '../data/fleetData';
import {
  buildAircraftCarrier,
  buildCMVOsprey,
  buildCruiser,
  buildDestroyer,
  buildE2Hawkeye,
  buildEA18GGrowler,
  buildEscortFrigate,
  buildFighterJet,
  buildMissile,
  buildPatrolBoat,
  buildSeahawkHelicopter,
  buildSubmarine,
  buildSupplyShip,
  buildVertrepCargoSling,
  FighterJetRig,
  HelicopterRig,
  MissileRig,
  sharedWakeTime,
} from '../carrier/carrierModels';
import {
  createDeckReliefMaps,
  createFlightDeckTexture,
  createFoliageAlphaTexture,
  createHullSteelReliefMaps,
  createHullSteelTexture,
  createJetBumpMap,
  createJetLiveryTexture,
  createOceanDisplacementTexture,
  createOceanFlowMap,
  createSafetyNetAlphaTexture,
  createSteamPuffTexture,
  createSubmarineHullTexture,
  createVlsGridTexture,
  createVoronoiSteelMaps,
  createWakeTexture,
} from '../carrier/carrierTextures';
import {
  applyHullBuoyancy,
  createGerstnerOceanMaterial,
  FLEET_SEA_SPEED,
  ORIGIN_WRAP_DISTANCE,
} from '../carrier/oceanPhysics';
import {
  createFleetColliders,
  enforceAirborneMastClearance,
  enforceAirToAirSeparation,
  enforceHullStandoff,
  syncVesselCollider,
} from '../carrier/spatialPhysics';
import {
  buildInstancedCarrierBollards,
  buildInstancedCoastalRocks,
  buildInstancedSeabirds,
  buildSailingCutterWithClothSails,
  createRaymarchedCloudDome,
  solveTwoBoneIK,
  VerletClothMesh,
} from '../carrier/advancedSystems';
import {
  buildCoastalIslandWithFractalTrees,
  createFleetParticleSystem,
  createWorldWakeRibbon,
  enablePcssSoftShadows,
  type WorldWakeRibbon,
} from '../carrier/carrierEffects';
import {
  createCrepuscularRays,
  createOceanClipmapRings,
  type QualityTier,
} from '../carrier/atmosphereAndTerrain';
import {
  playFlarePopAudio,
  playHelicopterAudio,
  playJetFlybyAudio,
  playJetLaunchAudio,
  playMissileLaunchAudio,
  stopFpvAudio,
  syncFpvAudioState,
  updateHeloAudioPhase,
  updateJetAudioPhase,
} from '../utils/navalAudio';
import { createCockpitCabins } from '../carrier/cockpitCabins';

interface CarrierSceneProps {
  cameraPreset: CameraPresetId;
  cameraRequestNonce: number;
  launchRequest: { tabId: FleetTabId; nonce: number; focusOnly?: boolean } | null;
  airShowNonce: number;
  stopAirShowNonce?: number;
  activeTabId: FleetTabId | null;
  audioEnabled: boolean;
  showLabels?: boolean;
  suppressPins?: boolean;
  motionPaused?: boolean;
  liteGraphics?: boolean;
  timeOfDay?: TimeOfDay;
  onAirShowChange?: (active: boolean) => void;
  onTabClick: (tabId: FleetTabId) => void;
  onLaunchStateChange: (state: FleetLaunchState | null) => void;
  onOpenTabReady: (tabId: FleetTabId) => void;
  telemetryRef?: React.MutableRefObject<FleetTelemetry>;
}

interface ActiveTabRuntime {
  spec: FleetTabSpec;
  anchorObj: THREE.Object3D;
  jetRig?: FighterJetRig;
  missileRig?: MissileRig;
  heloRig?: HelicopterRig;
  launchElapsed: number;
  launching: boolean;
  openedDrawer: boolean;
  isAirShowOnly: boolean;
  phase: 'parked' | 'preparing' | 'launch' | 'airborne' | 'returning';
  baseScale: number;
}

interface PuffParticle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  age: number;
  life: number;
  active: boolean;
  growRate: number;
  baseOpacity: number;
}

// Reusable module-level math helpers (zero GC inside animation loop)
const _projVec = new THREE.Vector3();
const _worldPos = new THREE.Vector3();
const _smokePos = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _splinePos = new THREE.Vector3();
const _splineTan = new THREE.Vector3();
const _splineTanNext = new THREE.Vector3();
const _splineCross = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _xAxis = new THREE.Vector3(1, 0, 0);
const _zAxis = new THREE.Vector3(0, 0, 1);
const _wingTipL = new THREE.Vector3();
const _wingTipR = new THREE.Vector3();
const _matLook = new THREE.Matrix4();
const _qLook = new THREE.Quaternion();
const _qBank = new THREE.Quaternion();
const _qPitch = new THREE.Quaternion();
const _qTarget = new THREE.Quaternion();
const _qCamGoal = new THREE.Quaternion();
const _matCamLook = new THREE.Matrix4();
const _fpvPos = new THREE.Vector3();
const _fpvLook = new THREE.Vector3();
const _fpvUp = new THREE.Vector3();
const _fpvForward = new THREE.Vector3();
const _fpvRight = new THREE.Vector3();
const _lastOrbitTarget = new THREE.Vector3();
const _lastOrbitPos = new THREE.Vector3();
const _launchBlendStartPos = new THREE.Vector3();
const _launchBlendStartQuat = new THREE.Quaternion();
const _showPos = new THREE.Vector3();
const _showDir = new THREE.Vector3();
const _showScale = new THREE.Vector3();
const _showQuat = new THREE.Quaternion();
const _showMat = new THREE.Matrix4();
const _showColor = new THREE.Color();
const _showSmokePos = new THREE.Vector3();
const _showScaleZero = new THREE.Vector3(0, 0, 0);
const _showHiddenMat = new THREE.Matrix4().compose(_showPos.set(0, -999, 0), _showQuat, _showScaleZero);

function computeResponsivePreset(
  preset: CameraPresetId,
  aspect: number,
): { pos: [number, number, number]; target: [number, number, number] } {
  const base = CAMERA_PRESETS[preset];
  if (aspect >= 1.0) return base;
  const pull = aspect < 0.65 ? 1.56 : 1.3;
  const dx = base.pos[0] - base.target[0];
  const dy = base.pos[1] - base.target[1];
  const dz = base.pos[2] - base.target[2];
  return {
    pos: [base.target[0] + dx * pull, base.target[1] + dy * (pull * 0.96), base.target[2] + dz * pull],
    target: [...base.target],
  };
}

export function CarrierScene({
  cameraPreset,
  cameraRequestNonce,
  launchRequest,
  airShowNonce,
  stopAirShowNonce = 0,
  activeTabId,
  audioEnabled,
  showLabels = true,
  suppressPins = false,
  motionPaused = false,
  liteGraphics = false,
  timeOfDay = 'day',
  onAirShowChange,
  onTabClick,
  onLaunchStateChange,
  onOpenTabReady,
  telemetryRef,
}: CarrierSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [canvasVisible, setCanvasVisible] = useState(false);

  const onTabClickRef = useRef(onTabClick);
  const onLaunchStateRef = useRef(onLaunchStateChange);
  const onOpenTabReadyRef = useRef(onOpenTabReady);
  const onAirShowChangeRef = useRef(onAirShowChange);
  const audioRef = useRef(audioEnabled);
  const showLabelsRef = useRef(showLabels);
  const suppressPinsRef = useRef(suppressPins);
  const activeTabRef = useRef(activeTabId);
  const motionPausedRef = useRef(motionPaused);
  const liteGraphicsRef = useRef(liteGraphics);
  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const fpvTelemetryRef = useRef(telemetryRef);
  const fpvModeRef = useRef<FpvMode>('none');
  const airShowActiveRef = useRef(false);

  onTabClickRef.current = onTabClick;
  onLaunchStateRef.current = onLaunchStateChange;
  onOpenTabReadyRef.current = onOpenTabReady;
  onAirShowChangeRef.current = onAirShowChange;
  audioRef.current = audioEnabled;
  showLabelsRef.current = showLabels;
  suppressPinsRef.current = suppressPins;
  activeTabRef.current = activeTabId;
  motionPausedRef.current = motionPaused;
  liteGraphicsRef.current = liteGraphics;
  timeOfDayRef.current = timeOfDay;
  fpvTelemetryRef.current = telemetryRef;

  const triggerLaunchRef = useRef<((tabId: FleetTabId, airShowOnly?: boolean, focusOnly?: boolean) => void) | null>(null);
  const triggerAirShowRef = useRef<(() => void) | null>(null);
  const stopAirShowRef = useRef<(() => void) | null>(null);
  const triggerCameraRef = useRef<((preset: CameraPresetId) => void) | null>(null);
  const applyTimeOfDayRef = useRef<((mode: TimeOfDay) => void) | null>(null);

  useEffect(() => {
    if (!launchRequest) return;
    triggerLaunchRef.current?.(launchRequest.tabId, false, Boolean(launchRequest.focusOnly));
  }, [launchRequest]);

  useEffect(() => {
    if (airShowNonce === 0) return;
    triggerAirShowRef.current?.();
  }, [airShowNonce]);

  useEffect(() => {
    syncFpvAudioState(fpvModeRef.current, audioEnabled);
  }, [audioEnabled]);

  useEffect(() => {
    if (stopAirShowNonce === 0) return;
    stopAirShowRef.current?.();
  }, [stopAirShowNonce]);

  useEffect(() => {
    triggerCameraRef.current?.(cameraPreset);
  }, [cameraPreset, cameraRequestNonce]);

  useEffect(() => {
    applyTimeOfDayRef.current?.(timeOfDay);
  }, [timeOfDay]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const isMobile = window.innerWidth < 768;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const aspect = width / Math.max(height, 1);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    const basePixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(basePixelRatio);
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const scene = new THREE.Scene();
    const horizonHex = 0xc4d6e6;
    scene.background = new THREE.Color(horizonHex);
    scene.fog = new THREE.FogExp2(horizonHex, 0.002);

    // True Outdoor Maritime Daylight Sky PMREM Environment (replaces indoor RoomEnvironment boxes!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const skyEnvScene = new THREE.Scene();
    const skyEnvGeo = new THREE.SphereGeometry(60, 24, 16);
    const skyEnvMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uTop: { value: new THREE.Color(0x1b4e84) },
        uMid: { value: new THREE.Color(0x6da1cc) },
        uHorizon: { value: new THREE.Color(horizonHex) },
        uSea: { value: new THREE.Color(0x0b2a47) },
        uSunDir: { value: new THREE.Vector3(48, 68, 28).normalize() },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uSea;
        uniform vec3 uSunDir;
        varying vec3 vDir;
        void main() {
          float y = vDir.y;
          vec3 col;
          if (y >= 0.0) {
            col = mix(uHorizon, uMid, smoothstep(0.0, 0.25, y));
            col = mix(col, uTop, smoothstep(0.22, 0.8, y));
            float sunDot = max(dot(vDir, normalize(uSunDir)), 0.0);
            col += vec3(1.0, 0.96, 0.88) * (pow(sunDot, 18.0) * 0.28 + pow(sunDot, 220.0) * 1.15);
          } else {
            col = mix(uHorizon, uSea, smoothstep(0.0, -0.28, y));
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyEnvMesh = new THREE.Mesh(skyEnvGeo, skyEnvMat);
    skyEnvScene.add(skyEnvMesh);
    let envRT = pmrem.fromScene(skyEnvScene, 0.025);
    scene.environment = envRT.texture;

    // Realistic Atmospheric Maritime Sky Dome (Rayleigh gradient + subtle Mie solar glow)
    const skyGeo = new THREE.SphereGeometry(290, 28, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1e5388) },
        midColor: { value: new THREE.Color(0x74a3cb) },
        horizonColor: { value: new THREE.Color(horizonHex) },
        uSunDir: { value: new THREE.Vector3(48, 68, 28).normalize() },
        uSunColor: { value: new THREE.Color(0xfff4de) },
        uSunStrength: { value: 0.42 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunStrength;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = max(dir.y, 0.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
          col = mix(col, topColor, smoothstep(0.2, 0.76, h));
          // Subtle photographic Rayleigh horizon atmospheric scatter + Mie solar halo
          float hazeBand = exp(-h * 9.0) * 0.14;
          col = mix(col, horizonColor, hazeBand);
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float mieHalo = pow(sunDot, 16.0) * 0.26 + pow(sunDot, 280.0) * 0.95;
          col += uSunColor * mieHalo * uSunStrength;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyMesh);

    // Responsive FOV & OrbitControls (gentle telephoto DSLR feel on desktop + extended far plane for clipmaps)
    const initialFov = aspect < 0.75 ? 56 : aspect < 1.0 ? 50 : 40;
    const camera = new THREE.PerspectiveCamera(initialFov, aspect, 0.5, 900);
    const cockpitCabins = createCockpitCabins(renderer);
    camera.add(cockpitCabins.root);
    scene.add(camera);
    const initPreset = computeResponsivePreset('overview', aspect);
    camera.position.set(...initPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = isMobile ? 0.78 : 0.92;
    controls.zoomSpeed = isMobile ? 0.9 : 0.98;
    controls.enablePan = !isMobile;
    controls.maxPolarAngle = Math.PI * 0.465;
    controls.minPolarAngle = 0.14;
    controls.minDistance = 16;
    controls.maxDistance = 148;
    controls.update();

    let camTransitionActive = false;
    let airShowShakeAmp = 0;
    let prevShakeX = 0;
    let prevShakeY = 0;
    controls.addEventListener('start', () => {
      camTransitionActive = false;
      airShowShakeAmp = 0;
    });

    // Upgrade Three.js PCF shadow map chunk to denser 9-tap soft PCSS Vogel-disk filtering
    if (!isSoftwareGl) {
      enablePcssSoftShadows();
    }

    // Natural Full-Frame DSLR Daylight 3-Point Rig + Ultra-Sharp Soft PCSS Shadow Frustum
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e4a6e, 0.88);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff6e8, 1.95);
    sun.position.set(48, 68, 28);
    sun.castShadow = !isSoftwareGl;
    const shadowSize = isMobile ? 1024 : 2048;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.radius = 2.4;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 220;
    sun.shadow.camera.left = -82;
    sun.shadow.camera.right = 82;
    sun.shadow.camera.top = 82;
    sun.shadow.camera.bottom = -82;
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.032;
    const sunBaseOffset = new THREE.Vector3(48, 68, 28);
    const rimBaseOffset = new THREE.Vector3(-46, 28, -40);
    scene.add(sun);
    scene.add(sun.target);

    const rim = new THREE.DirectionalLight(0xc7e2f7, 0.44);
    rim.position.copy(rimBaseOffset);
    scene.add(rim);

    // Full Procedural PBR Texture Suite (Albedo, Bump, Roughness, Displacement, Flow Map, Alpha Masks, Military Livery)
    const deckTex = createFlightDeckTexture(renderer);
    const deckRelief = createDeckReliefMaps(renderer);
    const hullTex = createHullSteelTexture(renderer, '#7B8894');
    const hullRelief = createHullSteelReliefMaps(renderer);
    const wakeTex = createWakeTexture(renderer);
    const steamTex = createSteamPuffTexture(renderer);
    const oceanDispTex = createOceanDisplacementTexture(renderer);
    const oceanFlowTex = createOceanFlowMap(renderer);
    const safetyNetTex = createSafetyNetAlphaTexture(renderer);
    const foliageTex = createFoliageAlphaTexture(renderer);
    const jetLiveryTex = createJetLiveryTexture(renderer);
    const jetBumpTex = createJetBumpMap(renderer);
    const vlsTex = createVlsGridTexture(renderer);
    const subTex = createSubmarineHullTexture(renderer);
    const voronoiSteel = createVoronoiSteelMaps(renderer);

    const useHighFx = !isSoftwareGl && !isMobile;

    // Post-Processing Composer: Half-res GTAO + Restrained HDR Bloom (disabled on mobile & auto-bypassed if FPS drops)
    let composer: EffectComposer | null = null;
    let gtaoPass: GTAOPass | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let useComposer = useHighFx && !liteGraphicsRef.current;
    if (useHighFx) {
      composer = new EffectComposer(renderer);
      composer.setSize(width, height);
      composer.addPass(new RenderPass(scene, camera));

      const hw = Math.max(1, Math.floor(width / 2));
      const hh = Math.max(1, Math.floor(height / 2));
      gtaoPass = new GTAOPass(scene, camera, hw, hh);
      gtaoPass.output = GTAOPass.OUTPUT.Default;
      gtaoPass.blendIntensity = 0.34;
      gtaoPass.updateGtaoMaterial({
        radius: 2.6,
        distanceExponent: 2.0,
        thickness: 1.8,
        scale: 1.0,
        samples: 8,
      });
      composer.addPass(gtaoPass);

      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(hw, hh),
        0.045, // strictly restrained glow for hot HDR rocket flames & nav beacons only
        0.20,
        2.2, // creamy highlight roll-off: daylight hulls, white superstructures & foam NEVER blow out
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    const sunDirVec = new THREE.Vector3(48, 68, 28).normalize();
    let autoQualityCap: QualityTier = isSoftwareGl ? 'low' : useHighFx ? 'high' : 'med';
    const getQualityTier = (): QualityTier => {
      if (isSoftwareGl || liteGraphicsRef.current || autoQualityCap === 'low') return 'low';
      if (autoQualityCap === 'med' || !useHighFx) return 'med';
      return 'high';
    };
    let lastRayQuality: QualityTier = getQualityTier();

    // Raymarched Volumetric Cumulus Cloud Dome (3D FBM + Henyey-Greenstein silver lining scattering)
    const raymarchedClouds = createRaymarchedCloudDome(useHighFx);
    raymarchedClouds.setAtmosphere('afternoon');
    scene.add(raymarchedClouds.mesh);

    // Lightweight Clamped Additive Crepuscular God-Rays synced to sun vector
    const crepuscularRays = createCrepuscularRays(sunDirVec, lastRayQuality);
    scene.add(crepuscularRays.group);

    // Distant Coastal Harbor Headland Island pushed back for clean uncrowded horizon framing
    const coastalIsland = buildCoastalIslandWithFractalTrees(foliageTex, oceanDispTex);
    coastalIsland.position.set(118, -0.4, -154);
    coastalIsland.scale.setScalar(0.90);
    // GPU-Instanced basalt coastal rocks ringing the headland shoals (1 draw call)
    coastalIsland.add(buildInstancedCoastalRocks());
    scene.add(coastalIsland);

    // Shared Strike Group Formation Root — physically advances forward along -Z!
    const fleetRoot = new THREE.Group();
    scene.add(fleetRoot);

    // GPU-Instanced soaring seabirds / albatrosses gliding over the strike group (1 draw call)
    const seabirds = buildInstancedSeabirds();
    fleetRoot.add(seabirds.mesh);

    // GPU Vertex-Shader Particle System (`THREE.Points`, ballistic kinematics computed on GPU)
    const particles = createFleetParticleSystem(steamTex, useHighFx ? 320 : 140);
    scene.add(particles.points);

    // 4-Wave Trochoidal Gerstner Ocean + Jacobian Breaking Crest Foam + Beer-Lambert Depth Absorption
    const oceanSegs = useHighFx ? 72 : 36;
    const oceanGeo = new THREE.PlaneGeometry(540, 540, oceanSegs, oceanSegs);
    oceanGeo.rotateX(-Math.PI / 2);
    const { material: oceanMat, uniforms: oceanUniforms } = createGerstnerOceanMaterial(
      oceanFlowTex,
      oceanDispTex,
      useHighFx,
    );
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.receiveShadow = true;
    oceanMesh.renderOrder = 1;
    scene.add(oceanMesh);

    // Nested Concentric Horizon Bathymetry Clipmap Rings
    const oceanClipmaps = createOceanClipmapRings(lastRayQuality);
    scene.add(oceanClipmaps.group);

    const addBowSpray = (parent: THREE.Group, x: number, z: number, width: number, length: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(width, length),
        new THREE.MeshBasicMaterial({
          map: steamTex,
          transparent: true,
          opacity: 0.56,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.28, z);
      parent.add(m);
    };

    // 1. Hero Aircraft Carrier (CVN-78) with calibrated PBR steel, Voronoi JBD armor & GPU-instanced bollards
    const carrier = buildAircraftCarrier(deckTex, hullTex, wakeTex, {
      deckBumpMap: deckRelief.bumpMap,
      deckRoughnessMap: deckRelief.roughnessMap,
      safetyNetAlphaTex: safetyNetTex,
      hullBumpMap: hullRelief.bumpMap,
      hullRoughnessMap: hullRelief.roughnessMap,
      voronoiSteel,
    });
    carrier.group.add(buildInstancedCarrierBollards(DECK_TOP_Y));
    // Wrap Carrier Naval Ensign Flag in a real Verlet spring-mass Cloth Simulation!
    const flagCloth = new VerletClothMesh(
      carrier.flagMesh.geometry as THREE.PlaneGeometry,
      carrier.flagMesh.material as THREE.Material,
      8,
      2,
      (col) => col === 0,
    );
    addBowSpray(carrier.group, 0, -31.2, 7.6, 5.2);

    // Lightweight GPU-Instanced Carrier Flight-Deck Perimeter Edge Lights (glow at Dusk & Night — 1 draw call!)
    const edgeCoords: [number, number][] = [
      [-6.8, -28], [-6.8, -20], [-6.8, -12], [-7.4, -4], [-8.8, 4], [-8.8, 12], [-7.6, 20], [-6.4, 26],
      [6.4, -28], [6.8, -20], [7.2, -12], [7.4, -4], [7.4, 4], [7.4, 12], [6.8, 20], [6.0, 26],
    ];
    const edgeLightGeo = new THREE.SphereGeometry(0.18, 6, 6);
    const edgeLightMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.4, 1.85, 0.72),
      toneMapped: false,
      transparent: true,
      opacity: 0.92,
    });
    const deckEdgeLights = new THREE.InstancedMesh(edgeLightGeo, edgeLightMat, edgeCoords.length);
    const _edgeMat4 = new THREE.Matrix4();
    edgeCoords.forEach(([ex, ez], idx) => {
      _edgeMat4.makeTranslation(ex, DECK_TOP_Y + 0.14, ez);
      deckEdgeLights.setMatrixAt(idx, _edgeMat4);
    });
    deckEdgeLights.instanceMatrix.needsUpdate = true;
    deckEdgeLights.visible = false;
    carrier.group.add(deckEdgeLights);

    fleetRoot.add(carrier.group);

    // Classic White Naval Academy Sailing Cutter gliding well outside the main fleet formation
    const sailingCutter = buildSailingCutterWithClothSails(wakeTex);
    sailingCutter.group.position.set(-68, 0, 66);
    fleetRoot.add(sailingCutter.group);

    // 2. Accompanying Guided-Missile Destroyer Flight III (Starboard Forward — hosts 3 vertical-launch Missile tabs!)
    const destroyer = buildDestroyer(hullTex, wakeTex, vlsTex, hullRelief, voronoiSteel);
    destroyer.group.position.set(...DESTROYER_POS);
    addBowSpray(destroyer.group, 0, -13.2, 4.6, 4.0);
    fleetRoot.add(destroyer.group);

    // 3. Naval Supply Ship / Replenishment Oiler (Port Side — hosts 3 Helicopter tabs on open helipads!)
    const supplyShip = buildSupplyShip(hullTex, wakeTex, hullRelief, voronoiSteel);
    supplyShip.group.position.set(...SUPPLY_SHIP_POS);
    addBowSpray(supplyShip.group, 0, -14.2, 5.4, 4.2);
    fleetRoot.add(supplyShip.group);

    // 3b. Authentic Replenishment-at-Sea (RAS) Catenary Highline Transfer Cables + Animated Cargo Trolley (Supply Ship -> Carrier)
    const rasMat = new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.85 });
    const rasHoseMat = new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.75 });
    const rasCurves: THREE.QuadraticBezierCurve3[] = [];
    for (const [idx, gz] of [-6.4, -0.6, 5.2].entries()) {
      const start = new THREE.Vector3(SUPPLY_SHIP_POS[0] + 5.2, 6.4, SUPPLY_SHIP_POS[2] + gz);
      const mid = new THREE.Vector3(-16.2, 3.8 + (idx % 2) * 0.45, gz + 0.4);
      const end = new THREE.Vector3(-9.4, DECK_TOP_Y + 0.85, gz - 0.6);
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      rasCurves.push(curve);
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(16));
      fleetRoot.add(new THREE.Line(geo, idx === 1 ? rasHoseMat : rasMat));
    }
    const rasTrolley = new THREE.Group();
    const tBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.56, 0.92),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 }),
    );
    tBox.position.y = -0.35;
    rasTrolley.add(tBox);
    const tHook = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 }),
    );
    rasTrolley.add(tHook);
    fleetRoot.add(rasTrolley);

    // 3c. Carrier Catapult Chase Strobe Guide Lights (live pulsing green/amber launch strips on Cat 1 & Cat 2!)
    const catLights: THREE.Mesh[] = [];
    const catLightGeo = new THREE.SphereGeometry(0.12, 6, 6);
    for (const cx of [-3.2, 2.2]) {
      for (let i = 0; i < 5; i++) {
        const lm = new THREE.Mesh(
          catLightGeo,
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(0.2, 2.4, 1.2),
            toneMapped: false,
            transparent: true,
            opacity: 0.3,
          }),
        );
        lm.position.set(cx, DECK_TOP_Y + 0.14, -24.0 - i * 1.65);
        carrier.group.add(lm);
        catLights.push(lm);
      }
    }

    // 4. Mount Strike Group ships first so all 12 tabs mount directly onto ALL 7 vessels!
    const cruiser = buildCruiser(hullTex, wakeTex, vlsTex, hullRelief, voronoiSteel);
    cruiser.group.position.set(...CRUISER_POS);
    addBowSpray(cruiser.group, 0, -14.6, 4.8, 4.2);
    fleetRoot.add(cruiser.group);

    const submarine = buildSubmarine(wakeTex, subTex);
    submarine.group.position.set(...SUBMARINE_POS);
    submarine.group.rotation.y = 0; // Shared fleet forward heading (-Z)
    addBowSpray(submarine.group, 0, -8.8, 3.8, 3.2);
    const subHaloCanvas = document.createElement('canvas');
    subHaloCanvas.width = 128;
    subHaloCanvas.height = 256;
    const sctx = subHaloCanvas.getContext('2d')!;
    const sGrad = sctx.createRadialGradient(64, 128, 10, 64, 128, 62);
    sGrad.addColorStop(0, 'rgba(6,24,38,0.86)');
    sGrad.addColorStop(0.55, 'rgba(18,92,126,0.52)');
    sGrad.addColorStop(1, 'rgba(18,92,126,0)');
    sctx.fillStyle = sGrad;
    sctx.fillRect(0, 0, 128, 256);
    const subHaloTex = new THREE.CanvasTexture(subHaloCanvas);
    subHaloTex.colorSpace = THREE.SRGBColorSpace;
    const subShadowWindow = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 23),
      new THREE.MeshBasicMaterial({
        map: subHaloTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    subShadowWindow.rotation.x = -Math.PI / 2;
    subShadowWindow.position.set(0, 0.24, 0.2);
    submarine.group.add(subShadowWindow);
    fleetRoot.add(submarine.group);

    const frigate1 = buildEscortFrigate(hullTex, wakeTex, hullRelief);
    frigate1.position.set(...FRIGATE1_POS);
    addBowSpray(frigate1, 0, -11.4, 3.8, 3.4);
    fleetRoot.add(frigate1);

    const frigate2 = buildEscortFrigate(hullTex, wakeTex, hullRelief, vlsTex, true);
    frigate2.position.set(...FRIGATE2_POS);
    frigate2.scale.setScalar(1.06);
    addBowSpray(frigate2, 0, -11.4, 3.8, 3.4);
    fleetRoot.add(frigate2);

    // Persistent World-Space Trailing Kelvin V-Wake Foam Ribbons for all 8 vessels
    const wakeRibbons: Record<string, WorldWakeRibbon> = {
      carrier: createWorldWakeRibbon(wakeTex, 48, 5.2, 2.7, 0.68),
      destroyer: createWorldWakeRibbon(wakeTex, 38, 2.2, 2.9, 0.56),
      cruiser: createWorldWakeRibbon(wakeTex, 38, 2.4, 2.9, 0.58),
      supply: createWorldWakeRibbon(wakeTex, 38, 3.1, 2.6, 0.54),
      frigate1: createWorldWakeRibbon(wakeTex, 34, 1.9, 2.9, 0.52),
      frigate2: createWorldWakeRibbon(wakeTex, 34, 2.0, 2.9, 0.52),
      submarine: createWorldWakeRibbon(wakeTex, 30, 1.5, 2.6, 0.48),
      cutter: createWorldWakeRibbon(wakeTex, 24, 1.0, 2.5, 0.40),
    };
    Object.values(wakeRibbons).forEach((wr) => scene.add(wr.mesh));

    const getVesselGroup = (vessel: FleetTabSpec['vessel']): THREE.Group => {
      switch (vessel) {
        case 'carrier': return carrier.group;
        case 'destroyer': return destroyer.group;
        case 'supply': return supplyShip.group;
        case 'cruiser': return cruiser.group;
        case 'submarine': return submarine.hull;
        case 'frigate1': return frigate1;
        case 'frigate2': return frigate2;
      }
    };

    const colliders = createFleetColliders();
    const majorVessels = [
      colliders.carrier,
      colliders.destroyer,
      colliders.supply,
      colliders.cruiser,
      colliders.submarine,
      colliders.frigate1,
      colliders.frigate2,
    ];
    const allNavObstacles = [...majorVessels, colliders.cutter];

    // Mount ALL 12 Interactive Tabs spread cleanly across ALL 7 Strike Group vessels!
    const tabRuntimes: ActiveTabRuntime[] = [];
    const clickableProxies: THREE.Object3D[] = [];

    const JET_SCALE = 0.72; // Realistic F/A-18E/F scale vs CVN-78 angled flight deck (zero wing overlap)

    for (const spec of FLEET_TABS) {
      const parentGroup = getVesselGroup(spec.vessel);
      if (spec.action === 'jet') {
        const rig = buildFighterJet(spec.accentNum, true, jetLiveryTex, jetBumpTex);
        rig.group.scale.setScalar(JET_SCALE);
        rig.group.position.set(...spec.localPos);
        rig.group.rotation.y = spec.localYaw;
        rig.hitProxy.userData.tabId = spec.id;
        parentGroup.add(rig.group);
        clickableProxies.push(rig.hitProxy);
        tabRuntimes.push({
          spec,
          anchorObj: rig.group,
          jetRig: rig,
          launchElapsed: 0,
          launching: false,
          openedDrawer: false,
          isAirShowOnly: false,
          phase: 'parked',
          baseScale: JET_SCALE,
        });
      } else if (spec.action === 'missile') {
        const rig = buildMissile(spec.accentNum, true);
        rig.group.position.set(...spec.localPos);
        rig.group.rotation.y = spec.localYaw;
        rig.hitProxy.userData.tabId = spec.id;
        parentGroup.add(rig.group);
        clickableProxies.push(rig.hitProxy);
        tabRuntimes.push({
          spec,
          anchorObj: rig.group,
          missileRig: rig,
          launchElapsed: 0,
          launching: false,
          openedDrawer: false,
          isAirShowOnly: false,
          phase: 'parked',
          baseScale: 1,
        });
      } else {
        const rig = buildSeahawkHelicopter(spec.accentNum, true);
        const heloScale = 0.62; // Realistic naval scale: Seahawk visibly smaller than F/A-18
        rig.group.scale.setScalar(heloScale);
        rig.group.position.set(...spec.localPos);
        rig.group.rotation.y = spec.localYaw;
        rig.hitProxy.userData.tabId = spec.id;
        parentGroup.add(rig.group);
        clickableProxies.push(rig.hitProxy);
        tabRuntimes.push({
          spec,
          anchorObj: rig.group,
          heloRig: rig,
          launchElapsed: 0,
          launching: false,
          openedDrawer: false,
          isAirShowOnly: false,
          phase: 'parked',
          baseScale: heloScale,
        });
      }
    }

    // 5. Ambient parked carrier air wing: EA-18G Growler (jamming pods!) + E-2D Hawkeye AWACS + CMV-22B Osprey COD tiltrotor!
    if (AMBIENT_PARKED_JETS[0]) {
      const aj = AMBIENT_PARKED_JETS[0];
      const growler = buildEA18GGrowler(jetLiveryTex, jetBumpTex);
      growler.group.scale.setScalar(JET_SCALE);
      growler.group.position.set(aj.pos[0], DECK_TOP_Y, aj.pos[1]);
      growler.group.rotation.y = aj.yaw;
      carrier.group.add(growler.group);
    }
    const hawkeye = buildE2Hawkeye(jetLiveryTex, jetBumpTex);
    hawkeye.group.scale.setScalar(0.62);
    hawkeye.group.position.set(3.2, DECK_TOP_Y, 18.6);
    hawkeye.group.rotation.y = 0.55;
    carrier.group.add(hawkeye.group);

    // CMV-22B Osprey Tiltrotor Carrier Onboard Delivery aircraft parked on open aft apron
    const osprey = buildCMVOsprey(jetLiveryTex, jetBumpTex);
    osprey.group.scale.setScalar(0.60);
    osprey.group.position.set(0.8, DECK_TOP_Y, 23.6);
    osprey.group.rotation.y = 0.08;
    carrier.group.add(osprey.group);

    // 6. Patrolling 2-Ship Fighter CAP Formation on closed CatmullRomCurve3 flight splines!
    const capSpline = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 31, -56),
        new THREE.Vector3(64, 33, -34),
        new THREE.Vector3(78, 30, 20),
        new THREE.Vector3(24, 34, 46),
        new THREE.Vector3(-42, 31, 34),
        new THREE.Vector3(-76, 33, -18),
      ],
      true,
      'centripetal',
    );
    const wingSpline = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-8, 29.6, -64),
        new THREE.Vector3(74, 31.4, -40),
        new THREE.Vector3(88, 28.8, 26),
        new THREE.Vector3(30, 32.4, 54),
        new THREE.Vector3(-50, 29.6, 40),
        new THREE.Vector3(-86, 31.4, -24),
      ],
      true,
      'centripetal',
    );
    const awacsSpline = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(58, 24.5, -16),
        new THREE.Vector3(28, 26.2, -52),
        new THREE.Vector3(-44, 24.0, -48),
        new THREE.Vector3(-62, 26.0, 4),
        new THREE.Vector3(-18, 24.2, 42),
        new THREE.Vector3(46, 25.8, 26),
      ],
      true,
      'centripetal',
    );
    // Shared vertical-to-ballistic missile launch spline (VLS hatch exit -> pitch-over -> forward arc)
    const missileSpline = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 9.5, 0),
      new THREE.Vector3(0.4, 19.5, -2.2),
      new THREE.Vector3(2.2, 29.5, -10.5),
      new THREE.Vector3(5.6, 37.5, -24.0),
      new THREE.Vector3(9.0, 42.5, -39.0),
    ]);

    const makeContrail = (segments = 24, opacity = 0.42) => {
      const positions = new Float32Array(segments * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0xf1f8ff,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      scene.add(line);
      let init = false;
      return {
        line,
        push: (v: THREE.Vector3) => {
          const arr = geo.attributes.position.array as Float32Array;
          if (!init) {
            for (let i = 0; i < segments; i++) {
              arr[i * 3] = v.x;
              arr[i * 3 + 1] = v.y;
              arr[i * 3 + 2] = v.z;
            }
            init = true;
          } else {
            for (let i = segments - 1; i > 0; i--) {
              arr[i * 3] = arr[(i - 1) * 3];
              arr[i * 3 + 1] = arr[(i - 1) * 3 + 1];
              arr[i * 3 + 2] = arr[(i - 1) * 3 + 2];
            }
            arr[0] = v.x;
            arr[1] = v.y;
            arr[2] = v.z;
          }
          geo.attributes.position.needsUpdate = true;
        },
        shiftZ: (dz: number) => {
          const arr = geo.attributes.position.array as Float32Array;
          for (let i = 0; i < segments; i++) {
            arr[i * 3 + 2] += dz;
          }
          geo.attributes.position.needsUpdate = true;
        },
      };
    };

    const capJet = buildFighterJet(0x64748b, false, jetLiveryTex, jetBumpTex);
    capJet.group.scale.setScalar(JET_SCALE);
    capJet.gearGroup.visible = false;
    capJet.chockGroup.visible = false;
    capJet.afterburners.visible = true;
    capJet.burnOuterL.scale.set(0.6, 0.6, 0.52);
    capJet.burnOuterR.scale.set(0.6, 0.6, 0.52);
    capJet.vaporL.visible = true;
    capJet.vaporR.visible = true;
    fleetRoot.add(capJet.group);
    const capTrailL = makeContrail(24, 0.44);
    const capTrailR = makeContrail(24, 0.44);

    const wingmanJet = buildFighterJet(0x0284c7, false, jetLiveryTex, jetBumpTex);
    wingmanJet.group.scale.setScalar(JET_SCALE);
    wingmanJet.gearGroup.visible = false;
    wingmanJet.chockGroup.visible = false;
    wingmanJet.afterburners.visible = true;
    wingmanJet.burnOuterL.scale.set(0.55, 0.55, 0.48);
    wingmanJet.burnOuterR.scale.set(0.55, 0.55, 0.48);
    wingmanJet.vaporL.visible = true;
    wingmanJet.vaporR.visible = true;
    fleetRoot.add(wingmanJet.group);
    const wingTrailL = makeContrail(24, 0.40);
    const wingTrailR = makeContrail(24, 0.40);

    // 6b. Airborne E-2D Hawkeye AWACS banking gracefully along CatmullRomCurve3 spline!
    const airHawkeye = buildE2Hawkeye(jetLiveryTex, jetBumpTex);
    airHawkeye.group.scale.setScalar(0.76);
    fleetRoot.add(airHawkeye.group);

    // 7. Ambient Orbiting MH-60R Seahawk ASW Helicopter (scaled smaller than fighter jets!)
    const patrolHelo = buildSeahawkHelicopter(0x475569, false);
    patrolHelo.group.scale.setScalar(0.62);
    fleetRoot.add(patrolHelo.group);

    // Moving ocean downwash ripple beneath orbiting patrol helicopter
    const patrolWashRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.55, 28),
      new THREE.MeshBasicMaterial({
        color: 0xdff2ff,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    patrolWashRing.rotation.x = -Math.PI / 2;
    patrolWashRing.position.y = 0.22;
    fleetRoot.add(patrolWashRing);

    // 7d. Second MH-60R Seahawk hovering ASW screen clear starboard-aft of Submarine
    const aswHoverHelo = buildSeahawkHelicopter(0x0ea5e9, false);
    aswHoverHelo.group.scale.setScalar(0.62);
    aswHoverHelo.group.position.set(34.0, 6.2, 22.0);
    aswHoverHelo.group.rotation.y = -2.35;
    fleetRoot.add(aswHoverHelo.group);

    const washRings: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const wr = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.48, 28),
        new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      wr.rotation.x = -Math.PI / 2;
      wr.position.set(34.0, 0.22, 22.0);
      fleetRoot.add(wr);
      washRings.push(wr);
    }

    // 7c. Live MH-60S VERTREP Utility Helicopter shuttling suspended cargo net between Supply Ship & Carrier!
    const vertrepHelo = buildSeahawkHelicopter(0x334155, false);
    vertrepHelo.group.scale.setScalar(0.62);
    const cargoSling = buildVertrepCargoSling();
    vertrepHelo.group.add(cargoSling);
    fleetRoot.add(vertrepHelo.group);

    // 7b. Live Carrier Touch-and-Go / Wave-Off Strike Jet (continuous real military flight ops!)
    const landingJet = buildFighterJet(0x334155, false, jetLiveryTex, jetBumpTex);
    landingJet.group.scale.setScalar(JET_SCALE);
    landingJet.gearGroup.visible = true;
    landingJet.chockGroup.visible = false;
    landingJet.afterburners.visible = false;
    carrier.group.add(landingJet.group);

    // 8c. Subtle expanding ocean Sonar Ping Rings pulsing outward around the Virginia-class Submarine
    const sonarRings: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const sr = new THREE.Mesh(
        new THREE.RingGeometry(2.6, 3.05, 32),
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.5,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      sr.rotation.x = -Math.PI / 2;
      sr.position.set(SUBMARINE_POS[0], 0.22, SUBMARINE_POS[2]);
      fleetRoot.add(sr);
      sonarRings.push(sr);
    }

    // 8d. Two High-Speed Navy RHIB Security Patrol Boats weaving around the Strike Group!
    const patrolBoat1 = buildPatrolBoat(wakeTex);
    fleetRoot.add(patrolBoat1);
    const patrolBoat2 = buildPatrolBoat(wakeTex);
    fleetRoot.add(patrolBoat2);

    // Shared World-Space Steam / Missile Smoke / Rotor Wash Puff Pool (capped tight on mobile)
    const puffPool: PuffParticle[] = [];
    const maxPuffs = isMobile ? 20 : 25;
    for (let i = 0; i < maxPuffs; i++) {
      const mat = new THREE.SpriteMaterial({
        map: steamTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      scene.add(sp);
      puffPool.push({
        sprite: sp,
        vel: new THREE.Vector3(),
        age: 0,
        life: 1,
        active: false,
        growRate: 3.2,
        baseOpacity: 0.58,
      });
    }
    let puffCursor = 0;
    const spawnWorldPuff = (
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      scale: number,
      life = 1.0,
      growRate = 3.2,
      baseOpacity = 0.58,
      tintHex = 0xffffff,
    ) => {
      const p = puffPool[puffCursor];
      puffCursor = (puffCursor + 1) % puffPool.length;
      p.active = true;
      p.age = 0;
      p.life = life + Math.random() * 0.45;
      p.growRate = growRate;
      p.baseOpacity = baseOpacity;
      p.sprite.visible = true;
      p.sprite.position.set(x, y, z);
      p.sprite.scale.setScalar(scale);
      (p.sprite.material as THREE.SpriteMaterial).color.setHex(tintHex);
      p.vel.set(vx + (Math.random() - 0.5) * 0.9, vy + Math.random() * 0.5, vz + (Math.random() - 0.5) * 0.9);
    };

    // Dedicated lightweight Helo Rotor-Wash Dust/Spray Pool (strict cap: 18 <= 20 sprites, zero GC!)
    const HELO_WASH_COUNT = 18;
    const heloWashPool: PuffParticle[] = [];
    for (let i = 0; i < HELO_WASH_COUNT; i++) {
      const mat = new THREE.SpriteMaterial({
        map: steamTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.renderOrder = 3;
      scene.add(sp);
      heloWashPool.push({
        sprite: sp,
        vel: new THREE.Vector3(),
        age: 0,
        life: 1,
        active: false,
        growRate: 2.2,
        baseOpacity: 0.28,
      });
    }
    let heloWashCursor = 0;
    let heloWashActiveCount = 0;
    const spawnHeloWash = (
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      scale: number,
      life = 0.85,
      baseOpacity = 0.26,
      tintHex = 0xe2eff8,
    ) => {
      const p = heloWashPool[heloWashCursor];
      heloWashCursor = (heloWashCursor + 1) % HELO_WASH_COUNT;
      if (!p.active) heloWashActiveCount++;
      p.active = true;
      p.age = 0;
      p.life = life;
      p.growRate = 2.6;
      p.baseOpacity = baseOpacity;
      p.sprite.visible = true;
      p.sprite.position.set(x, y, z);
      p.sprite.scale.setScalar(scale);
      (p.sprite.material as THREE.SpriteMaterial).color.setHex(tintHex);
      p.vel.set(vx, vy, vz);
    };
    const clearHeloWash = () => {
      for (let i = 0; i < HELO_WASH_COUNT; i++) {
        heloWashPool[i].active = false;
        heloWashPool[i].sprite.visible = false;
      }
      heloWashActiveCount = 0;
    };

    // Dedicated Air Show Formation Jets (hidden when inactive -> zero draw calls outside 18s show!)
    const AIR_SHOW_DURATION = 18.0;
    const airShowAccents = [0xef4444, 0xf8fafc, 0x2563eb, 0x0ea5e9];
    const airShowJets: FighterJetRig[] = airShowAccents.map((accent) => {
      const jet = buildFighterJet(accent, false, jetLiveryTex, jetBumpTex);
      jet.group.scale.setScalar(JET_SCALE * 1.08);
      jet.gearGroup.visible = false;
      jet.chockGroup.visible = false;
      jet.afterburners.visible = true;
      jet.vaporCone.visible = false;
      jet.vaporL.visible = true;
      jet.vaporR.visible = true;
      jet.group.visible = false;
      fleetRoot.add(jet.group);
      return jet;
    });

    // Pooled Tri-Color Air Show Smoke Ribbon InstancedMesh (1 single draw call, zero GC!)
    const SHOW_SMOKE_COUNT = 128;
    const showSmokeGeo = new THREE.IcosahedronGeometry(0.56, 0);
    const showSmokeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const showSmokeMesh = new THREE.InstancedMesh(showSmokeGeo, showSmokeMat, SHOW_SMOKE_COUNT);
    showSmokeMesh.frustumCulled = false;
    showSmokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const showSmokePool: {
      active: boolean;
      age: number;
      life: number;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      baseScale: number;
      growRate: number;
    }[] = [];
    _showColor.setHex(0xffffff);
    for (let i = 0; i < SHOW_SMOKE_COUNT; i++) {
      showSmokeMesh.setMatrixAt(i, _showHiddenMat);
      showSmokeMesh.setColorAt(i, _showColor);
      showSmokePool.push({
        active: false,
        age: 0,
        life: 1,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        baseScale: 0.6,
        growRate: 2.0,
      });
    }
    showSmokeMesh.instanceMatrix.needsUpdate = true;
    if (showSmokeMesh.instanceColor) showSmokeMesh.instanceColor.needsUpdate = true;
    fleetRoot.add(showSmokeMesh);
    let showSmokeCursor = 0;
    let showSmokeActiveCount = 0;
    const spawnShowSmoke = (
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      baseScale: number,
      life: number,
      growRate: number,
      colorHex: number,
    ) => {
      const idx = showSmokeCursor;
      showSmokeCursor = (showSmokeCursor + 1) % SHOW_SMOKE_COUNT;
      const p = showSmokePool[idx];
      if (!p.active) showSmokeActiveCount++;
      p.active = true;
      p.age = 0;
      p.life = life;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.baseScale = baseScale;
      p.growRate = growRate;
      _showColor.setHex(colorHex);
      showSmokeMesh.setColorAt(idx, _showColor);
      if (showSmokeMesh.instanceColor) showSmokeMesh.instanceColor.needsUpdate = true;
    };

    // Pooled Golden Countermeasure Flares InstancedMesh (1 draw call)
    const SHOW_FLARE_COUNT = 16;
    const showFlareGeo = new THREE.SphereGeometry(0.32, 8, 6);
    const showFlareMat = new THREE.MeshBasicMaterial({
      color: 0xffd27d,
      toneMapped: false,
    });
    const showFlareMesh = new THREE.InstancedMesh(showFlareGeo, showFlareMat, SHOW_FLARE_COUNT);
    showFlareMesh.frustumCulled = false;
    showFlareMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const showFlarePool: {
      active: boolean;
      age: number;
      life: number;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
    }[] = [];
    for (let i = 0; i < SHOW_FLARE_COUNT; i++) {
      showFlareMesh.setMatrixAt(i, _showHiddenMat);
      showFlarePool.push({ active: false, age: 0, life: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0 });
    }
    showFlareMesh.instanceMatrix.needsUpdate = true;
    fleetRoot.add(showFlareMesh);
    let showFlareCursor = 0;
    let showFlareActiveCount = 0;
    const spawnShowFlare = (x: number, y: number, z: number, vx: number, vy: number, vz: number, life = 2.2) => {
      const idx = showFlareCursor;
      showFlareCursor = (showFlareCursor + 1) % SHOW_FLARE_COUNT;
      const f = showFlarePool[idx];
      if (!f.active) showFlareActiveCount++;
      f.active = true;
      f.age = 0;
      f.life = life;
      f.x = x;
      f.y = y;
      f.z = z;
      f.vx = vx;
      f.vy = vy;
      f.vz = vz;
    };

    // Pooled VLS Amber Hatch Flash Spheres (4 escorts)
    const vlsFlashIds: FleetTabId[] = ['tech-core', 'market-intel', 'skills', 'ml-projects'];
    const vlsFlashGeo = new THREE.SphereGeometry(0.95, 10, 8);
    const vlsFlashMat = new THREE.MeshBasicMaterial({
      color: 0xffa63a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const vlsFlashMesh = new THREE.InstancedMesh(vlsFlashGeo, vlsFlashMat, 4);
    vlsFlashMesh.frustumCulled = false;
    vlsFlashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const vlsFlashAges = [-1, -1, -1, -1];
    for (let i = 0; i < 4; i++) vlsFlashMesh.setMatrixAt(i, _showHiddenMat);
    vlsFlashMesh.instanceMatrix.needsUpdate = true;
    fleetRoot.add(vlsFlashMesh);

    const airShowState = {
      active: false,
      elapsed: 0,
      w1Launched: false,
      w1SteamTimer: 0,
      w1ShakeDone: false,
      w2Audio: false,
      w2SmokeTimer: 0,
      w3MissilesFired: [false, false, false, false],
      w3FlaresFired: 0,
      w3FlareTimer: 0,
      w4Audio: false,
      w4SmokeTimer: 0,
      w4ShakeDone: false,
    };

    // Fast Layer-1 Raycasting for clicking/tapping 3D jets, missiles, and helicopters
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    let bridgeLookYaw = 0;
    let bridgeLookYawTarget = 0;
    let bridgeLookPitch = 0;
    let bridgeLookPitchTarget = 0;
    let bridgeDragging = false;
    let bridgeDragX = 0;
    let bridgeDragY = 0;
    const BRIDGE_MAX_YAW = 1.42;
    const _bridgeEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    const _qBridgeLook = new THREE.Quaternion();

    const onBridgeYawSnap = (ev: Event) => {
      const yaw = (ev as CustomEvent<number>).detail;
      if (typeof yaw === 'number' && Number.isFinite(yaw)) {
        bridgeLookYawTarget = THREE.MathUtils.clamp(yaw, -BRIDGE_MAX_YAW, BRIDGE_MAX_YAW);
        bridgeLookPitchTarget = 0;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (fpvModeRef.current === 'carrierCaptain') {
        bridgeDragging = true;
        bridgeDragX = e.clientX;
        bridgeDragY = e.clientY;
        renderer.domElement.style.cursor = 'grabbing';
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (bridgeDragging) {
        bridgeDragging = false;
        renderer.domElement.style.cursor = 'grab';
      }
      if (fpvModeRef.current !== 'none') return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 7) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableProxies, false);
      if (hits.length > 0) {
        const tabId = hits[0].object.userData.tabId as FleetTabId | undefined;
        if (tabId) onTabClickRef.current(tabId);
      }
    };
    const onPointerCancel = () => {
      bridgeDragging = false;
    };
    let lastHoverTs = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (bridgeDragging && fpvModeRef.current === 'carrierCaptain') {
        const dx = e.clientX - bridgeDragX;
        const dy = e.clientY - bridgeDragY;
        bridgeDragX = e.clientX;
        bridgeDragY = e.clientY;
        const sens = isMobile ? 0.0052 : 0.0040;
        bridgeLookYawTarget = THREE.MathUtils.clamp(bridgeLookYawTarget + dx * sens, -BRIDGE_MAX_YAW, BRIDGE_MAX_YAW);
        bridgeLookPitchTarget = THREE.MathUtils.clamp(bridgeLookPitchTarget + dy * sens * 0.65, -0.22, 0.20);
        return;
      }
      if (isMobile || fpvModeRef.current !== 'none') return;
      const now = performance.now();
      if (now - lastHoverTs < 80) return;
      lastHoverTs = now;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableProxies, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown, { passive: true });
    renderer.domElement.addEventListener('pointerup', onPointerUp, { passive: true });
    renderer.domElement.addEventListener('pointercancel', onPointerCancel, { passive: true });
    renderer.domElement.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('bridge-yaw-snap', onBridgeYawSnap);

    const focusCamera = (px: number, py: number, pz: number, tx: number, ty: number, tz: number) => {
      _camGoalPos.set(px, py, pz);
      _camGoalTarget.set(tx, ty, tz);
      camTransitionActive = true;
    };

    let savedOrbitValid = false;
    const applyOrbitFov = (a: number) => {
      camera.near = 0.5;
      camera.fov = a < 0.75 ? 58 : a < 1.0 ? 50 : 40;
      camera.updateProjectionMatrix();
    };
    const applyFpvFov = (mode: FpvMode, a: number) => {
      camera.near = mode === 'none' ? 0.5 : 0.12;
      if (mode === 'jetPilot') camera.fov = a < 0.75 ? 68 : 58;
      else if (mode === 'heloPilot') camera.fov = a < 0.75 ? 64 : 56;
      else if (mode === 'carrierCaptain') camera.fov = a < 0.75 ? 68 : 50;
      else applyOrbitFov(a);
      const cabinScaleX =
        mode === 'carrierCaptain'
          ? 1.0
          : mode === 'heloPilot'
            ? a < 0.65 ? 0.56 : a < 0.85 ? 0.74 : a < 1.1 ? 0.88 : 1.0
            : a < 0.65 ? 0.54 : a < 0.85 ? 0.72 : a < 1.1 ? 0.86 : 1.0;
      cockpitCabins.root.scale.set(cabinScaleX, 1.0, 1.0);
      camera.updateProjectionMatrix();
    };
    let jetLaunchActive = false;
    let jetLaunchElapsed = 0;
    let jetLaunchAudioPlayed = false;
    let jetLaunchSteamTimer = 0;
    let jetLaunchBlendCaptured = false;
    let heloTakeoffActive = false;
    let heloTakeoffElapsed = 0;
    let heloAudioPlayed = false;
    let heloWashTimer = 0;
    let heloBlendCaptured = false;
    let heloLiveX = 0;
    let heloLiveZ = 0;
    let heloLiveHdgRad = 0;
    let bridgeEntryTimer = 0;

    const setCat1LaneJetsVisible = (visible: boolean) => {
      for (let i = 0; i < tabRuntimes.length; i++) {
        const rt = tabRuntimes[i];
        if ((rt.spec.id === 'summary' || rt.spec.id === 'data-analyst') && rt.jetRig && !rt.launching) {
          rt.jetRig.group.visible = visible;
        }
      }
    };

    const exitFpvIfActive = () => {
      if (fpvModeRef.current === 'none') return;
      fpvModeRef.current = 'none';
      stopFpvAudio();
      jetLaunchActive = false;
      jetLaunchElapsed = 0;
      jetLaunchBlendCaptured = false;
      heloTakeoffActive = false;
      heloTakeoffElapsed = 0;
      heloBlendCaptured = false;
      clearHeloWash();
      bridgeEntryTimer = 0;
      bridgeLookYaw = 0;
      bridgeLookYawTarget = 0;
      bridgeLookPitch = 0;
      bridgeLookPitchTarget = 0;
      bridgeDragging = false;
      cockpitCabins.setActiveMode('none');
      capJet.group.visible = true;
      patrolHelo.group.visible = true;
      setCat1LaneJetsVisible(true);
      const tel = fpvTelemetryRef.current?.current;
      if (tel) tel.hud.mode = 'none';
      controls.enabled = true;
      camera.up.set(0, 1, 0);
      const a = (container.clientWidth || window.innerWidth) / Math.max(container.clientHeight || window.innerHeight, 1);
      applyOrbitFov(a);
      if (savedOrbitValid) {
        camera.position.copy(_lastOrbitPos);
        controls.target.copy(_lastOrbitTarget);
        controls.update();
      }
    };

    triggerCameraRef.current = (preset: CameraPresetId) => {
      const a = (container.clientWidth || window.innerWidth) / Math.max(container.clientHeight || window.innerHeight, 1);
      if (preset === 'jetPilot' || preset === 'heloPilot' || preset === 'carrierCaptain') {
        if (fpvModeRef.current === 'none') {
          _lastOrbitPos.copy(camera.position);
          _lastOrbitTarget.copy(controls.target);
          savedOrbitValid = true;
        }
        camTransitionActive = false;
        fpvModeRef.current = preset;
        cockpitCabins.setActiveMode(preset);
        capJet.group.visible = preset !== 'jetPilot';
        patrolHelo.group.visible = preset !== 'heloPilot';
        setCat1LaneJetsVisible(preset !== 'jetPilot');
        if (preset === 'jetPilot') {
          jetLaunchActive = true;
          jetLaunchElapsed = 0;
          jetLaunchAudioPlayed = false;
          jetLaunchSteamTimer = 0;
          jetLaunchBlendCaptured = false;
          heloTakeoffActive = false;
          heloBlendCaptured = false;
          clearHeloWash();
          bridgeEntryTimer = 0;
        } else if (preset === 'heloPilot') {
          jetLaunchActive = false;
          jetLaunchBlendCaptured = false;
          heloTakeoffActive = true;
          heloTakeoffElapsed = 0;
          heloAudioPlayed = false;
          heloWashTimer = 0;
          heloBlendCaptured = false;
          clearHeloWash();
          bridgeEntryTimer = 0;
        } else {
          jetLaunchActive = false;
          jetLaunchBlendCaptured = false;
          heloTakeoffActive = false;
          heloBlendCaptured = false;
          clearHeloWash();
          bridgeEntryTimer = 1.65;
          bridgeLookYaw = 0;
          bridgeLookYawTarget = 0;
          bridgeLookPitch = 0;
          bridgeLookPitchTarget = 0;
          bridgeDragging = false;
        }
        const tel = fpvTelemetryRef.current?.current;
        if (tel) tel.hud.mode = preset;
        controls.enabled = false;
        applyFpvFov(preset, a);
        syncFpvAudioState(preset, audioRef.current);
        return;
      }
      exitFpvIfActive();
      const p = computeResponsivePreset(preset, a);
      focusCamera(...p.pos, ...p.target);
    };

    const applyTimeOfDay = (mode: TimeOfDay) => {
      if (mode === 'dusk') {
        sunBaseOffset.set(66, 22, 34);
        sun.color.setHex(0xffc996);
        sun.intensity = 1.65;
        hemi.color.setHex(0xfde68a);
        hemi.groundColor.setHex(0x1e293b);
        hemi.intensity = 0.68;
        rim.color.setHex(0x93c5fd);
        rim.intensity = 0.52;
        scene.background = new THREE.Color(0xd19f89);
        (scene.fog as THREE.FogExp2).color.setHex(0xd19f89);
        (scene.fog as THREE.FogExp2).density = 0.0026;
        skyMat.uniforms.topColor.value.setHex(0x1f3564);
        skyMat.uniforms.midColor.value.setHex(0x8e6b8a);
        skyMat.uniforms.horizonColor.value.setHex(0xe6a882);
        skyMat.uniforms.uSunDir.value.set(66, 22, 34).normalize();
        skyMat.uniforms.uSunColor.value.setHex(0xffc68a);
        skyMat.uniforms.uSunStrength.value = 0.72;
        skyEnvMat.uniforms.uTop.value.setHex(0x1f3564);
        skyEnvMat.uniforms.uMid.value.setHex(0x8e6b8a);
        skyEnvMat.uniforms.uHorizon.value.setHex(0xe6a882);
        skyEnvMat.uniforms.uSunDir.value.set(66, 22, 34).normalize();
        oceanUniforms.uSunDir.value.set(66, 22, 34).normalize();
        oceanUniforms.uSunColor.value.setHex(0xffc996);
        oceanUniforms.uSunIntensity.value = 0.85;
        raymarchedClouds.setAtmosphere('morning');
        crepuscularRays.group.visible = getQualityTier() !== 'low';
        carrier.deckFloodLights.forEach((l) => (l.intensity = 2.6));
        deckEdgeLights.visible = true;
        renderer.toneMappingExposure = 0.90;
      } else if (mode === 'night') {
        sunBaseOffset.set(-42, 54, 28);
        sun.color.setHex(0x9ec5fe);
        sun.intensity = 0.72;
        hemi.color.setHex(0x334155);
        hemi.groundColor.setHex(0x020617);
        hemi.intensity = 0.42;
        rim.color.setHex(0x38bdf8);
        rim.intensity = 0.36;
        scene.background = new THREE.Color(0x0a1628);
        (scene.fog as THREE.FogExp2).color.setHex(0x0a1628);
        (scene.fog as THREE.FogExp2).density = 0.0030;
        skyMat.uniforms.topColor.value.setHex(0x040914);
        skyMat.uniforms.midColor.value.setHex(0x0d213d);
        skyMat.uniforms.horizonColor.value.setHex(0x183153);
        skyMat.uniforms.uSunDir.value.set(-42, 54, 28).normalize();
        skyMat.uniforms.uSunColor.value.setHex(0xbfdbfe);
        skyMat.uniforms.uSunStrength.value = 0.32;
        skyEnvMat.uniforms.uTop.value.setHex(0x040914);
        skyEnvMat.uniforms.uMid.value.setHex(0x0d213d);
        skyEnvMat.uniforms.uHorizon.value.setHex(0x183153);
        skyEnvMat.uniforms.uSunDir.value.set(-42, 54, 28).normalize();
        oceanUniforms.uSunDir.value.set(-42, 54, 28).normalize();
        oceanUniforms.uSunColor.value.setHex(0x93c5fd);
        oceanUniforms.uSunIntensity.value = 0.45;
        raymarchedClouds.setAtmosphere('night');
        crepuscularRays.group.visible = false;
        carrier.deckFloodLights.forEach((l) => (l.intensity = 6.2));
        deckEdgeLights.visible = true;
        renderer.toneMappingExposure = 0.88;
      } else {
        sunBaseOffset.set(48, 68, 28);
        sun.color.setHex(0xfff3db);
        sun.intensity = 1.92;
        hemi.color.setHex(0xa8cce8);
        hemi.groundColor.setHex(0x1e262e);
        hemi.intensity = 0.88;
        rim.color.setHex(0xb8dcf5);
        rim.intensity = 0.42;
        scene.background = new THREE.Color(horizonHex);
        (scene.fog as THREE.FogExp2).color.setHex(horizonHex);
        (scene.fog as THREE.FogExp2).density = 0.0022;
        skyMat.uniforms.topColor.value.setHex(0x1a4876);
        skyMat.uniforms.midColor.value.setHex(0x5b84a2);
        skyMat.uniforms.horizonColor.value.setHex(horizonHex);
        skyMat.uniforms.uSunDir.value.set(48, 68, 28).normalize();
        skyMat.uniforms.uSunColor.value.setHex(0xfff3db);
        skyMat.uniforms.uSunStrength.value = 0.44;
        skyEnvMat.uniforms.uTop.value.setHex(0x1a4876);
        skyEnvMat.uniforms.uMid.value.setHex(0x5b84a2);
        skyEnvMat.uniforms.uHorizon.value.setHex(horizonHex);
        skyEnvMat.uniforms.uSunDir.value.set(48, 68, 28).normalize();
        oceanUniforms.uSunDir.value.set(48, 68, 28).normalize();
        oceanUniforms.uSunColor.value.setHex(0xfff2d8);
        oceanUniforms.uSunIntensity.value = 0.66;
        raymarchedClouds.setAtmosphere('afternoon');
        crepuscularRays.group.visible = getQualityTier() !== 'low';
        carrier.deckFloodLights.forEach((l) => (l.intensity = 0));
        deckEdgeLights.visible = false;
        renderer.toneMappingExposure = 0.91;
      }
      // Re-bake IBL ONCE per mode switch (never per frame)
      const nextEnv = pmrem.fromScene(skyEnvScene, 0.025);
      scene.environment = nextEnv.texture;
      envRT.dispose();
      envRT = nextEnv;
      renderer.shadowMap.needsUpdate = true;
    };

    applyTimeOfDayRef.current = applyTimeOfDay;
    applyTimeOfDay(timeOfDayRef.current);

    const launchTimers: number[] = [];

    const emitState = (rt: ActiveTabRuntime, phase: FleetLaunchState['phase']) => {
      rt.phase = phase;
      if (!rt.isAirShowOnly) {
        onLaunchStateRef.current({
          tabId: rt.spec.id,
          callsign: rt.spec.callsign,
          code: rt.spec.code,
          vessel: rt.spec.vessel,
          action: rt.spec.action,
          phase,
          accentHex: rt.spec.accentHex,
        });
      }
    };

    const focusCameraOnTab = (tabId: FleetTabId) => {
      const target = tabRuntimes.find((r) => r.spec.id === tabId);
      if (!target) return;
      exitFpvIfActive();
      const a = (container.clientWidth || window.innerWidth) / Math.max(container.clientHeight || window.innerHeight, 1);
      const pull = a < 0.75 ? 1.48 : 1.0;

      const vesselCoords: Record<FleetTabSpec['vessel'], [number, number, number]> = {
        carrier: [0, 0, 0],
        destroyer: DESTROYER_POS,
        supply: SUPPLY_SHIP_POS,
        cruiser: CRUISER_POS,
        submarine: SUBMARINE_POS,
        frigate1: FRIGATE1_POS,
        frigate2: FRIGATE2_POS,
      };
      const [vx, , vz] = vesselCoords[target.spec.vessel];

      if (target.spec.action === 'jet' && target.spec.catStart) {
        const [sx, sz] = target.spec.catStart;
        focusCamera(
          sx + 15.5 * pull,
          DECK_TOP_Y + 6.8 * pull,
          sz + 13.5 * pull,
          sx - 1.2,
          DECK_TOP_Y + 1.4,
          sz - 6.0,
        );
      } else if (target.spec.action === 'missile') {
        const lz = vz + target.spec.localPos[2];
        focusCamera(
          vx + (vx < 0 ? -18.5 : 18.5) * pull,
          9.5 * pull,
          lz + 14.5 * pull,
          vx,
          5.8,
          lz,
        );
      } else {
        const lz = vz + target.spec.localPos[2];
        focusCamera(
          vx - 19.5 * pull,
          10.2 * pull,
          lz + 14.5 * pull,
          vx,
          5.2,
          lz,
        );
      }
    };

    const startSingleLaunch = (tabId: FleetTabId, airShowOnly = false, focusOnly = false) => {
      const target = tabRuntimes.find((r) => r.spec.id === tabId);
      if (!target) return;

      // Always interrupt and override camera target immediately — never blocked by catapult locks
      if (!airShowOnly) {
        focusCameraOnTab(tabId);
      }
      if (focusOnly) return;

      // Exclusive catapult lane lock: never double-book an occupied catapult track!
      if (target.spec.action === 'jet' && target.spec.catapultIndex !== undefined) {
        const laneBusy = tabRuntimes.some(
          (r) =>
            r !== target &&
            r.launching &&
            r.spec.action === 'jet' &&
            r.spec.catapultIndex === target.spec.catapultIndex &&
            (r.phase === 'preparing' || r.phase === 'launch'),
        );
        if (laneBusy) return;
      }

      target.launching = true;
      target.launchElapsed = 0;
      target.openedDrawer = true;
      target.isAirShowOnly = airShowOnly;
      emitState(target, 'preparing');

      if (target.spec.action === 'jet') playJetLaunchAudio(audioRef.current);
      else if (target.spec.action === 'missile') playMissileLaunchAudio(audioRef.current);
      else playHelicopterAudio(audioRef.current);
    };

    triggerLaunchRef.current = (tabId: FleetTabId, airShowOnly = false, focusOnly = false) => {
      startSingleLaunch(tabId, airShowOnly, focusOnly);
    };

    const finishAirShow = () => {
      if (!airShowState.active && !airShowActiveRef.current) return;
      airShowState.active = false;
      airShowActiveRef.current = false;
      airShowShakeAmp = 0;
      for (const jet of airShowJets) {
        jet.group.visible = false;
        jet.vaporCone.visible = false;
      }
      for (let i = 0; i < 4; i++) {
        vlsFlashAges[i] = -1;
        vlsFlashMesh.setMatrixAt(i, _showHiddenMat);
      }
      vlsFlashMesh.instanceMatrix.needsUpdate = true;
      onAirShowChangeRef.current?.(false);
    };

    triggerAirShowRef.current = () => {
      launchTimers.forEach((id) => window.clearTimeout(id));
      launchTimers.length = 0;
      const a = (container.clientWidth || window.innerWidth) / Math.max(container.clientHeight || window.innerHeight, 1);
      const p = computeResponsivePreset('overview', a);
      focusCamera(...p.pos, ...p.target);

      // Reset choreographed 18-second 4-wave sequence cleanly
      airShowState.active = true;
      airShowState.elapsed = 0;
      airShowState.w1Launched = false;
      airShowState.w1SteamTimer = 0;
      airShowState.w1ShakeDone = false;
      airShowState.w2Audio = false;
      airShowState.w2SmokeTimer = 0;
      airShowState.w3MissilesFired[0] = false;
      airShowState.w3MissilesFired[1] = false;
      airShowState.w3MissilesFired[2] = false;
      airShowState.w3MissilesFired[3] = false;
      airShowState.w3FlaresFired = 0;
      airShowState.w3FlareTimer = 0;
      airShowState.w4Audio = false;
      airShowState.w4SmokeTimer = 0;
      airShowState.w4ShakeDone = false;
      for (const jet of airShowJets) {
        jet.group.visible = false;
        jet.vaporCone.visible = false;
      }
      airShowActiveRef.current = true;
      onAirShowChangeRef.current?.(true);
    };

    stopAirShowRef.current = () => {
      launchTimers.forEach((id) => window.clearTimeout(id));
      launchTimers.length = 0;
      finishAirShow();
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const a = w / Math.max(h, 1);
      camera.aspect = a;
      applyFpvFov(fpvModeRef.current, a);
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
        const hw = Math.max(1, Math.floor(w / 2));
        const hh = Math.max(1, Math.floor(h / 2));
        gtaoPass?.setSize(hw, hh);
        bloomPass?.setSize(hw, hh);
      }
      renderer.shadowMap.needsUpdate = true;
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let elapsed = 0;
    let frameId = 0;
    let disposed = false;
    let puffTimer = 0;
    let frameCount = 0;
    let slowTime = 0;
    const labelCache = new Map<string, { x: number; y: number; op: string; z: string; pe: string }>();

    // Subtle progressive emergence layered on top of wave buoyancy (zero shader recompile/depth-sort flicker)
    const fleetEntryVessels: { obj: THREE.Object3D; delay: number }[] = [
      { obj: carrier.group, delay: 0 },
      { obj: destroyer.group, delay: 0.04 },
      { obj: cruiser.group, delay: 0.08 },
      { obj: supplyShip.group, delay: 0.12 },
      { obj: frigate1, delay: 0.15 },
      { obj: frigate2, delay: 0.18 },
      { obj: submarine.group, delay: 0.21 },
    ];
    let entryElapsed = 0;
    let entryDone = false;

    // Shared true world-space fleet travel & seamless floating-origin wrap state
    let fleetZ = 0;
    let worldOffsetZ = 0;
    let wakeSampleTimer = 0;
    let islandSide = 1;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let tabHidden = typeof document !== 'undefined' && document.hidden;
    const onVisibilityChange = () => {
      tabHidden = document.hidden;
      if (!tabHidden && !disposed) {
        clock.getDelta(); // Flush huge delta accumulated while backgrounded
        syncFpvAudioState(fpvModeRef.current, audioRef.current);
        if (!isSoftwareGl && frameId === 0) {
          frameId = requestAnimationFrame(animate);
        }
      } else if (tabHidden) {
        stopFpvAudio();
        if (frameId !== 0) {
          cancelAnimationFrame(frameId);
          window.clearTimeout(frameId);
          frameId = 0;
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const animate = () => {
      if (disposed || tabHidden) {
        frameId = 0;
        return;
      }
      const rawDt = clock.getDelta();
      const camDt = Math.min(Math.max(rawDt, 0), 0.033);
      const anyActiveLaunch = tabRuntimes.some((r) => r.launching) || airShowState.active;
      const dt = motionPausedRef.current && !anyActiveLaunch ? 0 : camDt;
      elapsed += dt;
      puffTimer += dt;
      const canEmitPuff = dt > 0 && puffTimer > 0.07;
      if (canEmitPuff) puffTimer = 0;
      frameCount++;

      // Adaptive FPS Governor: step High -> Med -> Low if average FPS stays below ~45 for ~2 seconds
      if (!isSoftwareGl && frameCount > 30 && autoQualityCap !== 'low') {
        if (rawDt > 0.022) {
          slowTime += Math.min(rawDt, 0.1);
          if (slowTime >= 2.0) {
            slowTime = 0;
            if (autoQualityCap === 'high') {
              autoQualityCap = 'med';
              useComposer = false;
              renderer.setPixelRatio(Math.min(1.25, basePixelRatio));
            } else {
              autoQualityCap = 'low';
              useComposer = false;
              renderer.setPixelRatio(Math.min(1.0, basePixelRatio));
            }
            renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
          }
        } else {
          slowTime = Math.max(0, slowTime - rawDt * 0.5);
        }
      }

      // Throttled Shadow Map refresh (every 4th animated frame -> 75% less GPU shadow cost; also refreshed on timeOfDay change)
      if (!isSoftwareGl && (frameCount === 1 || (dt > 0 && frameCount % 4 === 0))) {
        renderer.shadowMap.needsUpdate = true;
      }

      // True physical forward travel of the entire Carrier Strike Group along -Z (~22 knots visual scale)
      if (dt > 0) {
        const stepZ = -FLEET_SEA_SPEED * dt;
        fleetZ += stepZ;
        // Moving-frame camera tracking: OrbitControls & active camera travel seamlessly with the flagship
        if (fpvModeRef.current === 'none') {
          camera.position.z += stepZ;
        }
        controls.target.z += stepZ;
        _lastOrbitPos.z += stepZ;
        _lastOrbitTarget.z += stepZ;

        // Floating-origin wrap at 2000 units so the fleet sails endlessly with zero precision jitter
        if (fleetZ < -ORIGIN_WRAP_DISTANCE) {
          const wrap = ORIGIN_WRAP_DISTANCE;
          fleetZ += wrap;
          worldOffsetZ -= wrap;
          camera.position.z += wrap;
          controls.target.z += wrap;
          _lastOrbitPos.z += wrap;
          _lastOrbitTarget.z += wrap;
          coastalIsland.position.z += wrap;
          particles.shiftZ(wrap);
          for (const p of puffPool) p.sprite.position.z += wrap;
          for (const p of heloWashPool) p.sprite.position.z += wrap;
          capTrailL.shiftZ(wrap);
          capTrailR.shiftZ(wrap);
          wingTrailL.shiftZ(wrap);
          wingTrailR.shiftZ(wrap);
          Object.values(wakeRibbons).forEach((wr) => wr.shiftZ(wrap));
        }

        // Recycle distant coastal headland ahead once the fleet sails well past it
        if (coastalIsland.position.z > fleetZ + 260) {
          islandSide = -islandSide;
          coastalIsland.position.set(islandSide * (112 + Math.random() * 24), -0.4, fleetZ - 265);
        }
      }

      fleetRoot.position.z = fleetZ;
      oceanMesh.position.z = fleetZ;
      oceanClipmaps.group.position.z = fleetZ;
      skyMesh.position.set(camera.position.x, 0, fleetZ);
      raymarchedClouds.mesh.position.z = fleetZ;
      crepuscularRays.group.position.z = fleetZ;
      sun.position.set(sunBaseOffset.x, sunBaseOffset.y, fleetZ + sunBaseOffset.z);
      sun.target.position.set(0, 0, fleetZ);
      sun.target.updateMatrixWorld();
      rim.position.set(rimBaseOffset.x, rimBaseOffset.y, fleetZ + rimBaseOffset.z);

      oceanUniforms.uTime.value = elapsed;
      oceanUniforms.uWorldOffsetZ.value = worldOffsetZ;
      oceanUniforms.uIslandPos.value.copy(coastalIsland.position);
      sharedWakeTime.value = elapsed;

      // Subtle underway forward surge + rudder trim + true world-space 4-Point Hydrostatic Hull Buoyancy!
      const carrierZ = Math.sin(elapsed * 0.28) * 0.65;
      const carrierYaw = Math.sin(elapsed * 0.14) * 0.009;
      carrier.group.position.z = carrierZ;
      carrier.group.rotation.y = carrierYaw;
      applyHullBuoyancy(carrier.group, 0, fleetZ + carrierZ, 26, 7.5, 0, elapsed, dt, 0.85, 3.6, carrierYaw, 0, worldOffsetZ);
      carrier.radars[0].rotation.y = elapsed * 1.45;
      carrier.radars[1].rotation.y = -elapsed * 2.1;
      carrier.beacon.scale.setScalar(0.85 + Math.sin(elapsed * 5.0) * 0.3);

      // 2-Bone Analytic Law-of-Cosines Inverse Kinematics tracking munitions hoist target!
      solveTwoBoneIK(
        carrier.ikCrane,
        -1.6 + Math.sin(elapsed * 0.46) * 1.15,
        1.55 + Math.sin(elapsed * 0.92) * 0.75,
        -2.2 + Math.cos(elapsed * 0.46) * 1.35,
      );

      // Subtle Phalanx CIWS Radar Defense Turret Sweeps
      if (carrier.ciwsTurrets[0]) carrier.ciwsTurrets[0].rotation.y = Math.sin(elapsed * 0.62) * 0.95;
      if (carrier.ciwsTurrets[1]) carrier.ciwsTurrets[1].rotation.y = Math.PI + Math.cos(elapsed * 0.54) * 0.9;

      // Verlet Cloth Physics: Naval Ensign Flag ripples naturally under gusting crosswind
      flagCloth.step(dt, elapsed, 4.8, 0.25, 2.4, 2.8);

      // Raymarched Volumetric Clouds, Crepuscular God-Rays, Ocean Clipmaps + GPU-Instanced Seabirds
      const desiredQuality = getQualityTier();
      if (desiredQuality !== lastRayQuality) {
        lastRayQuality = desiredQuality;
        crepuscularRays.setQuality(desiredQuality);
        oceanClipmaps.setQuality(desiredQuality);
      }
      crepuscularRays.update(elapsed);
      raymarchedClouds.update(elapsed);
      seabirds.update(elapsed);

      // Classic Sailing Cutter gliding well outside the main fleet formation with hull standoff + Buoyancy
      const scAng = elapsed * 0.085;
      colliders.cutter.x = -68 + Math.cos(scAng) * 12;
      colliders.cutter.z = 66 + Math.sin(scAng) * 8;
      const scSafe = enforceHullStandoff(colliders.cutter, majorVessels, 2.0);
      sailingCutter.group.position.x = scSafe.x;
      sailingCutter.group.position.z = scSafe.z;
      sailingCutter.group.rotation.y = Math.atan2(
        Math.cos(scAng + 0.04) * 12 - Math.cos(scAng) * 12,
        Math.sin(scAng + 0.04) * 8 - Math.sin(scAng) * 8,
      ) + Math.PI;
      colliders.cutter.yaw = sailingCutter.group.rotation.y;
      applyHullBuoyancy(sailingCutter.group, scSafe.x, fleetZ + scSafe.z, 4.8, 1.5, 0.05, elapsed, dt, 1.15, 4.8, sailingCutter.group.rotation.y, 0.16, worldOffsetZ);
      sailingCutter.mainSail.step(dt, elapsed, 1.6, 0.2, 6.2, 1.8);
      sailingCutter.jibSail.step(dt, elapsed, 1.4, 0.25, 5.6, 1.6);

      // E-2D Hawkeye AWACS (parked deck) & CMV-22B Osprey tiltrotor spinning props/rotors
      hawkeye.rotodome.rotation.y = elapsed * 1.45;
      hawkeye.propL.rotation.z = elapsed * 16;
      hawkeye.propR.rotation.z = elapsed * 16;
      osprey.propL.rotation.y = elapsed * 12;
      osprey.propR.rotation.y = -elapsed * 12;

      // Tow Tractor #1 holds clear outside blast corridor while any bow/waist catapult is firing
      const anyCatBusy = tabRuntimes.some(
        (r) => r.spec.action === 'jet' && r.launching && (r.phase === 'preparing' || r.phase === 'launch'),
      );
      for (const t of carrier.towTractors) {
        if (t.track === 'starboard') {
          if (anyCatBusy) {
            t.mesh.position.z = THREE.MathUtils.damp(t.mesh.position.z, 5.4, 3.0, dt);
            t.mesh.position.x = 0.6;
          } else {
            const p = (Math.sin(elapsed * 0.24 + t.phase) + 1) * 0.5;
            t.mesh.position.set(0.6, DECK_TOP_Y, THREE.MathUtils.lerp(-9.5, 5.8, p));
            t.mesh.rotation.y = Math.cos(elapsed * 0.24 + t.phase) >= 0 ? Math.PI : 0;
          }
        } else {
          const p = (Math.sin(elapsed * 0.2 + t.phase) + 1) * 0.5;
          t.mesh.position.set(THREE.MathUtils.lerp(-2.6, 2.6, p), DECK_TOP_Y, 27.0);
          t.mesh.rotation.y = Math.cos(elapsed * 0.2 + t.phase) >= 0 ? Math.PI / 2 : -Math.PI / 2;
        }
      }

      // Actively Walking Deck Safety & Ordnance Inspectors
      for (const wc of carrier.walkingCrew) {
        const p = (Math.sin(elapsed * 0.36 + wc.phase) + 1) * 0.5;
        const dir = Math.cos(elapsed * 0.36 + wc.phase) >= 0 ? 1 : -1;
        const z = THREE.MathUtils.lerp(wc.min, wc.max, p);
        wc.group.position.set(wc.fixed, DECK_TOP_Y, z);
        wc.group.rotation.y = dir > 0 ? 0 : Math.PI;
        wc.leftArm.rotation.x = Math.sin(elapsed * 5.2 + wc.phase) * 0.48;
        wc.rightArm.rotation.x = -Math.sin(elapsed * 5.2 + wc.phase) * 0.48;
      }

      // Ambient gentle steam wisps leaking from bow catapult slots (CAT 1 & CAT 2) + light deck-edge bow spray
      if (canEmitPuff && Math.random() < 0.24) {
        const slotX = Math.random() > 0.5 ? -3.2 : 2.2;
        const slotZ = -24.5 - Math.random() * 5.5;
        _smokePos.set(slotX, DECK_TOP_Y + 0.16, slotZ);
        carrier.group.localToWorld(_smokePos);
        spawnWorldPuff(_smokePos.x, _smokePos.y, _smokePos.z, 0.3, 0.65, 0.9, 1.05, 1.2, 1.6, 0.24, 0xf1f5f9);
      } else if (canEmitPuff && Math.random() < 0.18) {
        const side = Math.random() > 0.5 ? 1 : -1;
        _smokePos.set(side * 6.8, 0.85, -24.0 - Math.random() * 4.5);
        carrier.group.localToWorld(_smokePos);
        spawnWorldPuff(_smokePos.x, _smokePos.y, _smokePos.z, side * 1.15, 0.85, 2.2, 1.25, 0.95, 1.9, 0.22, 0xe8f4fb);
      }

      // Periodic ambient waist catapult (CAT 4) steam shot when no user tab launch is active (zero pin disruption!)
      const catCycle = elapsed % 14.0;
      const ambientCat4Active = !anyActiveLaunch && catCycle > 3.2 && catCycle < 7.2;
      if (ambientCat4Active && canEmitPuff && catCycle > 4.4 && catCycle < 6.4) {
        const shotP = (catCycle - 4.4) / 2.0;
        const sx = THREE.MathUtils.lerp(-6.6, -10.0, shotP);
        const sz = THREE.MathUtils.lerp(6.4, -12.5, shotP);
        _smokePos.set(sx, DECK_TOP_Y + 0.22, sz);
        carrier.group.localToWorld(_smokePos);
        spawnWorldPuff(_smokePos.x, _smokePos.y, _smokePos.z, 0.35, 1.3, 1.8, 2.2, 0.95, 2.8, 0.48, 0xf1f5f9);
      }

      // Yellow-shirt directors: figure-eight signal wand cues + step clear during active catapult fire!
      for (const d of carrier.crewDirectors) {
        const myCatActive =
          d.catapultIndex !== undefined &&
          tabRuntimes.some(
            (r) =>
              r.spec.action === 'jet' &&
              r.spec.catapultIndex === d.catapultIndex &&
              r.launching &&
              (r.phase === 'preparing' || r.phase === 'launch'),
          );
        const freq = myCatActive ? 7.8 : 2.5;
        const t = elapsed * freq + d.phase;
        d.leftArm.rotation.z = -1.95 + Math.sin(t) * 0.48;
        d.leftArm.rotation.x = Math.sin(t * 2.0) * 0.34;
        d.rightArm.rotation.z = 1.95 - Math.sin(t) * 0.48;
        d.rightArm.rotation.x = Math.sin(t * 2.0 + Math.PI) * 0.34;
        // Step back slightly off catapult corridor when jet fires
        const clearOffset = myCatActive ? 0.55 : 0.0;
        d.group.position.x = THREE.MathUtils.damp(d.group.position.x, d.baseX + clearOffset, 6.0, dt);
        d.group.position.z = d.baseZ;
      }

      // Green & Blue crouched deck crews performing subtle gear/chock checks
      for (const cc of carrier.crouchCrew) {
        cc.torso.rotation.x = -0.34 + Math.sin(elapsed * 2.1 + cc.phase) * 0.08;
        cc.torso.rotation.y = Math.sin(elapsed * 1.15 + cc.phase) * 0.14;
      }

      // White foul-line safety officers + Destroyer & Supply bridge-wing lookouts scanning side-to-side
      for (const lk of carrier.lookouts) {
        lk.head.rotation.y = Math.sin(elapsed * 0.72 + lk.phase) * 0.55;
      }
      for (const lk of destroyer.lookouts) {
        lk.head.rotation.y = Math.sin(elapsed * 0.65 + lk.phase) * 0.62;
      }
      for (const lk of supplyShip.lookouts) {
        lk.head.rotation.y = Math.sin(elapsed * 0.58 + lk.phase) * 0.58;
      }

      // Escort fleet strictly aligned to shared forward heading (-Z) with subtle independent rudder yaw & world-space buoyancy!
      const ddX = DESTROYER_POS[0];
      const ddZ = DESTROYER_POS[2] + Math.sin(elapsed * 0.34 + 1.1) * 0.85;
      const ddYaw = Math.sin(elapsed * 0.21 + 0.7) * 0.015;
      destroyer.group.position.x = ddX;
      destroyer.group.position.z = ddZ;
      destroyer.group.rotation.y = ddYaw;
      applyHullBuoyancy(destroyer.group, ddX, fleetZ + ddZ, 12.2, 2.8, 0, elapsed, dt, 1.08, 4.4, ddYaw, 0, worldOffsetZ);
      destroyer.radar.rotation.y = elapsed * 2.4;
      destroyer.gunTurret.rotation.y = Math.sin(elapsed * 0.32) * 0.48;
      if (destroyer.ciwsTurrets[0]) destroyer.ciwsTurrets[0].rotation.y = Math.sin(elapsed * 0.75) * 0.85;
      if (destroyer.ciwsTurrets[1]) destroyer.ciwsTurrets[1].rotation.y = Math.PI + Math.cos(elapsed * 0.68) * 0.85;

      const supX = SUPPLY_SHIP_POS[0];
      const supZ = SUPPLY_SHIP_POS[2] + Math.sin(elapsed * 0.26 + 0.3) * 0.6;
      const supYaw = Math.sin(elapsed * 0.16 + 1.8) * 0.011;
      supplyShip.group.position.x = supX;
      supplyShip.group.position.z = supZ;
      supplyShip.group.rotation.y = supYaw;
      applyHullBuoyancy(supplyShip.group, supX, fleetZ + supZ, 13.5, 4.2, 0, elapsed, dt, 0.94, 3.8, supYaw, 0, worldOffsetZ);
      supplyShip.radar.rotation.y = elapsed * 1.6;
      supplyShip.crane.rotation.y = 0.7 + Math.sin(elapsed * 0.38) * 0.55;

      // Visible Attack Submarine riding true world-space swells with hull-synced VLS missile
      const subX = SUBMARINE_POS[0];
      const subZ = SUBMARINE_POS[2] + Math.sin(elapsed * 0.31 + 2.2) * 0.7;
      const subYaw = Math.sin(elapsed * 0.18 + 2.5) * 0.012;
      submarine.group.position.x = subX;
      submarine.group.position.z = subZ;
      submarine.group.rotation.y = subYaw;
      applyHullBuoyancy(submarine.group, subX, fleetZ + subZ, 9.2, 1.8, 0, elapsed, dt, 0.88, 4.0, subYaw, 0, worldOffsetZ);
      submarine.hull.position.y = 0.20 + Math.sin(elapsed * 0.34) * 0.08;
      submarine.mastRadar.rotation.y = elapsed * 3.1;
      submarine.pumpJetRotor.rotation.z = elapsed * 9.5;
      submarine.surfaceFoam.scale.set(
        1 + Math.sin(elapsed * 2.1) * 0.06,
        1 + Math.cos(elapsed * 1.8) * 0.04,
        1,
      );

      // Cruiser aligned to shared forward heading with subtle rudder yaw, buoyancy, radar sweep & dual gun turrets
      const crX = CRUISER_POS[0];
      const crZ = CRUISER_POS[2] + Math.sin(elapsed * 0.29 + 0.8) * 0.85;
      const crYaw = Math.sin(elapsed * 0.19 + 0.2) * 0.014;
      cruiser.group.position.x = crX;
      cruiser.group.position.z = crZ;
      cruiser.group.rotation.y = crYaw;
      applyHullBuoyancy(cruiser.group, crX, fleetZ + crZ, 13.5, 3.0, 0, elapsed, dt, 1.05, 4.2, crYaw, 0, worldOffsetZ);
      cruiser.radar.rotation.y = elapsed * 2.1;
      cruiser.gunFwd.rotation.y = Math.sin(elapsed * 0.28) * 0.42;
      cruiser.gunAft.rotation.y = Math.PI + Math.cos(elapsed * 0.26) * 0.42;

      // Live Carrier Catapult Chase Strobe Lights pulsing forward down Cat 1 & Cat 2
      for (let i = 0; i < catLights.length; i++) {
        const step = i % 5;
        const pulse = Math.sin(elapsed * 9.0 - step * 1.15) * 0.5 + 0.5;
        (catLights[i].material as THREE.MeshBasicMaterial).opacity = 0.2 + pulse * 0.8;
      }

      // Live Animated RAS Highline Cargo Transfer Trolley gliding between Supply Ship & Carrier
      const rtP = (Math.sin(elapsed * 0.32) + 1) * 0.5;
      rasCurves[0].getPoint(rtP, _smokePos);
      rasTrolley.position.copy(_smokePos);

      // Live Expanding Submarine Sonar Ping Rings across ocean surface
      for (let i = 0; i < sonarRings.length; i++) {
        const p = (elapsed * 0.32 + i * 0.5) % 1.0;
        const sc = 0.65 + p * 4.2;
        sonarRings[i].scale.setScalar(sc);
        (sonarRings[i].material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.48;
      }

      // Sync authoritative OBB vessel colliders before steering patrol boats & airborne craft
      syncVesselCollider(colliders.carrier, carrier.group);
      syncVesselCollider(colliders.destroyer, destroyer.group);
      syncVesselCollider(colliders.supply, supplyShip.group);
      syncVesselCollider(colliders.submarine, submarine.group);
      syncVesselCollider(colliders.cruiser, cruiser.group);
      syncVesselCollider(colliders.frigate1, frigate1);
      syncVesselCollider(colliders.frigate2, frigate2);

      // Two High-Speed Navy RHIB Security Patrol Boats with OBB hull standoff + 4-point wave pitch/roll buoyancy!
      const pb1A = elapsed * 0.24;
      colliders.pb1.x = Math.cos(pb1A) * 52.0 + 4.0;
      colliders.pb1.z = Math.sin(pb1A) * 46.0 + 2.0;
      const pb1Safe = enforceHullStandoff(colliders.pb1, allNavObstacles, 1.5);
      const pb1dx = Math.cos(pb1A + 0.04) * 52.0 + 4.0 - Math.cos(pb1A) * 52.0 - 4.0;
      const pb1dz = Math.sin(pb1A + 0.04) * 46.0 + 2.0 - Math.sin(pb1A) * 46.0 - 2.0;
      const pb1Yaw = Math.atan2(pb1dx, pb1dz) + Math.PI;
      patrolBoat1.position.x = pb1Safe.x;
      patrolBoat1.position.z = pb1Safe.z;
      patrolBoat1.rotation.y = pb1Yaw;
      colliders.pb1.yaw = pb1Yaw;
      applyHullBuoyancy(patrolBoat1, pb1Safe.x, fleetZ + pb1Safe.z, 2.4, 0.85, 0.08, elapsed, dt, 1.12, 6.2, pb1Yaw, 0, worldOffsetZ);

      const pb2P = elapsed * 0.34;
      colliders.pb2.x = 18.8 + Math.sin(pb2P * 1.4) * 1.8;
      colliders.pb2.z = Math.sin(pb2P) * 20.0 - 14.0;
      const pb2Safe = enforceHullStandoff(colliders.pb2, [...allNavObstacles, colliders.pb1], 1.5);
      const pb2nx = 18.8 + Math.sin((pb2P + 0.05) * 1.4) * 1.8;
      const pb2nz = Math.sin(pb2P + 0.05) * 20.0 - 14.0;
      const pb2Yaw = Math.atan2(pb2nx - colliders.pb2.x, pb2nz - colliders.pb2.z) + Math.PI;
      patrolBoat2.position.x = pb2Safe.x;
      patrolBoat2.position.z = pb2Safe.z;
      patrolBoat2.rotation.y = pb2Yaw;
      colliders.pb2.yaw = pb2Yaw;
      applyHullBuoyancy(patrolBoat2, pb2Safe.x, fleetZ + pb2Safe.z, 2.4, 0.85, 0.08, elapsed, dt, 1.12, 6.2, pb2Yaw, 0, worldOffsetZ);

      if (canEmitPuff) {
        const r = Math.random();
        if (r < 0.22) {
          // Periodic subtle VLS hatch vent steam from Destroyer bow (world space)
          spawnWorldPuff(DESTROYER_POS[0], 2.0, fleetZ + DESTROYER_POS[2] - 5.2, 0.2, 0.9, 0.2, 0.9, 1.0, 1.4, 0.26, 0xf1f5f9);
        } else if (r < 0.42) {
          // Subtle gas-turbine funnel exhaust heat wisps trailing naturally in world space
          spawnWorldPuff(DESTROYER_POS[0], 6.4, fleetZ + DESTROYER_POS[2] + 1.4, 0.35, 1.35, 0.2, 1.1, 1.15, 2.1, 0.18, 0xe2e8f0);
        } else if (r < 0.60) {
          spawnWorldPuff(CRUISER_POS[0], 6.8, fleetZ + CRUISER_POS[2] + 0.8, 0.3, 1.25, 0.2, 1.15, 1.2, 2.2, 0.17, 0xe2e8f0);
        } else if (r < 0.76) {
          spawnWorldPuff(SUPPLY_SHIP_POS[0], 7.1, fleetZ + SUPPLY_SHIP_POS[2] + 6.8, 0.28, 1.1, 0.2, 1.25, 1.3, 2.3, 0.16, 0xe2e8f0);
        }
      }

      const f1x = FRIGATE1_POS[0];
      const f1z = FRIGATE1_POS[2] + Math.sin(elapsed * 0.36 + 0.5) * 0.85;
      const f1Yaw = Math.sin(elapsed * 0.23 + 1.1) * 0.015;
      frigate1.position.x = f1x;
      frigate1.position.z = f1z;
      frigate1.rotation.y = f1Yaw;
      applyHullBuoyancy(frigate1, f1x, fleetZ + f1z, 10.5, 2.4, 0, elapsed, dt, 1.08, 4.3, f1Yaw, 0, worldOffsetZ);

      const f2x = FRIGATE2_POS[0];
      const f2z = FRIGATE2_POS[2] + Math.sin(elapsed * 0.34 + 1.9) * 0.85;
      const f2Yaw = Math.sin(elapsed * 0.20 + 2.3) * 0.015;
      frigate2.position.x = f2x;
      frigate2.position.z = f2z;
      frigate2.rotation.y = f2Yaw;
      applyHullBuoyancy(frigate2, f2x, fleetZ + f2z, 10.5, 2.4, 0, elapsed, dt, 1.08, 4.3, f2Yaw, 0, worldOffsetZ);
      if (frigate1.userData.radarBar) (frigate1.userData.radarBar as THREE.Object3D).rotation.y = elapsed * 2.5;
      if (frigate2.userData.radarBar) (frigate2.userData.radarBar as THREE.Object3D).rotation.y = -elapsed * 2.2;

      // Update persistent world-space trailing Kelvin V-wake foam ribbons behind every vessel
      wakeSampleTimer += dt;
      if (frameCount === 1 || wakeSampleTimer >= 0.06) {
        wakeSampleTimer = 0;
        wakeRibbons.carrier.push(carrier.group.position.x, fleetZ + carrier.group.position.z + 27.5, carrierYaw);
        wakeRibbons.destroyer.push(ddX, fleetZ + ddZ + 12.2, ddYaw);
        wakeRibbons.cruiser.push(crX, fleetZ + crZ + 13.8, crYaw);
        wakeRibbons.supply.push(supX, fleetZ + supZ + 13.8, supYaw);
        wakeRibbons.frigate1.push(f1x, fleetZ + f1z + 10.8, f1Yaw);
        wakeRibbons.frigate2.push(f2x, fleetZ + f2z + 11.2, f2Yaw);
        wakeRibbons.submarine.push(subX, fleetZ + subZ + 8.6, subYaw);
        wakeRibbons.cutter.push(scSafe.x, fleetZ + scSafe.z + 4.5, sailingCutter.group.rotation.y);
      }

      // Ambient Orbiting 2-Ship Fighter CAP Formation along CatmullRomCurve3 splines with quaternion banking!
      const capU = (elapsed * 0.042) % 1.0;
      capSpline.getPointAt(capU, _splinePos);
      capSpline.getTangentAt(capU, _splineTan);
      capSpline.getTangentAt((capU + 0.02) % 1.0, _splineTanNext);
      _splineCross.crossVectors(_splineTan, _splineTanNext);
      const capBank = THREE.MathUtils.clamp(_splineCross.y * 5.2, -0.68, 0.68);
      const capSafeY = enforceAirborneMastClearance(_splinePos.x, _splinePos.y, _splinePos.z, 3.0, 0.8, allNavObstacles, 4.0);
      capJet.group.position.set(_splinePos.x, capSafeY, _splinePos.z);
      _lookTarget.copy(capJet.group.position).add(_splineTan);
      _matLook.lookAt(capJet.group.position, _lookTarget, _upAxis);
      _qLook.setFromRotationMatrix(_matLook);
      _qBank.setFromAxisAngle(_zAxis, capBank);
      _qTarget.copy(_qLook).multiply(_qBank);
      capJet.group.quaternion.slerp(_qTarget, dt > 0 ? Math.min(1, dt * 8.5) : 1);
      capJet.shockMat.uniforms.uTime.value = elapsed;
      capJet.shockMat.uniforms.uThrottle.value = 0.72 + Math.abs(capBank) * 0.35;
      const capVaporOp = THREE.MathUtils.clamp((Math.abs(capBank) - 0.34) * 1.15, 0, 0.34);
      capJet.vaporCone.visible = capVaporOp > 0.015;
      (capJet.vaporCone.material as THREE.ShaderMaterial).uniforms.uOpacity.value = capVaporOp;
      const capTrailOp = 0.24 + Math.min(Math.abs(capBank) * 0.55, 0.42);
      (capTrailL.line.material as THREE.LineBasicMaterial).opacity = capTrailOp;
      (capTrailR.line.material as THREE.LineBasicMaterial).opacity = capTrailOp;
      _wingTipL.set(-2.78, 0.65, 1.45);
      _wingTipR.set(2.78, 0.65, 1.45);
      capJet.group.localToWorld(_wingTipL);
      capJet.group.localToWorld(_wingTipR);
      if (dt > 0) {
        capTrailL.push(_wingTipL);
        capTrailR.push(_wingTipR);
      }

      const wingU = (capU - 0.032 + 1.0) % 1.0;
      wingSpline.getPointAt(wingU, _splinePos);
      wingSpline.getTangentAt(wingU, _splineTan);
      wingSpline.getTangentAt((wingU + 0.02) % 1.0, _splineTanNext);
      _splineCross.crossVectors(_splineTan, _splineTanNext);
      const wingBank = THREE.MathUtils.clamp(_splineCross.y * 5.2, -0.68, 0.68);
      const wingSafeY = enforceAirborneMastClearance(_splinePos.x, _splinePos.y, _splinePos.z, 3.0, 0.8, allNavObstacles, 4.0);
      wingmanJet.group.position.set(_splinePos.x, wingSafeY, _splinePos.z);
      enforceAirToAirSeparation(wingmanJet.group.position, capJet.group.position, 6.5, 3.2);
      _lookTarget.copy(wingmanJet.group.position).add(_splineTan);
      _matLook.lookAt(wingmanJet.group.position, _lookTarget, _upAxis);
      _qLook.setFromRotationMatrix(_matLook);
      _qBank.setFromAxisAngle(_zAxis, wingBank);
      _qTarget.copy(_qLook).multiply(_qBank);
      wingmanJet.group.quaternion.slerp(_qTarget, dt > 0 ? Math.min(1, dt * 8.5) : 1);
      wingmanJet.shockMat.uniforms.uTime.value = elapsed + 0.37;
      wingmanJet.shockMat.uniforms.uThrottle.value = 0.68 + Math.abs(wingBank) * 0.35;
      const wingVaporOp = THREE.MathUtils.clamp((Math.abs(wingBank) - 0.36) * 1.1, 0, 0.30);
      wingmanJet.vaporCone.visible = wingVaporOp > 0.015;
      (wingmanJet.vaporCone.material as THREE.ShaderMaterial).uniforms.uOpacity.value = wingVaporOp;
      const wingTrailOp = 0.22 + Math.min(Math.abs(wingBank) * 0.52, 0.40);
      (wingTrailL.line.material as THREE.LineBasicMaterial).opacity = wingTrailOp;
      (wingTrailR.line.material as THREE.LineBasicMaterial).opacity = wingTrailOp;
      _wingTipL.set(-2.78, 0.65, 1.45);
      _wingTipR.set(2.78, 0.65, 1.45);
      wingmanJet.group.localToWorld(_wingTipL);
      wingmanJet.group.localToWorld(_wingTipR);
      if (dt > 0) {
        wingTrailL.push(_wingTipL);
        wingTrailR.push(_wingTipR);
      }

      // Airborne E-2D Hawkeye AWACS banking along CatmullRomCurve3 spline with quaternion slerp
      const awkU = (elapsed * 0.028 + 0.35) % 1.0;
      awacsSpline.getPointAt(awkU, _splinePos);
      awacsSpline.getTangentAt(awkU, _splineTan);
      awacsSpline.getTangentAt((awkU + 0.02) % 1.0, _splineTanNext);
      _splineCross.crossVectors(_splineTan, _splineTanNext);
      const awkBank = THREE.MathUtils.clamp(_splineCross.y * 3.8, -0.36, 0.36);
      const ay = enforceAirborneMastClearance(_splinePos.x, _splinePos.y, _splinePos.z, 3.6, 1.0, allNavObstacles, 3.5);
      airHawkeye.group.position.set(_splinePos.x, ay, _splinePos.z);
      enforceAirToAirSeparation(airHawkeye.group.position, capJet.group.position, 7.2, 3.8);
      enforceAirToAirSeparation(airHawkeye.group.position, wingmanJet.group.position, 7.2, 3.8);
      _lookTarget.copy(airHawkeye.group.position).add(_splineTan);
      _matLook.lookAt(airHawkeye.group.position, _lookTarget, _upAxis);
      _qLook.setFromRotationMatrix(_matLook);
      _qBank.setFromAxisAngle(_zAxis, awkBank);
      _qTarget.copy(_qLook).multiply(_qBank);
      airHawkeye.group.quaternion.slerp(_qTarget, dt > 0 ? Math.min(1, dt * 6.5) : 1);
      airHawkeye.rotodome.rotation.y = elapsed * 2.6;
      airHawkeye.propL.rotation.z = elapsed * 32;
      airHawkeye.propR.rotation.z = elapsed * 32;

      // Ambient Orbiting MH-60R Seahawk ASW Helicopter (high-RPM rotors, forward tilt & moving wash ripple!)
      const heloAngle = -elapsed * 0.28;
      const hx = Math.cos(heloAngle) * 42;
      const hz = Math.sin(heloAngle) * 34 + 4;
      const hy = enforceAirborneMastClearance(hx, 16.5 + Math.sin(elapsed * 1.9) * 0.72, hz, 2.8, 0.8, allNavObstacles, 3.0);
      patrolHelo.group.position.set(hx, hy, hz);
      _lookTarget.set(Math.cos(heloAngle - 0.05) * 42, hy, Math.sin(heloAngle - 0.05) * 34 + 4);
      _matLook.lookAt(patrolHelo.group.position, _lookTarget, _upAxis);
      _qLook.setFromRotationMatrix(_matLook);
      _qPitch.setFromAxisAngle(_xAxis, -0.14); // authentic forward nose-down flight pitch
      _qTarget.copy(_qLook).multiply(_qPitch);
      patrolHelo.group.quaternion.slerp(_qTarget, dt > 0 ? Math.min(1, dt * 7.5) : 1);
      patrolHelo.mainRotor.rotation.y = elapsed * 30;
      patrolHelo.tailRotor.rotation.x = elapsed * 38;
      patrolWashRing.position.set(hx, 0.22, hz);
      const pw = (elapsed * 0.65) % 1.0;
      patrolWashRing.scale.setScalar(1.0 + pw * 2.6);
      (patrolWashRing.material as THREE.MeshBasicMaterial).opacity = (1 - pw) * 0.24;

      // Hovering ASW MH-60R Seahawk clear starboard-aft of Submarine + expanding rotor-downwash rings
      const ahY = enforceAirborneMastClearance(34.0, 6.2 + Math.sin(elapsed * 1.9 + 0.7) * 0.28, 22.0, 2.8, 0.8, allNavObstacles, 2.4);
      aswHoverHelo.group.position.y = ahY;
      aswHoverHelo.group.rotation.x = Math.sin(elapsed * 1.1) * 0.045;
      aswHoverHelo.mainRotor.rotation.y = elapsed * 32;
      aswHoverHelo.tailRotor.rotation.x = elapsed * 40;
      for (let i = 0; i < washRings.length; i++) {
        const wp = (elapsed * 0.75 + i * 0.5) % 1.0;
        washRings[i].scale.setScalar(0.8 + wp * 2.8);
        (washRings[i].material as THREE.MeshBasicMaterial).opacity = (1 - wp) * 0.38;
      }

      // Live MH-60S VERTREP Cargo Sling Shuttle (sling bottomOffset=2.4 guarantees clearance above ALL masts & jets!)
      const vp = (Math.sin(elapsed * 0.28) + 1) * 0.5;
      const vDir = Math.cos(elapsed * 0.28) >= 0 ? 1 : -1;
      const vx = THREE.MathUtils.lerp(SUPPLY_SHIP_POS[0] + 1.5, -4.5, vp);
      const vz = THREE.MathUtils.lerp(SUPPLY_SHIP_POS[2] + 9.2, 11.2, vp);
      const vy = enforceAirborneMastClearance(vx, 13.4 + Math.sin(vp * Math.PI) * 4.4, vz, 3.0, 2.4, allNavObstacles, 2.6);
      vertrepHelo.group.position.set(vx, vy, vz);
      enforceAirToAirSeparation(vertrepHelo.group.position, patrolHelo.group.position, 6.5, 3.2);
      vertrepHelo.group.rotation.set(vDir * 0.12, vDir > 0 ? -Math.PI / 2 : Math.PI / 2, Math.sin(elapsed * 1.5) * 0.03);
      vertrepHelo.mainRotor.rotation.y = elapsed * 30;
      vertrepHelo.tailRotor.rotation.x = elapsed * 38;
      cargoSling.rotation.z = Math.sin(elapsed * 2.4) * 0.08;

      // Live Continuous Carrier Wave-Off Pass (high & wide over port ocean — never touches parked jets!)
      const opsCycle = elapsed % 14.0;
      const anyWaistLaunch = tabRuntimes.some(
        (r) =>
          r.spec.action === 'jet' &&
          r.launching &&
          (r.spec.catapultIndex === 2 || r.spec.catapultIndex === 3),
      );
      if (opsCycle < 7.8 && !anyWaistLaunch) {
        landingJet.group.visible = true;
        if (opsCycle < 3.4) {
          const p = opsCycle / 3.4;
          const lx = THREE.MathUtils.lerp(-1.5, -5.8, p);
          const lz = THREE.MathUtils.lerp(66, 14, p);
          const ly = DECK_TOP_Y + THREE.MathUtils.lerp(15.0, 4.6, p * p);
          landingJet.group.position.set(lx, ly, lz);
          landingJet.group.rotation.set(0.08, 0.22, 0);
          landingJet.gearGroup.visible = true;
          landingJet.afterburners.visible = false;
        } else if (opsCycle < 5.0) {
          const p = (opsCycle - 3.4) / 1.6;
          const lx = THREE.MathUtils.lerp(-5.8, -11.4, p);
          const lz = THREE.MathUtils.lerp(14, -8.5, p);
          landingJet.group.position.set(lx, DECK_TOP_Y + 4.6 + p * 1.4, lz);
          landingJet.group.rotation.set(p * 0.18, 0.22 + p * 0.08, -p * 0.12);
          landingJet.afterburners.visible = true;
          landingJet.shockMat.uniforms.uTime.value = elapsed;
          landingJet.shockMat.uniforms.uThrottle.value = 0.95;
          landingJet.burnOuterL.scale.set(0.9, 0.9, 1.0 + Math.sin(elapsed * 55) * 0.2);
          landingJet.burnOuterR.scale.set(0.9, 0.9, 1.0 + Math.sin(elapsed * 55) * 0.2);
          if (canEmitPuff && p < 0.55) {
            _smokePos.set(lx, DECK_TOP_Y + 4.3, lz + 1.4);
            carrier.group.localToWorld(_smokePos);
            spawnWorldPuff(_smokePos.x, _smokePos.y, _smokePos.z, 0.4, 0.5, 1.4, 1.2, 0.68, 2.2, 0.36, 0xf8fafc);
          }
        } else {
          const p = (opsCycle - 5.0) / 2.8;
          const lx = THREE.MathUtils.lerp(-11.4, -26, p);
          const lz = THREE.MathUtils.lerp(-8.5, -60, p);
          const ly = DECK_TOP_Y + 6.0 + Math.pow(p, 1.32) * 22;
          landingJet.group.position.set(lx, ly, lz);
          landingJet.group.rotation.set(0.32, 0.30 + p * 0.22, -p * 0.38);
          landingJet.gearGroup.visible = p < 0.25;
          landingJet.afterburners.visible = true;
          landingJet.shockMat.uniforms.uTime.value = elapsed;
          landingJet.shockMat.uniforms.uThrottle.value = 1.05;
        }
      } else {
        landingJet.group.visible = false;
        landingJet.vaporCone.visible = false;
      }

      // Raise Carrier Jet Blast Deflectors behind active catapult jets (+ periodic CAT 4 ambient steam test)
      const activeJbdSet = [false, false, false, ambientCat4Active];
      for (const rt of tabRuntimes) {
        if (rt.spec.action === 'jet' && rt.spec.catapultIndex !== undefined && rt.launching && (rt.phase === 'preparing' || rt.phase === 'launch')) {
          activeJbdSet[rt.spec.catapultIndex] = true;
        }
      }
      for (let i = 0; i < carrier.jbds.length; i++) {
        carrier.jbds[i].rotation.x = THREE.MathUtils.damp(
          carrier.jbds[i].rotation.x,
          activeJbdSet[i] ? -0.82 : 0,
          5.5,
          dt,
        );
      }

      // Animate ALL 12 tab vehicles (6 Carrier Jets, 3 Destroyer Missiles, 3 Supply Ship Helicopters)
      for (const rt of tabRuntimes) {
        const { spec } = rt;

        // Idle rotor spin on parked Supply Ship helicopters so the ship always feels alive
        if (rt.heloRig && !rt.launching) {
          rt.heloRig.mainRotor.rotation.y += dt * 3.2;
          rt.heloRig.tailRotor.rotation.x += dt * 5.0;
          continue;
        }

        if (!rt.launching) continue;
        rt.launchElapsed += dt;
        const t = rt.launchElapsed;

        // ── 1. AIRCRAFT CARRIER: FIGHTER JET CATAPULT TAKEOFF ──
        if (spec.action === 'jet' && rt.jetRig && spec.catStart && spec.catEnd && spec.launchYaw !== undefined) {
          const rig = rt.jetRig;
          if (t < 1.25) {
            if (rt.phase !== 'preparing') emitState(rt, 'preparing');
            const taxiP = THREE.MathUtils.smoothstep(Math.min(t / 0.5, 1), 0, 1);
            const x = THREE.MathUtils.lerp(spec.localPos[0], spec.catStart[0], taxiP);
            const z = THREE.MathUtils.lerp(spec.localPos[2], spec.catStart[1], taxiP);
            const shake = t > 0.5 ? (Math.random() - 0.5) * 0.05 : 0;
            rig.group.position.set(x + shake, DECK_TOP_Y, z);
            rig.group.rotation.set(0, THREE.MathUtils.lerp(spec.localYaw, spec.launchYaw, taxiP), 0);

            rig.afterburners.visible = t > 0.42;
            rig.shockMat.uniforms.uTime.value = elapsed;
            rig.shockMat.uniforms.uThrottle.value = t > 0.42 ? 0.85 : 0.0;
            rig.vaporCone.visible = false;
            rig.chockGroup.visible = false;
            const flick = 0.72 + Math.sin(elapsed * 48) * 0.22;
            rig.burnCoreL.scale.set(1, 1, flick * 0.85);
            rig.burnCoreR.scale.set(1, 1, flick * 0.85);
            rig.burnOuterL.scale.set(1, 1, flick);
            rig.burnOuterR.scale.set(1, 1, flick);

            if (canEmitPuff) {
              _smokePos.set(x, DECK_TOP_Y + 0.4, z + 2.2);
              carrier.group.localToWorld(_smokePos);
              spawnWorldPuff(_smokePos.x, _smokePos.y, _smokePos.z, 0, 1.4, 2.0, 2.2, 0.9, 3.2, 0.55);
            }
          } else if (t < 2.55) {
            if (rt.phase !== 'launch') emitState(rt, 'launch');
            const lp = (t - 1.25) / 1.3;
            // Full straight catapult shuttle stroke before pitching up cleanly off bow/deck edge
            const deckP = Math.min(lp * lp * 1.95, 1.0);
            const rx = THREE.MathUtils.lerp(spec.catStart[0], spec.catEnd[0], deckP);
            const rz = THREE.MathUtils.lerp(spec.catStart[1], spec.catEnd[1], deckP);
            const releaseLp = Math.sqrt(1.0 / 1.95);
            const climbT = Math.max(0, (lp - releaseLp) / (1 - releaseLp));
            const overBowDist = climbT * 26;
            const climbY = Math.pow(climbT, 1.45) * 14.5;
            // Tangent-derived pitch angle matching exact climb curve velocity vector
            const pitchRad = climbT > 0.001
              ? Math.atan2(1.45 * Math.pow(climbT, 0.45) * 14.5, 26)
              : 0;
            rig.group.position.set(
              rx - Math.sin(spec.launchYaw) * overBowDist,
              DECK_TOP_Y + climbY,
              rz - Math.cos(spec.launchYaw) * overBowDist,
            );
            rig.group.rotation.set(pitchRad, spec.launchYaw, -climbT * 0.22);
            rig.afterburners.visible = true;
            rig.shockMat.uniforms.uTime.value = elapsed;
            rig.shockMat.uniforms.uThrottle.value = 1.2;
            const launchVapor = lp > 0.52 && lp < 0.96 ? Math.sin(((lp - 0.52) / 0.44) * Math.PI) * 0.55 : 0;
            rig.vaporCone.visible = launchVapor > 0.02;
            (rig.vaporCone.material as THREE.ShaderMaterial).uniforms.uOpacity.value = launchVapor;
            const blast = 1.25 + Math.sin(elapsed * 58) * 0.22;
            rig.burnOuterL.scale.set(1.15, 1.15, blast);
            rig.burnOuterR.scale.set(1.15, 1.15, blast);
            rig.vaporL.visible = lp > 0.36;
            rig.vaporR.visible = lp > 0.36;
            rig.gearGroup.visible = climbT < 0.45;
            rig.chockGroup.visible = false;

            if (canEmitPuff && lp < 0.72) {
              _smokePos.set(rx, DECK_TOP_Y + 0.35, rz + 1.8);
              carrier.group.localToWorld(_smokePos);
              spawnWorldPuff(_smokePos.x, _smokePos.y, _smokePos.z, 0, 1.4, 1.6, 2.4, 0.85, 3.6, 0.58);
            }

            if (!rt.openedDrawer && t > 1.8) {
              rt.openedDrawer = true;
              onOpenTabReadyRef.current(spec.id);
            }
          } else if (t < 6.1) {
            if (rt.phase !== 'airborne') emitState(rt, 'airborne');
            const fp = (t - 2.55) / 3.55;
            const ang = fp * Math.PI * 1.65;
            const fx = spec.catEnd[0] - Math.sin(ang) * 44;
            const fz = spec.catEnd[1] - 24 - Math.cos(ang) * 28 + 28;
            const fy = DECK_TOP_Y + 14.5 + Math.sin(fp * Math.PI) * 12;
            const nAng = ang + 0.08;
            rig.group.position.set(fx, fy, fz);
            rig.group.lookAt(
              spec.catEnd[0] - Math.sin(nAng) * 44,
              fy + Math.cos(fp * Math.PI) * 0.8,
              spec.catEnd[1] - 24 - Math.cos(nAng) * 28 + 28,
            );
            rig.group.rotateY(Math.PI);
            rig.group.rotateZ(-0.55);
            rig.vaporL.visible = true;
            rig.vaporR.visible = true;
            rig.shockMat.uniforms.uTime.value = elapsed;
            rig.shockMat.uniforms.uThrottle.value = 1.0;
            const turnVapor = Math.sin(fp * Math.PI) * 0.36;
            rig.vaporCone.visible = turnVapor > 0.02;
            (rig.vaporCone.material as THREE.ShaderMaterial).uniforms.uOpacity.value = turnVapor;
            rig.gearGroup.visible = false;
            rig.chockGroup.visible = false;
          } else if (t < 7.3) {
            rt.phase = 'returning';
            const rp = THREE.MathUtils.smoothstep((t - 6.1) / 1.2, 0, 1);
            rig.group.position.set(
              spec.localPos[0],
              THREE.MathUtils.lerp(DECK_TOP_Y + 14, DECK_TOP_Y, rp),
              THREE.MathUtils.lerp(spec.localPos[2] + 22, spec.localPos[2], rp),
            );
            rig.group.rotation.set((1 - rp) * -0.15, spec.localYaw, 0);
            rig.afterburners.visible = false;
            rig.vaporCone.visible = false;
            rig.vaporL.visible = false;
            rig.vaporR.visible = false;
            rig.gearGroup.visible = true;
            rig.chockGroup.visible = rp > 0.96;
          } else {
            rig.group.position.set(...spec.localPos);
            rig.group.rotation.set(0, spec.localYaw, 0);
            rig.afterburners.visible = false;
            rig.vaporCone.visible = false;
            rig.vaporL.visible = false;
            rig.vaporR.visible = false;
            rig.gearGroup.visible = true;
            rig.chockGroup.visible = true;
            rt.launching = false;
            rt.phase = 'parked';
            if (!rt.isAirShowOnly) onLaunchStateRef.current(null);
          }
        }

        // ── 2. FLUSH RECESSED VLS VERTICAL MISSILE LAUNCH (ship.up exit -> ballistic spline) ──
        if (spec.action === 'missile' && rt.missileRig) {
          const rig = rt.missileRig;
          if (t < 0.72) {
            if (rt.phase !== 'preparing') emitState(rt, 'preparing');
            const openP = THREE.MathUtils.smoothstep(Math.min(t / 0.28, 1), 0, 1);
            rig.hatchDoorL.rotation.z = openP * 1.45;
            rig.hatchDoorR.rotation.z = -openP * 1.45;
            // Slide missile straight up along local ship.up out of dark recessed cell
            const riseP = THREE.MathUtils.smoothstep(Math.max(0, (t - 0.18) / 0.54), 0, 1);
            const shake = t > 0.32 ? (Math.random() - 0.5) * 0.05 : 0;
            rig.missileBody.position.set(shake, THREE.MathUtils.lerp(-3.2, 0.0, riseP), shake);
            rig.missileBody.rotation.set(0, 0, 0);
            rig.missileBody.visible = t > 0.16;
            rig.flameCore.visible = t > 0.36;
            rig.flameOuter.visible = t > 0.36;
            rig.shockMat.uniforms.uTime.value = elapsed;
            rig.shockMat.uniforms.uThrottle.value = t > 0.36 ? 0.9 : 0.0;
            const flick = 0.55 + Math.sin(elapsed * 55) * 0.25;
            rig.flameOuter.scale.set(0.7, flick, 0.7);
            rig.flameCore.scale.set(0.7, flick * 0.8, 0.7);

            if (canEmitPuff && t > 0.22) {
              rig.group.getWorldPosition(_smokePos);
              spawnWorldPuff(
                _smokePos.x,
                _smokePos.y + 0.35,
                _smokePos.z,
                (Math.random() - 0.5) * 2.8,
                1.8,
                (Math.random() - 0.5) * 2.8,
                1.85,
                1.15,
                4.0,
                0.72,
                0xf1f5f9,
              );
            }
          } else if (t < 3.1) {
            if (rt.phase !== 'launch') emitState(rt, 'launch');
            rig.hatchDoorL.rotation.z = 1.45;
            rig.hatchDoorR.rotation.z = -1.45;
            const lp = (t - 0.72) / 2.38;
            const easedP = Math.pow(lp, 1.38);
            missileSpline.getPointAt(easedP, _splinePos);
            missileSpline.getTangentAt(easedP, _splineTan);
            rig.missileBody.visible = true;
            rig.missileBody.position.copy(_splinePos);
            rig.missileBody.quaternion.setFromUnitVectors(_upAxis, _splineTan);
            rig.flameCore.visible = true;
            rig.flameOuter.visible = true;
            rig.shockMat.uniforms.uTime.value = elapsed;
            rig.shockMat.uniforms.uThrottle.value = 1.25;
            const flare = 1.25 + Math.sin(elapsed * 60) * 0.3;
            rig.flameOuter.scale.set(1.1, flare * 1.4, 1.1);
            rig.flameCore.scale.set(1.0, flare * 1.2, 1.0);

            if (canEmitPuff) {
              rig.missileBody.getWorldPosition(_smokePos);
              // Tapering GPU smoke exhaust trail fading over lifetime along ballistic spline
              particles.emit(
                _smokePos.x,
                _smokePos.y - 0.4,
                _smokePos.z,
                (Math.random() - 0.5) * 0.8,
                0.35,
                (Math.random() - 0.5) * 0.8,
                2.6,
                1.5,
                0.92,
                0.95,
                0.98,
              );
              spawnWorldPuff(
                _smokePos.x,
                _smokePos.y - 0.6,
                _smokePos.z,
                0,
                0.6,
                0,
                1.7 + lp * 0.6,
                1.45,
                3.4,
                0.68,
                0xe2e8f0,
              );
            }

            if (!rt.openedDrawer && t > 1.7) {
              rt.openedDrawer = true;
              onOpenTabReadyRef.current(spec.id);
            }
          } else if (t < 4.7) {
            if (rt.phase !== 'airborne') emitState(rt, 'airborne');
            const closeP = THREE.MathUtils.smoothstep(Math.min((t - 3.1) / 0.6, 1), 0, 1);
            rig.hatchDoorL.rotation.z = (1 - closeP) * 1.45;
            rig.hatchDoorR.rotation.z = -(1 - closeP) * 1.45;
            rig.missileBody.visible = false;
            rig.flameCore.visible = false;
            rig.flameOuter.visible = false;
          } else {
            // Reset cleanly concealed flush inside VLS cell
            rig.hatchDoorL.rotation.z = 0;
            rig.hatchDoorR.rotation.z = 0;
            rig.missileBody.visible = false;
            rig.missileBody.position.set(0, 0, 0);
            rig.missileBody.rotation.set(0, 0, 0);
            rig.flameCore.visible = false;
            rig.flameOuter.visible = false;
            rt.launching = false;
            rt.phase = 'parked';
            if (!rt.isAirShowOnly) onLaunchStateRef.current(null);
          }
        }

        // ── 3. SUPPLY SHIP: HELICOPTER VERTICAL LIFTOFF & FLYBY ──
        if (spec.action === 'helicopter' && rt.heloRig) {
          const rig = rt.heloRig;
          const rotorSpeed = t < 0.9 ? THREE.MathUtils.lerp(4, 26, t / 0.9) : t > 6.0 ? THREE.MathUtils.lerp(26, 4, (t - 6.0) / 1.0) : 26;
          rig.mainRotor.rotation.y += dt * rotorSpeed;
          rig.tailRotor.rotation.x += dt * (rotorSpeed * 1.4);

          if (t < 0.95) {
            if (rt.phase !== 'preparing') emitState(rt, 'preparing');
            const hoverVib = t > 0.45 ? Math.sin(elapsed * 32) * 0.04 : 0;
            rig.group.position.set(spec.localPos[0], spec.localPos[1] + hoverVib + (t > 0.6 ? (t - 0.6) * 0.6 : 0), spec.localPos[2]);
            rig.group.rotation.set(0, spec.localYaw, 0);

            if (canEmitPuff) {
              rig.group.getWorldPosition(_smokePos);
              const ang = Math.random() * Math.PI * 2;
              spawnWorldPuff(
                _smokePos.x + Math.cos(ang) * 1.4,
                _smokePos.y + 0.15,
                _smokePos.z + Math.sin(ang) * 1.4,
                Math.cos(ang) * 2.2,
                0.35,
                Math.sin(ang) * 2.2,
                1.4,
                0.65,
                2.6,
                0.38,
                0xe0f2fe,
              );
            }
          } else if (t < 2.6) {
            if (rt.phase !== 'launch') emitState(rt, 'launch');
            const lp = (t - 0.95) / 1.65;
            const liftY = THREE.MathUtils.smoothstep(lp, 0, 1) * 12.2;
            const forwardZ = -Math.pow(Math.max(0, (lp - 0.3) / 0.7), 1.4) * 14.0;
            const driftX = Math.pow(Math.max(0, (lp - 0.35) / 0.65), 1.4) * 6.5;
            rig.group.position.set(
              spec.localPos[0] + driftX,
              spec.localPos[1] + liftY,
              spec.localPos[2] + forwardZ,
            );
            // Realistic forward nose-down helicopter acceleration tilt
            rig.group.rotation.set(-0.22 * lp, spec.localYaw - 0.38 * lp, -0.14 * lp);

            if (!rt.openedDrawer && t > 1.8) {
              rt.openedDrawer = true;
              onOpenTabReadyRef.current(spec.id);
            }
          } else if (t < 5.7) {
            if (rt.phase !== 'airborne') emitState(rt, 'airborne');
            const fp = (t - 2.6) / 3.1;
            const ang = fp * Math.PI * 2;
            const px = spec.localPos[0] + 6.5 + (1 - Math.cos(ang)) * 11;
            const pz = spec.localPos[2] - 14 + Math.sin(ang) * 14;
            const py = spec.localPos[1] + 12.2 + Math.sin(fp * Math.PI) * 5.0;
            const nAng = ang + 0.08;
            rig.group.position.set(px, py, pz);
            const parentOrigin = rt.anchorObj.parent?.position ?? supplyShip.group.position;
            rig.group.lookAt(
              parentOrigin.x + spec.localPos[0] + 6.5 + (1 - Math.cos(nAng)) * 11,
              py,
              parentOrigin.z + spec.localPos[2] - 14 + Math.sin(nAng) * 14,
            );
            rig.group.rotateY(Math.PI);
            rig.group.rotateZ(-0.28);
          } else if (t < 7.0) {
            rt.phase = 'returning';
            const rp = THREE.MathUtils.smoothstep((t - 5.7) / 1.3, 0, 1);
            rig.group.position.set(
              THREE.MathUtils.lerp(spec.localPos[0] + 6.5, spec.localPos[0], rp),
              THREE.MathUtils.lerp(spec.localPos[1] + 12.2, spec.localPos[1], rp),
              THREE.MathUtils.lerp(spec.localPos[2] - 14, spec.localPos[2], rp),
            );
            rig.group.rotation.set(0.12 * (1 - rp), spec.localYaw, 0);
          } else {
            rig.group.position.set(...spec.localPos);
            rig.group.rotation.set(0, spec.localYaw, 0);
            rt.launching = false;
            rt.phase = 'parked';
            if (!rt.isAirShowOnly) onLaunchStateRef.current(null);
          }
        }
      }

      // World-space Steam / Smoke / Rotor Wash Puff update
      for (const p of puffPool) {
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          p.sprite.visible = false;
          continue;
        }
        const frac = p.age / p.life;
        p.sprite.position.addScaledVector(p.vel, dt);
        p.sprite.scale.addScalar(dt * p.growRate);
        (p.sprite.material as THREE.SpriteMaterial).opacity = (1 - frac) * p.baseOpacity;
      }

      // Advance pooled Helo Rotor-Wash Dust/Spray sprites (zero work when inactive)
      if (heloWashActiveCount > 0 && camDt > 0) {
        for (let i = 0; i < HELO_WASH_COUNT; i++) {
          const p = heloWashPool[i];
          if (!p.active) continue;
          p.age += camDt;
          if (p.age >= p.life) {
            p.active = false;
            p.sprite.visible = false;
            heloWashActiveCount--;
            continue;
          }
          const frac = p.age / p.life;
          p.sprite.position.addScaledVector(p.vel, camDt);
          p.sprite.scale.addScalar(camDt * p.growRate);
          (p.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(frac * Math.PI) * p.baseOpacity;
        }
      }

      if (camTransitionActive) {
        const lerpRate = motionPausedRef.current ? 12.0 : 4.2;
        const goalPosZ = _camGoalPos.z + fleetZ;
        const goalTargetZ = _camGoalTarget.z + fleetZ;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, lerpRate, camDt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, lerpRate, camDt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, goalPosZ, lerpRate, camDt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, lerpRate + 0.4, camDt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, lerpRate + 0.4, camDt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, goalTargetZ, lerpRate + 0.4, camDt);
        // Smooth quaternion slerp on camera orientation
        _worldPos.set(_camGoalTarget.x, _camGoalTarget.y, goalTargetZ);
        _matCamLook.lookAt(camera.position, _worldPos, _upAxis);
        _qCamGoal.setFromRotationMatrix(_matCamLook);
        camera.quaternion.slerp(_qCamGoal, Math.min(1, camDt * (lerpRate + 0.8)));
        const dxG = camera.position.x - _camGoalPos.x;
        const dyG = camera.position.y - _camGoalPos.y;
        const dzG = camera.position.z - goalPosZ;
        if (
          Math.hypot(dxG, dyG, dzG) < 0.35 &&
          controls.target.distanceTo(_worldPos) < 0.25
        ) {
          camTransitionActive = false;
        }
      }

      // GPU Particle System emission: lively bow sea-spray bursts lingering in true world space as hulls cut forward
      if (canEmitPuff) {
        const s = (Math.random() - 0.5) * 5.0;
        particles.emit(s, 0.38, fleetZ + carrier.group.position.z - 30.8, s * 0.55, 2.5 + Math.random() * 1.2, 0.8, 2.5, 1.4, 0.9, 0.96, 1.0);
        if (Math.random() < 0.85) {
          particles.emit(
            destroyer.group.position.x + (Math.random() - 0.5) * 2.4,
            0.34,
            fleetZ + destroyer.group.position.z - 12.6,
            (Math.random() - 0.5) * 2.2,
            1.9 + Math.random(),
            0.7,
            2.0,
            1.15,
            0.88,
            0.95,
            1.0,
          );
          particles.emit(
            cruiser.group.position.x + (Math.random() - 0.5) * 2.5,
            0.34,
            fleetZ + cruiser.group.position.z - 14.0,
            (Math.random() - 0.5) * 2.2,
            1.9 + Math.random(),
            0.7,
            2.1,
            1.18,
            0.88,
            0.95,
            1.0,
          );
          particles.emit(
            supplyShip.group.position.x + (Math.random() - 0.5) * 2.8,
            0.32,
            fleetZ + supplyShip.group.position.z - 13.8,
            (Math.random() - 0.5) * 2.0,
            1.6 + Math.random() * 0.8,
            0.6,
            2.1,
            1.2,
            0.88,
            0.95,
            1.0,
          );
          // Synchronized bow spray lingering naturally in world space as hulls advance
          particles.emit(
            submarine.group.position.x + (Math.random() - 0.5) * 1.6,
            0.28,
            fleetZ + submarine.group.position.z - 8.4,
            (Math.random() - 0.5) * 1.4,
            1.3 + Math.random() * 0.6,
            0.5,
            1.8,
            1.0,
            0.88,
            0.95,
            1.0,
          );
          particles.emit(
            frigate1.position.x + (Math.random() - 0.5) * 1.9,
            0.30,
            fleetZ + frigate1.position.z - 11.0,
            (Math.random() - 0.5) * 1.7,
            1.6 + Math.random() * 0.7,
            0.6,
            1.9,
            1.05,
            0.88,
            0.95,
            1.0,
          );
          particles.emit(
            frigate2.position.x + (Math.random() - 0.5) * 2.0,
            0.30,
            fleetZ + frigate2.position.z - 11.4,
            (Math.random() - 0.5) * 1.7,
            1.6 + Math.random() * 0.7,
            0.6,
            1.9,
            1.05,
            0.88,
            0.95,
            1.0,
          );
        }
        // Subtle sunlit sparks/embers trailing active launching jets or missiles!
        for (const rt of tabRuntimes) {
          if (rt.launching && (rt.phase === 'preparing' || rt.phase === 'launch')) {
            rt.anchorObj.getWorldPosition(_smokePos);
            particles.emit(
              _smokePos.x + (Math.random() - 0.5) * 0.9,
              _smokePos.y + (rt.spec.action === 'missile' ? 0.5 : 0.4),
              _smokePos.z + (rt.spec.action === 'jet' ? 2.2 : 0),
              (Math.random() - 0.5) * 2.2,
              1.6 + Math.random(),
              rt.spec.action === 'jet' ? 3.2 : (Math.random() - 0.5) * 2.0,
              2.2,
              0.85,
              1.0,
              0.78,
              0.42,
            );
          }
        }
      }
      particles.update(dt);

      if (!entryDone) {
        entryElapsed += camDt;
        let allSettled = true;
        for (const v of fleetEntryVessels) {
          const p = Math.min(1, Math.max(0, (entryElapsed - v.delay) / 0.34));
          const eased = 1 - Math.pow(1 - p, 3);
          v.obj.position.y -= (1 - eased) * 0.45;
          if (p < 1) allSettled = false;
        }
        if (allSettled) entryDone = true;
      }

      // ── Choreographed 18-Second 4-Wave Naval Air Show (Zero-GC Pooled VFX) ──
      if (airShowState.active && dt > 0) {
        airShowState.elapsed += dt;
        const st = airShowState.elapsed;

        // Wave 1 (0–4s): Carrier Catapult Launch + steam burst + bow-clear micro-shake
        if (!airShowState.w1Launched) {
          airShowState.w1Launched = true;
          startSingleLaunch('summary', true);
        }
        if (st >= 0.25 && st <= 2.35) {
          airShowState.w1SteamTimer += dt;
          if (airShowState.w1SteamTimer >= 0.085) {
            airShowState.w1SteamTimer = 0;
            const catProg = THREE.MathUtils.clamp((st - 0.25) / 2.1, 0, 1);
            const steamZ = THREE.MathUtils.lerp(-22.5, -31.2, catProg);
            _showSmokePos.set(-3.2 + (Math.random() - 0.5) * 0.7, DECK_TOP_Y + 0.38, steamZ);
            carrier.group.localToWorld(_showSmokePos);
            spawnWorldPuff(
              _showSmokePos.x,
              _showSmokePos.y,
              _showSmokePos.z,
              (Math.random() - 0.5) * 1.4,
              1.6,
              1.9,
              2.6 + catProg * 0.6,
              1.05,
              3.9,
              0.68,
              0xf8fafc,
            );
          }
        }
        if (!airShowState.w1ShakeDone && st >= 1.85) {
          airShowState.w1ShakeDone = true;
          airShowShakeAmp = Math.max(airShowShakeAmp, 0.22);
        }

        // Wave 2 (4–9s): 4-Jet Missing Man / Delta Formation Break with tri-color pooled smoke ribbons
        if (st >= 4.0 && st < 9.0) {
          if (!airShowState.w2Audio) {
            airShowState.w2Audio = true;
            playJetFlybyAudio(audioRef.current, 2.9);
          }
          const p = (st - 4.0) / 5.0; // 0..1 across wave 2
          const leadZ = THREE.MathUtils.lerp(76, -122, p);
          const leadY = 14.5 + Math.max(0, (p - 0.55) * 24);
          const leadX = Math.max(0, (p - 0.6) * -18);
          const offsets: [number, number, number][] = [
            [0, 0, 0],          // #0 Lead (Red)
            [-4.6, -0.35, 3.8], // #1 Port Wing (White)
            [4.6, -0.35, 3.8],  // #2 Stbd Wing (Blue)
            [0, 0.2, 7.6],      // #3 Slot / Missing Man
          ];
          const colors = [0xef4444, 0xf8fafc, 0x2563eb, 0xf8fafc];
          const breakT = THREE.MathUtils.clamp((st - 6.35) / 2.2, 0, 1);
          const emitRibbon = (airShowState.w2SmokeTimer + dt) >= 0.042;
          if (emitRibbon) airShowState.w2SmokeTimer = 0;
          else airShowState.w2SmokeTimer += dt;

          for (let j = 0; j < 4; j++) {
            const jet = airShowJets[j];
            jet.group.visible = true;
            const [ox, oy, oz] = offsets[j];
            let jx = leadX + ox;
            let jy = leadY + oy;
            let jz = leadZ + oz;
            let pitch = p > 0.55 ? (p - 0.55) * 0.42 : 0;
            let bank = p > 0.55 ? (j === 2 ? -0.45 : j === 1 ? 0.35 : -0.18) : 0;

            if (j === 3 && breakT > 0) {
              // Dramatic high-G vertical Missing Man pull-up!
              jy += Math.pow(breakT, 1.55) * 52;
              jz += breakT * 26;
              pitch = Math.min(1.26, breakT * 1.65);
              bank = breakT * 0.25;
              const coneOp = breakT > 0.12 && breakT < 0.72 ? Math.sin(((breakT - 0.12) / 0.6) * Math.PI) * 0.58 : 0;
              jet.vaporCone.visible = coneOp > 0.02;
              (jet.vaporCone.material as THREE.ShaderMaterial).uniforms.uOpacity.value = coneOp;
            } else {
              jet.vaporCone.visible = false;
              if (p > 0.55) {
                const spread = (p - 0.55) * 2.2;
                if (j === 1) jx -= spread * 6.5;
                if (j === 2) jx += spread * 6.5;
              }
            }

            jet.group.position.set(jx, jy, jz);
            _showDir.set(j === 1 && p > 0.55 ? -0.25 : j === 2 && p > 0.55 ? 0.25 : -0.05, Math.sin(pitch), -Math.cos(pitch)).normalize();
            _lookTarget.copy(jet.group.position).add(_showDir);
            _matLook.lookAt(jet.group.position, _lookTarget, _upAxis);
            _qLook.setFromRotationMatrix(_matLook);
            _qBank.setFromAxisAngle(_zAxis, bank);
            jet.group.quaternion.copy(_qLook).multiply(_qBank);
            jet.afterburners.visible = true;
            jet.shockMat.uniforms.uTime.value = elapsed + j * 0.19;
            jet.shockMat.uniforms.uThrottle.value = j === 3 && breakT > 0 ? 1.35 : 0.96;

            if (emitRibbon && jz < 64 && jz > -108) {
              spawnShowSmoke(
                jx,
                jy,
                jz + (j === 3 && breakT > 0.4 ? 0.8 : 2.1),
                (Math.random() - 0.5) * 0.6,
                0.28 + (Math.random() - 0.5) * 0.25,
                1.6,
                j === 3 && breakT > 0 ? 0.72 : 0.66,
                2.55,
                2.6,
                colors[j],
              );
            }
          }
        }

        // Wave 3 (9–14s): Staggered Escort VLS Missile Salvo + Amber Hatch Flashes + Golden Flare Pop
        if (st >= 9.0 && st < 14.0) {
          // Hide formation wingmen; keep lead jet sweeping high across sky for flares
          airShowJets[1].group.visible = false;
          airShowJets[2].group.visible = false;
          airShowJets[3].group.visible = false;

          const vlsTimes = [9.1, 9.55, 10.0, 10.45];
          for (let i = 0; i < 4; i++) {
            if (!airShowState.w3MissilesFired[i] && st >= vlsTimes[i]) {
              airShowState.w3MissilesFired[i] = true;
              startSingleLaunch(vlsFlashIds[i], true);
              vlsFlashAges[i] = 0;
            }
          }

          // Lead jet sweeping high port-to-starboard dropping golden countermeasure flares
          const fp = THREE.MathUtils.clamp((st - 9.6) / 4.2, 0, 1);
          const jet0 = airShowJets[0];
          jet0.group.visible = st >= 9.6;
          const fx = THREE.MathUtils.lerp(-48, 42, fp);
          const fy = 22 + Math.sin(fp * Math.PI) * 5.0;
          const fz = THREE.MathUtils.lerp(-18, -32, fp);
          jet0.group.position.set(fx, fy, fz);
          _showDir.set(1.0, Math.cos(fp * Math.PI) * 0.16, -0.15).normalize();
          _lookTarget.copy(jet0.group.position).add(_showDir);
          _matLook.lookAt(jet0.group.position, _lookTarget, _upAxis);
          _qLook.setFromRotationMatrix(_matLook);
          _qBank.setFromAxisAngle(_zAxis, 0.22);
          jet0.group.quaternion.copy(_qLook).multiply(_qBank);
          jet0.afterburners.visible = true;
          jet0.vaporCone.visible = false;
          jet0.shockMat.uniforms.uTime.value = elapsed;
          jet0.shockMat.uniforms.uThrottle.value = 1.05;

          if (st >= 10.5 && st <= 12.8 && airShowState.w3FlaresFired < 12) {
            airShowState.w3FlareTimer += dt;
            if (airShowState.w3FlareTimer >= 0.16) {
              airShowState.w3FlareTimer = 0;
              airShowState.w3FlaresFired++;
              const side = airShowState.w3FlaresFired % 2 === 0 ? 1 : -1;
              spawnShowFlare(
                fx,
                fy - 0.35,
                fz + 0.6,
                side * (2.5 + Math.random() * 2.2) - 1.5,
                -1.8 - Math.random() * 1.4,
                (Math.random() - 0.5) * 3.0,
                2.4,
              );
              if (airShowState.w3FlaresFired === 1 || airShowState.w3FlaresFired === 6) {
                playFlarePopAudio(audioRef.current);
              }
            }
          }
        }

        // Wave 4 (14–18s): Fast Banked Starboard Low Pass with Supersonic Vapor Cone & Reset
        if (st >= 14.0 && st < AIR_SHOW_DURATION) {
          if (!airShowState.w4Audio) {
            airShowState.w4Audio = true;
            playJetFlybyAudio(audioRef.current, 2.5);
          }
          const lp = (st - 14.0) / 4.0;
          const jet0 = airShowJets[0];
          jet0.group.visible = true;
          airShowJets[1].group.visible = false;
          airShowJets[2].group.visible = false;
          airShowJets[3].group.visible = false;

          const px = 17.5 + Math.sin(lp * Math.PI) * -2.2 + Math.max(0, (lp - 0.65) * 20);
          const pz = THREE.MathUtils.lerp(66, -126, Math.min(1, lp * 1.08));
          const climb = Math.max(0, (lp - 0.60) / 0.40);
          const py = 7.4 - Math.sin(Math.min(lp / 0.6, 1) * Math.PI) * 0.9 + Math.pow(climb, 1.5) * 34;
          const pitch = climb > 0 ? Math.min(0.88, climb * 1.15) : -0.02;
          const bank = -0.68 + climb * 0.55;

          jet0.group.position.set(px, py, pz);
          _showDir.set(climb * 0.35, Math.sin(pitch), -Math.cos(pitch)).normalize();
          _lookTarget.copy(jet0.group.position).add(_showDir);
          _matLook.lookAt(jet0.group.position, _lookTarget, _upAxis);
          _qLook.setFromRotationMatrix(_matLook);
          _qBank.setFromAxisAngle(_zAxis, bank);
          jet0.group.quaternion.copy(_qLook).multiply(_qBank);
          jet0.afterburners.visible = true;
          jet0.shockMat.uniforms.uTime.value = elapsed;
          jet0.shockMat.uniforms.uThrottle.value = 1.38;

          const coneFlash = lp > 0.24 && lp < 0.62 ? Math.sin(((lp - 0.24) / 0.38) * Math.PI) * 0.78 : 0;
          jet0.vaporCone.visible = coneFlash > 0.02;
          (jet0.vaporCone.material as THREE.ShaderMaterial).uniforms.uOpacity.value = coneFlash;

          if (!airShowState.w4ShakeDone && lp >= 0.34) {
            airShowState.w4ShakeDone = true;
            airShowShakeAmp = Math.max(airShowShakeAmp, 0.24);
          }

          airShowState.w4SmokeTimer += dt;
          if (airShowState.w4SmokeTimer >= 0.048 && pz < 58 && pz > -104) {
            airShowState.w4SmokeTimer = 0;
            spawnShowSmoke(px, py, pz + 2.0, 0.3, 0.2, 1.8, 0.55, 1.65, 2.4, 0xf8fafc);
          }
        }

        if (st >= AIR_SHOW_DURATION) {
          finishAirShow();
        }
      }

      // Update Pooled Tri-Color Smoke Ribbon InstancedMesh (only when puffs active -> zero idle work!)
      if (showSmokeActiveCount > 0 && dt > 0) {
        for (let i = 0; i < SHOW_SMOKE_COUNT; i++) {
          const p = showSmokePool[i];
          if (!p.active) continue;
          p.age += dt;
          if (p.age >= p.life) {
            p.active = false;
            showSmokeActiveCount--;
            showSmokeMesh.setMatrixAt(i, _showHiddenMat);
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          const lf = p.age / p.life;
          // Billow smoothly up then taper cleanly down to zero radius (no pop!)
          const env = lf < 0.22 ? lf / 0.22 : Math.pow(1 - (lf - 0.22) / 0.78, 1.15);
          const sc = (p.baseScale + lf * p.growRate) * env;
          _showPos.set(p.x, p.y, p.z);
          _showScale.set(sc, sc * 0.86, sc * 1.18);
          _showQuat.identity();
          _showMat.compose(_showPos, _showQuat, _showScale);
          showSmokeMesh.setMatrixAt(i, _showMat);
        }
        showSmokeMesh.instanceMatrix.needsUpdate = true;
      }

      // Update Pooled Golden Countermeasure Flares InstancedMesh
      if (showFlareActiveCount > 0 && dt > 0) {
        for (let i = 0; i < SHOW_FLARE_COUNT; i++) {
          const f = showFlarePool[i];
          if (!f.active) continue;
          f.age += dt;
          if (f.age >= f.life || f.y < 1.2) {
            f.active = false;
            showFlareActiveCount--;
            showFlareMesh.setMatrixAt(i, _showHiddenMat);
            continue;
          }
          f.vy -= 5.2 * dt; // Gravity drop
          f.vx *= 1 - Math.min(0.9, dt * 1.1);
          f.vz *= 1 - Math.min(0.9, dt * 1.1);
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.z += f.vz * dt;
          const lf = f.age / f.life;
          const sc = (1 - lf * 0.72) * (0.9 + Math.sin(elapsed * 42 + i) * 0.2);
          _showPos.set(f.x, f.y, f.z);
          _showScale.setScalar(Math.max(0.01, sc));
          _showQuat.identity();
          _showMat.compose(_showPos, _showQuat, _showScale);
          showFlareMesh.setMatrixAt(i, _showMat);

          // Tiny glowing smoke trail spark behind each falling flare (world-space)
          if (canEmitPuff && Math.random() < 0.65) {
            particles.emit(
              f.x,
              f.y,
              fleetZ + f.z,
              (Math.random() - 0.5) * 0.5,
              0.4,
              0.8,
              1.6,
              0.9,
              1.0,
              0.82,
              0.48,
            );
          }
        }
        showFlareMesh.instanceMatrix.needsUpdate = true;
      }

      // Update Pooled VLS Amber Hatch Flash Spheres
      let vlsDirty = false;
      for (let i = 0; i < 4; i++) {
        if (vlsFlashAges[i] < 0) continue;
        vlsDirty = true;
        vlsFlashAges[i] += dt;
        const age = vlsFlashAges[i];
        if (age >= 0.75) {
          vlsFlashAges[i] = -1;
          vlsFlashMesh.setMatrixAt(i, _showHiddenMat);
          continue;
        }
        const rt = tabRuntimes.find((r) => r.spec.id === vlsFlashIds[i]);
        if (!rt) continue;
        const lf = age / 0.75;
        const flashScale = Math.sin(Math.min(lf * 2.2, 1) * Math.PI * 0.5) * (1 - lf) * 2.9;
        rt.anchorObj.getWorldPosition(_showPos);
        _showPos.z -= fleetZ; // convert back to fleetRoot local space
        _showPos.y += 0.55;
        _showScale.setScalar(Math.max(0.01, flashScale));
        _showQuat.identity();
        _showMat.compose(_showPos, _showQuat, _showScale);
        vlsFlashMesh.setMatrixAt(i, _showMat);
      }
      if (vlsDirty) vlsFlashMesh.instanceMatrix.needsUpdate = true;

      // Remove prior frame's micro-shake offset before OrbitControls reads camera position
      if (prevShakeX !== 0 || prevShakeY !== 0) {
        camera.position.x -= prevShakeX;
        camera.position.y -= prevShakeY;
        prevShakeX = 0;
        prevShakeY = 0;
      }

      // First-Person Camera Attachment (zero allocations, pooled vectors) or OrbitControls
      const activeFpv = fpvModeRef.current;
      let launchHudOverride = false;
      let launchHdg = 0;
      let launchPitch = 0;
      let launchRoll = 0;
      let launchSpd = 0;
      let launchAlt = 65;
      let heloHudOverride = false;
      let heloHdg = 0;
      let heloPitch = 0;
      let heloRoll = 0;
      let heloSpd = 0;
      let heloRalt = 0;
      let heloTrq = 74;
      let heloNr = 100;
      let heloPhase = 'PATROL';
      let heloCollectivePulse = 0;

      if (activeFpv === 'jetPilot') {
        if (jetLaunchActive) {
          jetLaunchElapsed += camDt;
          const lt = jetLaunchElapsed;

          if (lt < 1.2) {
            // Phase 1: Crisp 1.2s hold-back spool on Catapult 1 looking down an unobstructed deck
            if (!jetLaunchAudioPlayed && lt >= 0.15) {
              jetLaunchAudioPlayed = true;
              playJetLaunchAudio(audioRef.current);
            }
            const spool = Math.min(1, lt / 1.2);
            const vib = spool * spool * 0.014;
            _fpvPos.set(-3.2 + (Math.random() - 0.5) * vib, DECK_TOP_Y + 1.56 + (Math.random() - 0.5) * vib, -10.5);
            _fpvLook.set(-2.2, DECK_TOP_Y + 1.4, -52.0);
            carrier.group.localToWorld(_fpvPos);
            carrier.group.localToWorld(_fpvLook);
            _fpvUp.set(0, 1, 0).applyQuaternion(carrier.group.quaternion);
            _matCamLook.lookAt(_fpvPos, _fpvLook, _fpvUp);
            _qCamGoal.setFromRotationMatrix(_matCamLook);
            camera.position.copy(_fpvPos);
            camera.quaternion.copy(_qCamGoal);

            launchHudOverride = true;
            launchHdg = (360 + (carrierYaw * 180) / Math.PI) % 360;
            launchPitch = 1.5;
            launchRoll = 0;
            launchSpd = spool * 28;
            launchAlt = 65;

            // Emit white catapult steam wisps drifting along both sides of the track
            jetLaunchSteamTimer += camDt;
            if (jetLaunchSteamTimer >= 0.12) {
              jetLaunchSteamTimer = 0;
              _showSmokePos.set(-3.2 + (Math.random() > 0.5 ? 2.0 : -2.0), DECK_TOP_Y + 0.5, -18 - Math.random() * 10);
              carrier.group.localToWorld(_showSmokePos);
              spawnWorldPuff(_showSmokePos.x, _showSmokePos.y, _showSmokePos.z, 0, 1.3, 1.8, 2.1, 0.85, 2.8, 0.44, 0xf8fafc);
            }
          } else if (lt < 2.55) {
            // Phase 2: Fast, punchy catapult acceleration straight down Cat 1 (28 -> 170 kts)
            const cp = (lt - 1.2) / 1.35;
            const eased = Math.pow(cp, 1.85);
            const lz = THREE.MathUtils.lerp(-10.5, -34.5, eased);
            const bowRot = cp > 0.72 ? THREE.MathUtils.smoothstep((cp - 0.72) / 0.28, 0, 1) : 0;
            const vib = 0.02 * (1 - cp * 0.45);
            _fpvPos.set(-3.2 + (Math.random() - 0.5) * vib, DECK_TOP_Y + 1.56 + (Math.random() - 0.5) * vib + bowRot * 0.35, lz);
            _fpvLook.set(-2.6, DECK_TOP_Y + 1.55 + bowRot * 7.5, lz - 42.0);
            carrier.group.localToWorld(_fpvPos);
            carrier.group.localToWorld(_fpvLook);
            _fpvUp.set(0, 1, 0).applyQuaternion(carrier.group.quaternion);
            _matCamLook.lookAt(_fpvPos, _fpvLook, _fpvUp);
            _qCamGoal.setFromRotationMatrix(_matCamLook);
            camera.position.copy(_fpvPos);
            camera.quaternion.copy(_qCamGoal);

            launchHudOverride = true;
            launchHdg = (360 + (carrierYaw * 180) / Math.PI) % 360;
            launchPitch = 2 + bowRot * 12;
            launchRoll = Math.sin(lt * 22) * 1.1;
            launchSpd = THREE.MathUtils.lerp(28, 170, cp);
            launchAlt = 65 + Math.round(bowRot * 38);

            jetLaunchSteamTimer += camDt;
            if (jetLaunchSteamTimer >= 0.07) {
              jetLaunchSteamTimer = 0;
              _showSmokePos.set(-3.2 + (Math.random() - 0.5) * 1.6, DECK_TOP_Y + 0.42, lz - 2.6);
              carrier.group.localToWorld(_showSmokePos);
              spawnWorldPuff(_showSmokePos.x, _showSmokePos.y, _showSmokePos.z, 0, 1.3, 3.0, 2.2, 0.72, 3.0, 0.48, 0xf8fafc);
            }
          } else if (lt < 7.2) {
            // Phase 3: Clean bow-liftoff pitch + graceful banked clearing turn around forward axis (zero horizon snap)
            const p = (lt - 2.55) / 4.65;
            const bankIn = THREE.MathUtils.smoothstep(Math.min(Math.max((p - 0.14) / 0.36, 0), 1), 0, 1);
            const bankOut = THREE.MathUtils.smoothstep(Math.min(Math.max((p - 0.72) / 0.28, 0), 1), 0, 1);
            const bankRamp = bankIn * (1 - bankOut * 0.45);
            const turnRamp = THREE.MathUtils.smoothstep(Math.min(Math.max((p - 0.16) / 0.68, 0), 1), 0, 1);

            const lx = -3.2 + Math.pow(p, 1.45) * 30;
            const ly = DECK_TOP_Y + 1.91 + Math.pow(p, 1.1) * 29.0;
            const lz = -34.5 - Math.sin(p * Math.PI * 0.62) * 56;
            const lookX = lx - 15 * turnRamp;
            const lookY = ly + THREE.MathUtils.lerp(16, -6.5, turnRamp);
            const lookZ = lz - 36 + turnRamp * 26;

            _fpvPos.set(lx, ly, lz);
            _fpvLook.set(lookX, lookY, lookZ);
            carrier.group.localToWorld(_fpvPos);
            carrier.group.localToWorld(_fpvLook);
            // Roll cleanly around the live forward flight vector so the horizon never snaps!
            _fpvForward.subVectors(_fpvLook, _fpvPos).normalize();
            _fpvUp.set(0, 1, 0).applyQuaternion(carrier.group.quaternion);
            _qBank.setFromAxisAngle(_fpvForward, bankRamp * 0.52);
            _fpvUp.applyQuaternion(_qBank);
            _matCamLook.lookAt(_fpvPos, _fpvLook, _fpvUp);
            _qCamGoal.setFromRotationMatrix(_matCamLook);
            camera.position.copy(_fpvPos);
            camera.quaternion.copy(_qCamGoal);

            launchHudOverride = true;
            launchHdg = (360 + (carrierYaw * 180) / Math.PI - turnRamp * 46) % 360;
            launchPitch = THREE.MathUtils.lerp(20, 5, turnRamp);
            launchRoll = -bankRamp * 30;
            launchSpd = THREE.MathUtils.lerp(170, 345, p);
            launchAlt = Math.round(ly * 115);
          } else if (lt < 9.0) {
            // Phase 4: True position lerp + quaternion slerp directly into orbiting capJet (zero horizon snap!)
            if (!jetLaunchBlendCaptured) {
              jetLaunchBlendCaptured = true;
              _launchBlendStartPos.copy(camera.position);
              _launchBlendStartQuat.copy(camera.quaternion);
            }
            const blend = THREE.MathUtils.smoothstep((lt - 7.2) / 1.8, 0, 1);
            _fpvPos.set(0, 1.38, -1.78);
            _fpvLook.set(0, 1.24, -40.0);
            capJet.group.localToWorld(_fpvPos);
            capJet.group.localToWorld(_fpvLook);
            _fpvUp.set(0, 1, 0).applyQuaternion(capJet.group.quaternion);
            _matCamLook.lookAt(_fpvPos, _fpvLook, _fpvUp);
            _qCamGoal.setFromRotationMatrix(_matCamLook);
            camera.position.lerpVectors(_launchBlendStartPos, _fpvPos, blend);
            camera.quaternion.slerpQuaternions(_launchBlendStartQuat, _qCamGoal, blend);
          } else {
            jetLaunchActive = false;
            jetLaunchBlendCaptured = false;
            _fpvPos.set(0, 1.38, -1.78);
            _fpvLook.set(0, 1.24, -40.0);
            capJet.group.localToWorld(_fpvPos);
            capJet.group.localToWorld(_fpvLook);
            _fpvUp.set(0, 1, 0).applyQuaternion(capJet.group.quaternion);
            _matCamLook.lookAt(_fpvPos, _fpvLook, _fpvUp);
            _qCamGoal.setFromRotationMatrix(_matCamLook);
            camera.position.copy(_fpvPos);
            camera.quaternion.copy(_qCamGoal);
          }
        } else {
          _fpvPos.set(0, 1.38, -1.78);
          _fpvLook.set(0, 1.24, -40.0);
          capJet.group.localToWorld(_fpvPos);
          capJet.group.localToWorld(_fpvLook);
          _fpvUp.set(0, 1, 0).applyQuaternion(capJet.group.quaternion);
          _matCamLook.lookAt(_fpvPos, _fpvLook, _fpvUp);
          _qCamGoal.setFromRotationMatrix(_matCamLook);
          camera.position.copy(_fpvPos);
          camera.quaternion.copy(_qCamGoal);
        }
      } else if (activeFpv === 'heloPilot') {
        if (heloTakeoffActive) {
          heloTakeoffElapsed += camDt;
          const ht = heloTakeoffElapsed;

          if (ht < 1.85) {
            // Phase 1: Ground/deck-level pad spool-up across arresting wires, parked jets, fire truck & deck crew
            if (!heloAudioPlayed && ht >= 0.14) {
              heloAudioPlayed = true;
              playHelicopterAudio(audioRef.current);
            }
            const spool = Math.min(1, ht / 1.85);
            const spoolEase = THREE.MathUtils.smoothstep(spool, 0, 1);
            const vibAmt = (0.004 + spoolEase * 0.011) * (1 - 0.15 * Math.sin(ht * 9.0));
            const vx = Math.sin(ht * 58.0) * vibAmt;
            const vy = Math.cos(ht * 71.0) * vibAmt * 0.72;
            const lx = -1.2 + vx;
            const ly = DECK_TOP_Y + 0.98 + vy;
            const lz = 11.4;
            _fpvPos.set(lx, ly, lz);
            _fpvLook.set(-1.6, DECK_TOP_Y + 0.65 + spoolEase * 0.35, -24.0);
            carrier.group.localToWorld(_fpvPos);
            carrier.group.localToWorld(_fpvLook);
            _fpvUp.set(0, 1, 0).applyQuaternion(carrier.group.quaternion);
            _matCamLook.lookAt(_fpvPos, _fpvLook, _fpvUp);
            _qCamGoal.setFromRotationMatrix(_matCamLook);
            camera.position.copy(_fpvPos);
            camera.quaternion.copy(_qCamGoal);

            heloHudOverride = true;
            heloHdg = (358 + (carrierYaw * 180) / Math.PI) % 360;
            heloPitch = 0.8 + spoolEase * 1.6;
            heloRoll = Math.sin(ht * 24.0) * spoolEase * 0.6;
            heloSpd = 0;
            heloRalt = Math.round(spoolEase * 2);
            heloTrq = Math.round(24 + spoolEase * 62);
            heloNr = Math.round(36 + spoolEase * 64);
            heloPhase = 'DECK SPOOL';
            heloCollectivePulse = spoolEase * 0.3;
            heloLiveX = lx;
            heloLiveZ = lz;
            heloLiveHdgRad = carrierYaw;

            // Emit light pooled radial rotor-wash dust/spray skimming out across the flight deck
            heloWashTimer += camDt;
            if (heloWashTimer >= 0.14 && spool > 0.22) {
              heloWashTimer = 0;
              const ringAng = ht * 7.8 + Math.random() * 1.2;
              const wx = lx + Math.cos(ringAng) * 2.2;
              const wz = lz + Math.sin(ringAng) * 2.2 - 3.6;
              _showSmokePos.set(wx, DECK_TOP_Y + 0.22, wz);
              carrier.group.localToWorld(_showSmokePos);
              spawnHeloWash(
                _showSmokePos.x,
                _showSmokePos.y,
                _showSmokePos.z,
                Math.cos(ringAng) * 3.8,
                0.35 + Math.random() * 0.3,
                Math.sin(ringAng) * 3.2 - 1.2,
                1.35 + spool * 0.65,
                0.78,
                0.18 + spool * 0.12,
                0xe6f0f7,
              );
            }
          } else if (ht < 3.45) {
            // Phase 2: Smooth vertical hover liftoff clear of parked aircraft & crew
            const hp = (ht - 1.85) / 1.6;
            const hEase = THREE.MathUtils.smoothstep(hp, 0, 1);
            const lx = THREE.MathUtils.lerp(-1.2, -2.8, hEase);
            const ly = THREE.MathUtils.lerp(DECK_TOP_Y + 0.98, DECK_TOP_Y + 7.2, hEase);
            const lz = THREE.MathUtils.lerp(11.4, 9.2, hEase);
            const vibAmt = (1 - hEase * 0.65) * 0.008;
            _fpvPos.set(lx + Math.sin(ht * 50.0) * vibAmt, ly + Math.cos(ht * 63.0) * vibAmt * 0.5, lz);
            _fpvLook.set(lx - 0.6, ly - 1.2 - hEase * 2.2, lz - 34.0);
            carrier.group.localToWorld(_fpvPos);
            carrier.group.localToWorld(_fpvLook);
            _fpvUp.set(0, 1, 0).applyQuaternion(carrier.group.quaternion);
            _qBank.setFromAxisAngle(_fpvForward.subVectors(_fpvLook, _fpvPos).normalize(), -hEase * 0.04);
            _fpvUp.applyQuaternion(_qBank);
            _matCamLook.lookAt(_fpvPos, _fpvLook, _fpvUp);
            _qCamGoal.setFromRotationMatrix(_matCamLook);
            camera.position.copy(_fpvPos);
            camera.quaternion.copy(_qCamGoal);

            heloHudOverride = true;
            heloHdg = (356 + (carrierYaw * 180) / Math.PI) % 360;
            heloPitch = THREE.MathUtils.lerp(2.4, -2.2, hEase);
            heloRoll = -hEase * 2.5;
            heloSpd = Math.round(hEase * 14);
            heloRalt = Math.round(2 + hEase * 102);
            heloTrq = Math.round(86 + Math.sin(hp * Math.PI) * 9);
            heloNr = 100;
            heloPhase = 'HOVER';
            heloCollectivePulse = 0.3 + hEase * 0.7;
            heloLiveX = lx;
            heloLiveZ = lz;
            heloLiveHdgRad = carrierYaw;

            // Fading downwash spray ring across the deck below as altitude builds
            heloWashTimer += camDt;
            if (heloWashTimer >= 0.16 && hp < 0.78) {
              heloWashTimer = 0;
              const ringAng = ht * 9.2;
              const rDist = 2.4 + hp * 2.2;
              _showSmokePos.set(lx + Math.cos(ringAng) * rDist, DECK_TOP_Y + 0.25, lz + Math.sin(ringAng) * rDist - 2.4);
              carrier.group.localToWorld(_showSmokePos);
              spawnHeloWash(
                _showSmokePos.x,
                _showSmokePos.y,
                _showSmokePos.z,
                Math.cos(ringAng) * 4.5,
                0.28,
                Math.sin(ringAng) * 3.8,
                1.8 + hp * 0.9,
                0.82,
                (1 - hp) * 0.24,
                0xdff0fa,
              );
            }
          } else if (ht < 6.2) {
            // Phase 3: Clear the deck edge with a crisp nose-down transition & gentle port banking turn
            const dp = (ht - 3.45) / 2.75;
            const dEase = THREE.MathUtils.smoothstep(dp, 0, 1);
            const noseDown = Math.sin(dp * Math.PI) * 1.0 + dEase * 0.25;
            const lx = THREE.MathUtils.lerp(-2.8, -26.5, Math.pow(dp, 1.15));
            const ly = THREE.MathUtils.lerp(DECK_TOP_Y + 7.2, 16.0, dEase);
            const lz = THREE.MathUtils.lerp(9.2, -16.5, dEase);
            const lookX = lx + THREE.MathUtils.lerp(-3.5, 16.0, dEase);
            const lookY = ly - 3.4 - noseDown * 3.6;
            const lookZ = lz - 34.0 + dEase * 8.0;

            _fpvPos.set(lx, ly, lz);
            _fpvLook.set(lookX, lookY, lookZ);
            carrier.group.localToWorld(_fpvPos);
            carrier.group.localToWorld(_fpvLook);
            _fpvForward.subVectors(_fpvLook, _fpvPos).normalize();
            _fpvUp.set(0, 1, 0).applyQuaternion(carrier.group.quaternion);
            const bankAngle = Math.sin(dp * Math.PI) * 0.24;
            _qBank.setFromAxisAngle(_fpvForward, bankAngle);
            _fpvUp.applyQuaternion(_qBank);
            _matCamLook.lookAt(_fpvPos, _fpvLook, _fpvUp);
            _qCamGoal.setFromRotationMatrix(_matCamLook);
            camera.position.copy(_fpvPos);
            camera.quaternion.copy(_qCamGoal);

            heloHudOverride = true;
            heloHdg = (356 - dEase * 48 + (carrierYaw * 180) / Math.PI) % 360;
            heloPitch = THREE.MathUtils.lerp(-2.2, -10.5, Math.sin(Math.min(1, dp * 1.35) * Math.PI * 0.5));
            heloRoll = bankAngle * 57.2958;
            heloSpd = Math.round(THREE.MathUtils.lerp(14, 78, dp));
            heloRalt = Math.round(ly * 14);
            heloTrq = Math.round(THREE.MathUtils.lerp(88, 76, dEase));
            heloNr = 100;
            heloPhase = 'DEPART';
            heloCollectivePulse = THREE.MathUtils.lerp(1.0, 0.55, dEase);
            heloLiveX = lx;
            heloLiveZ = lz;
            heloLiveHdgRad = Math.atan2(_fpvForward.x, -_fpvForward.z);
          } else if (ht < 8.2) {
            // Phase 4: Seamless lerp + quaternion slerp into orbiting patrolHelo over the strike group
            if (!heloBlendCaptured) {
              heloBlendCaptured = true;
              _launchBlendStartPos.copy(camera.position);
              _launchBlendStartQuat.copy(camera.quaternion);
            }
            const blend = THREE.MathUtils.smoothstep((ht - 6.2) / 2.0, 0, 1);
            _fpvPos.set(0.0, 0.96, -2.42);
            _fpvLook.set(-1.5, -3.2, -28.0);
            patrolHelo.group.localToWorld(_fpvPos);
            patrolHelo.group.localToWorld(_fpvLook);
            _fpvUp.set(0, 1, 0).applyQuaternion(patrolHelo.group.quaternion);
            _matCamLook.lookAt(_fpvPos, _fpvLook, _fpvUp);
            _qCamGoal.setFromRotationMatrix(_matCamLook);
            camera.position.lerpVectors(_launchBlendStartPos, _fpvPos, blend);
            camera.quaternion.slerpQuaternions(_launchBlendStartQuat, _qCamGoal, blend);
            heloLiveX = camera.position.x;
            heloLiveZ = camera.position.z - fleetZ;
            heloPhase = 'PATROL';
            heloCollectivePulse = THREE.MathUtils.lerp(0.55, 0.0, blend);
          } else {
            heloTakeoffActive = false;
            heloBlendCaptured = false;
            clearHeloWash();
            _fpvPos.set(0.0, 0.96, -2.42);
            _fpvLook.set(-1.5, -3.2, -28.0);
            patrolHelo.group.localToWorld(_fpvPos);
            patrolHelo.group.localToWorld(_fpvLook);
            _fpvUp.set(0, 1, 0).applyQuaternion(patrolHelo.group.quaternion);
            _matCamLook.lookAt(_fpvPos, _fpvLook, _fpvUp);
            _qCamGoal.setFromRotationMatrix(_matCamLook);
            camera.position.copy(_fpvPos);
            camera.quaternion.copy(_qCamGoal);
          }
        } else {
          // Steady centered panoramic naval rotorcraft patrol over carrier (left) & escorts (right)
          _fpvPos.set(0.0, 0.96, -2.42);
          _fpvLook.set(-1.5, -3.2, -28.0);
          patrolHelo.group.localToWorld(_fpvPos);
          patrolHelo.group.localToWorld(_fpvLook);
          _fpvUp.set(0, 1, 0).applyQuaternion(patrolHelo.group.quaternion);
          _matCamLook.lookAt(_fpvPos, _fpvLook, _fpvUp);
          _qCamGoal.setFromRotationMatrix(_matCamLook);
          camera.position.copy(_fpvPos);
          camera.quaternion.copy(_qCamGoal);
        }
      } else if (activeFpv === 'carrierCaptain') {
        if (bridgeEntryTimer > 0) bridgeEntryTimer = Math.max(0, bridgeEntryTimer - camDt);
        const bCue = THREE.MathUtils.smoothstep(bridgeEntryTimer / 1.65, 0, 1);
        // Clear forward, port, and above island bridgeTier, redNav HDR beacon, and yellow knuckle-boom crane
        _fpvPos.set(3.85, 11.75 + bCue * 0.06, 4.45 - bCue * 0.16);
        _fpvLook.set(-1.6, 5.4, -26.0);
        carrier.group.localToWorld(_fpvPos);
        carrier.group.localToWorld(_fpvLook);
        _fpvForward.subVectors(_fpvLook, _fpvPos).normalize();
        _fpvUp.set(0, 1, 0).applyQuaternion(carrier.group.quaternion);
        _qBank.setFromAxisAngle(_fpvForward, Math.sin(elapsed * 0.55) * 0.012);
        _fpvUp.applyQuaternion(_qBank);
        _matCamLook.lookAt(_fpvPos, _fpvLook, _fpvUp);
        _qCamGoal.setFromRotationMatrix(_matCamLook);
        bridgeLookYaw = THREE.MathUtils.damp(bridgeLookYaw, bridgeLookYawTarget, 8.5, camDt);
        bridgeLookPitch = THREE.MathUtils.damp(bridgeLookPitch, bridgeLookPitchTarget, 8.5, camDt);
        _qBridgeLook.setFromEuler(_bridgeEuler.set(bridgeLookPitch, bridgeLookYaw, 0, 'YXZ'));
        _qCamGoal.multiply(_qBridgeLook);
        camera.position.copy(_fpvPos);
        camera.quaternion.copy(_qCamGoal);
        // Anchor physical 3-way wrap-around bridge bay firmly to the ship while the captain looks around
        cockpitCabins.bridgeCabin.quaternion.copy(_qBridgeLook).invert();
      } else {
        controls.update();
        // Hard waterline & target guardrails so users never clip underwater
        if (controls.target.y < 0.5) controls.target.y = 0.5;
        if (camera.position.y < 2.4) camera.position.y = 2.4;
        // Brief decaying camera micro-shake during Air Show bow-clear & low-pass moments
        if (airShowShakeAmp > 0.004) {
          prevShakeX = (Math.random() - 0.5) * airShowShakeAmp * 2;
          prevShakeY = (Math.random() - 0.5) * airShowShakeAmp * 1.6;
          camera.position.x += prevShakeX;
          camera.position.y += prevShakeY;
          airShowShakeAmp = Math.max(0, airShowShakeAmp - camDt * 0.42);
        } else {
          airShowShakeAmp = 0;
        }
      }

      // Write live PPI radar contacts & HUD telemetry in-place (zero React setState, zero GC)
      const tel = fpvTelemetryRef.current?.current;
      if (tel) {
        tel.carrierHeadingRad = carrierYaw;
        const cArr = tel.contacts;
        if (cArr.length >= 13) {
          cArr[0].x = carrier.group.position.x; cArr[0].z = carrier.group.position.z; cArr[0].heading = carrierYaw;
          cArr[1].x = ddX; cArr[1].z = ddZ; cArr[1].heading = ddYaw;
          cArr[2].x = crX; cArr[2].z = crZ; cArr[2].heading = crYaw;
          cArr[3].x = supX; cArr[3].z = supZ; cArr[3].heading = supYaw;
          cArr[4].x = subX; cArr[4].z = subZ; cArr[4].heading = subYaw;
          cArr[5].x = f1x; cArr[5].z = f1z; cArr[5].heading = f1Yaw;
          cArr[6].x = f2x; cArr[6].z = f2z; cArr[6].heading = f2Yaw;
          cArr[7].x = capJet.group.position.x; cArr[7].z = capJet.group.position.z;
          _fpvForward.set(0, 0, -1).applyQuaternion(capJet.group.quaternion);
          cArr[7].heading = Math.atan2(_fpvForward.x, -_fpvForward.z);
          cArr[8].x = wingmanJet.group.position.x; cArr[8].z = wingmanJet.group.position.z;
          _fpvForward.set(0, 0, -1).applyQuaternion(wingmanJet.group.quaternion);
          cArr[8].heading = Math.atan2(_fpvForward.x, -_fpvForward.z);
          cArr[9].x = airHawkeye.group.position.x; cArr[9].z = airHawkeye.group.position.z;
          _fpvForward.set(0, 0, -1).applyQuaternion(airHawkeye.group.quaternion);
          cArr[9].heading = Math.atan2(_fpvForward.x, -_fpvForward.z);
          if (activeFpv === 'heloPilot' && heloTakeoffActive) {
            cArr[10].x = heloLiveX;
            cArr[10].z = heloLiveZ;
            cArr[10].heading = heloLiveHdgRad;
          } else {
            cArr[10].x = patrolHelo.group.position.x;
            cArr[10].z = patrolHelo.group.position.z;
          }
          cArr[11].x = aswHoverHelo.group.position.x; cArr[11].z = aswHoverHelo.group.position.z;
          cArr[12].x = vertrepHelo.group.position.x; cArr[12].z = vertrepHelo.group.position.z;
        }
        const h = tel.hud;
        h.mode = activeFpv;
        if (activeFpv === 'jetPilot') {
          if (launchHudOverride) {
            h.headingDeg = launchHdg;
            h.pitchDeg = launchPitch;
            h.rollDeg = launchRoll;
            h.airspeedKts = launchSpd;
            h.altitudeFt = launchAlt;
          } else {
            _fpvForward.set(0, 0, -1).applyQuaternion(capJet.group.quaternion).normalize();
            _fpvRight.set(1, 0, 0).applyQuaternion(capJet.group.quaternion);
            _fpvUp.set(0, 1, 0).applyQuaternion(capJet.group.quaternion);
            h.headingDeg = ((Math.atan2(_fpvForward.x, -_fpvForward.z) * 180) / Math.PI + 360) % 360;
            h.pitchDeg = THREE.MathUtils.clamp((Math.asin(THREE.MathUtils.clamp(_fpvForward.y, -1, 1)) * 180) / Math.PI, -45, 45);
            h.rollDeg = THREE.MathUtils.clamp((Math.atan2(_fpvRight.y, _fpvUp.y) * 180) / Math.PI, -65, 65);
            h.airspeedKts = 365 + Math.sin(elapsed * 0.5) * 18 + Math.abs(capBank) * 42;
            h.altitudeFt = Math.round(capSafeY * 145);
          }
        } else if (activeFpv === 'heloPilot') {
          if (heloHudOverride) {
            h.headingDeg = (heloHdg + 360) % 360;
            h.pitchDeg = heloPitch;
            h.rollDeg = heloRoll;
            h.radarAltFt = heloRalt;
            h.airspeedKts = heloSpd;
            h.torquePct = heloTrq;
            h.rotorNrPct = heloNr;
            h.phaseLabel = heloPhase;
          } else {
            _fpvForward.set(0, 0, -1).applyQuaternion(patrolHelo.group.quaternion).normalize();
            _fpvRight.set(1, 0, 0).applyQuaternion(patrolHelo.group.quaternion);
            _fpvUp.set(0, 1, 0).applyQuaternion(patrolHelo.group.quaternion);
            h.headingDeg = ((Math.atan2(_fpvForward.x, -_fpvForward.z) * 180) / Math.PI + 360) % 360;
            h.pitchDeg = THREE.MathUtils.clamp((Math.asin(THREE.MathUtils.clamp(_fpvForward.y, -1, 1)) * 180) / Math.PI, -30, 30);
            h.rollDeg = THREE.MathUtils.clamp((Math.atan2(_fpvRight.y, _fpvUp.y) * 180) / Math.PI, -45, 45);
            h.radarAltFt = Math.round(hy * 14);
            h.airspeedKts = 92 + Math.cos(elapsed * 0.7) * 6;
            h.torquePct = Math.round(74 + Math.sin(elapsed * 1.4) * 5);
            h.rotorNrPct = 100;
            h.phaseLabel = 'PATROL';
          }
        } else if (activeFpv === 'carrierCaptain') {
          h.fleetSpeedKts = 22.4 + Math.sin(elapsed * 0.28) * 0.6;
          h.fleetCourseDeg = (360 + (carrierYaw * 180) / Math.PI) % 360;
          h.windOverDeckKts = 28.5 + Math.sin(elapsed * 0.45) * 1.8;
          h.pitchDeg = (carrier.group.rotation.x * 180) / Math.PI;
          h.rollDeg = (carrier.group.rotation.z * 180) / Math.PI;
        }
        // Drive continuous FPV turbine/rotor audio phases (no allocations, early-return if muted)
        if (activeFpv === 'jetPilot') {
          if (jetLaunchActive) {
            if (jetLaunchElapsed < 1.2) updateJetAudioPhase('spool', h.airspeedKts);
            else if (jetLaunchElapsed < 2.55) updateJetAudioPhase('catapult', h.airspeedKts);
            else if (jetLaunchElapsed < 9.0) updateJetAudioPhase('climb', h.airspeedKts);
            else updateJetAudioPhase('cruise', h.airspeedKts);
          } else {
            updateJetAudioPhase('cruise', h.airspeedKts);
          }
        } else if (activeFpv === 'heloPilot') {
          if (heloTakeoffActive) {
            if (heloTakeoffElapsed < 1.85) updateHeloAudioPhase('spool', h.rotorNrPct);
            else if (heloTakeoffElapsed < 3.45) updateHeloAudioPhase('hover', 100);
            else if (heloTakeoffElapsed < 6.2) updateHeloAudioPhase('depart', 100);
            else updateHeloAudioPhase('patrol', 100);
          } else {
            updateHeloAudioPhase('patrol', 100);
          }
        }
        // Update active physical 3D cabin hardware kinematics + throttled ~13.3 Hz CanvasTexture screens
        const entryPulse =
          activeFpv === 'heloPilot'
            ? heloCollectivePulse
            : activeFpv === 'carrierCaptain'
              ? THREE.MathUtils.smoothstep(bridgeEntryTimer / 1.65, 0, 1)
              : 0;
        cockpitCabins.update(activeFpv, h, elapsed, camDt, entryPulse);
      }

      if (composer && useComposer && !liteGraphicsRef.current) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      if (frameCount === 1) {
        setCanvasVisible(true);
      }

      // Update compact translucent glassmorphic pins with carrier-deck avoidance & DOM caching
      const cw = container.clientWidth || window.innerWidth;
      const ch = container.clientHeight || window.innerHeight;
      const isNarrow = cw < 1024;
      const isPhone = cw < 768;
      const padX = isPhone ? 48 : isNarrow ? 56 : 64;
      const minY = isPhone ? 116 : isNarrow ? 76 : 78;
      const maxY = isPhone ? ch - 114 : isNarrow ? ch - 108 : ch - 94;
      const gapX = isPhone ? 86 : isNarrow ? 88 : 102;
      const gapY = isPhone ? 27 : isNarrow ? 26 : 28;
      const placed: { x: number; y: number }[] = [];

      const popoverOpen = suppressPinsRef.current;
      const hideMobilePinsForOverlay = isPhone && (activeTabRef.current !== null || popoverOpen);
      const hidePinsForCockpit = activeFpv !== 'none';
      if (!showLabelsRef.current || hideMobilePinsForOverlay || hidePinsForCockpit || airShowActiveRef.current || anyActiveLaunch) {
        for (const rt of tabRuntimes) {
          const prev = labelCache.get(rt.spec.id);
          if (!prev || prev.op !== '0') {
            const el = labelRefs.current[rt.spec.id];
            if (el) {
              el.style.opacity = '0';
              el.style.visibility = 'hidden';
              el.style.pointerEvents = 'none';
            }
            labelCache.set(rt.spec.id, { x: -999, y: -999, op: '0', z: '1', pe: 'none' });
          }
        }
      } else {
        // Compute projected carrier deck bounding rectangle so pins auto-offset clear of the flight deck
        carrier.group.getWorldPosition(_worldPos);
        _worldPos.y += DECK_TOP_Y;
        _projVec.copy(_worldPos).project(camera);
        const deckCx = (_projVec.x * 0.5 + 0.5) * cw;
        const deckCy = (-_projVec.y * 0.5 + 0.5) * ch;
        const deckHalfW = isNarrow ? Math.min(cw * 0.22, 92) : Math.min(cw * 0.14, 155);
        const deckHalfH = isNarrow ? 34 : 52;

        for (const rt of tabRuntimes) {
          const el = labelRefs.current[rt.spec.id];
          if (!el) continue;

          rt.anchorObj.getWorldPosition(_worldPos);
          _worldPos.y += rt.spec.action === 'missile' ? 4.4 : rt.spec.action === 'helicopter' ? 2.4 : 2.85;
          _projVec.copy(_worldPos).project(camera);
          const onScreen = _projVec.z >= -1 && _projVec.z <= 1;

          const prev = labelCache.get(rt.spec.id);
          if (!onScreen || rt.phase === 'airborne' || (rt.spec.action === 'missile' && rt.phase === 'launch')) {
            if (!prev || prev.op !== '0') {
              el.style.opacity = '0';
              el.style.visibility = 'hidden';
              el.style.pointerEvents = 'none';
              labelCache.set(rt.spec.id, { x: -999, y: -999, op: '0', z: '1', pe: 'none' });
            }
            continue;
          }

          let sx = (_projVec.x * 0.5 + 0.5) * cw;
          let sy = (-_projVec.y * 0.5 + 0.5) * ch;

          // Push pin cleanly off the carrier's central flight deck silhouette
          if (Math.abs(sx - deckCx) < deckHalfW && Math.abs(sy - deckCy) < deckHalfH) {
            if (rt.spec.vessel === 'carrier') {
              sy = Math.min(sy, deckCy - deckHalfH - 10);
            } else {
              const pushLeft = sx < deckCx;
              sx = pushLeft ? deckCx - deckHalfW - 14 : deckCx + deckHalfW + 14;
            }
          }

          // Clamp horizontally & vertically inside safe UI region
          sx = Math.max(padX, Math.min(cw - padX, sx));
          sy = Math.max(minY, Math.min(maxY, sy));

          // Bidirectional fan repulsion so pins spread around each vessel/zone instead of piling in upper sky
          for (let pass = 0; pass < 4; pass++) {
            for (const p of placed) {
              if (Math.abs(sx - p.x) < gapX && Math.abs(sy - p.y) < gapY) {
                if (isPhone && sy < ch * 0.44) {
                  sy = p.y + (gapY + 3);
                  if (sy > maxY) sy = p.y - (gapY + 3);
                } else {
                  sy = p.y - (gapY + 3);
                  if (sy < minY) sy = p.y + (gapY + 3);
                }
                const dirX = sx < p.x ? -1 : 1;
                sx = Math.max(padX, Math.min(cw - padX, sx + dirX * (isPhone ? 12 : 8)));
              }
            }
          }
          sy = Math.max(minY, Math.min(maxY, sy));
          placed.push({ x: sx, y: sy });

          const rx = Math.round(sx * 2) / 2;
          const ry = Math.round(sy * 2) / 2;
          const isSelected = activeTabRef.current === rt.spec.id || rt.launching;
          const anyFocused = activeTabRef.current !== null;
          const op = popoverOpen ? '0.26' : isSelected ? '1' : anyFocused ? '0.42' : '0.92';
          const pe = popoverOpen ? 'none' : 'auto';
          const zi = isSelected ? '12' : '5';

          if (!prev || Math.abs(prev.x - rx) >= 0.5 || Math.abs(prev.y - ry) >= 0.5) {
            el.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -100%)`;
          }
          if (!prev || prev.op !== op) {
            el.style.opacity = op;
            if (prev === undefined || prev.op === '0') {
              el.style.visibility = 'visible';
            }
          }
          if (!prev || prev.pe !== pe) el.style.pointerEvents = pe;
          if (!prev || prev.z !== zi) el.style.zIndex = zi;
          labelCache.set(rt.spec.id, { x: rx, y: ry, op, z: zi, pe });
        }
      }

      if (isSoftwareGl) {
        afterDraw(animate);
      } else {
        frameId = requestAnimationFrame(animate);
      }
    };

    animate();

    return () => {
      disposed = true;
      stopFpvAudio();
      launchTimers.forEach((id) => window.clearTimeout(id));
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('bridge-yaw-snap', onBridgeYawSnap);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      skyEnvGeo.dispose();
      skyEnvMat.dispose();
      pmrem.dispose();
      envRT.dispose();
      deckTex.dispose();
      deckRelief.bumpMap.dispose();
      deckRelief.roughnessMap.dispose();
      hullTex.dispose();
      hullRelief.bumpMap.dispose();
      hullRelief.roughnessMap.dispose();
      wakeTex.dispose();
      steamTex.dispose();
      oceanDispTex.dispose();
      oceanFlowTex.dispose();
      safetyNetTex.dispose();
      foliageTex.dispose();
      jetLiveryTex.dispose();
      jetBumpTex.dispose();
      vlsTex.dispose();
      subTex.dispose();
      subHaloTex.dispose();
      voronoiSteel.map.dispose();
      voronoiSteel.bumpMap.dispose();
      voronoiSteel.roughnessMap.dispose();
      raymarchedClouds.dispose();
      crepuscularRays.dispose();
      oceanClipmaps.dispose();
      Object.values(wakeRibbons).forEach((wr) => wr.dispose());
      (coastalIsland.userData.erodedDispose as (() => void) | undefined)?.();
      particles.dispose();
      showSmokeMesh.dispose();
      showFlareMesh.dispose();
      vlsFlashMesh.dispose();
      cockpitCabins.dispose();
      for (const p of heloWashPool) (p.sprite.material as THREE.SpriteMaterial).dispose();
      composer?.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const isDarkSky = timeOfDay !== 'day';

  return (
    <div
      className={`relative w-full h-full overflow-hidden transition-colors duration-500 ${
        timeOfDay === 'night'
          ? 'bg-[#081321]'
          : timeOfDay === 'dusk'
            ? 'bg-[#2c3552]'
            : 'bg-[#1A6894]'
      }`}
    >
      <div
        ref={mountRef}
        className={`absolute inset-0 w-full h-full touch-none transition-opacity duration-300 ease-out ${
          canvasVisible || webglUnavailable ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {webglUnavailable && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-[#0A2540] to-[#1A6894] p-6 text-center">
          <div className="max-w-sm rounded-2xl bg-white/95 border border-slate-200 p-5 shadow-xl text-slate-900 space-y-2">
            <h2 className="font-display text-base font-semibold">3D scene unavailable on this device</h2>
            <p className="text-xs text-slate-600">
              Your browser couldn&apos;t start WebGL. You can still browse every section using the <strong>Index</strong>, <strong>CV</strong>, and <strong>Contact</strong> buttons above.
            </p>
          </div>
        </div>
      )}

      {/* Compact Translucent Glassmorphic Floating Section Pills (hidden immediately in FPV) */}
      <div
        className={
          cameraPreset === 'jetPilot' || cameraPreset === 'heloPilot' || cameraPreset === 'carrierCaptain'
            ? 'hidden pointer-events-none'
            : 'pointer-events-none absolute inset-0 overflow-hidden'
        }
      >
        {FLEET_TABS.map((spec) => {
          const isActive = activeTabId === spec.id;
          return (
            <button
              key={spec.id}
              ref={(el) => {
                labelRefs.current[spec.id] = el;
              }}
              type="button"
              onClick={() => onTabClick(spec.id)}
              aria-label={`Open ${spec.tabLabel} — ${spec.shortSubtitle}`}
              title={`${spec.tabLabel} — ${spec.shortSubtitle}`}
              style={{
                borderColor: isActive
                  ? spec.accentHex
                  : isDarkSky
                    ? 'rgba(148, 163, 184, 0.35)'
                    : 'rgba(255, 255, 255, 0.72)',
                opacity: 0,
                willChange: 'transform',
              }}
              className={`absolute top-0 left-0 inline-flex items-center gap-1 px-2 py-[3px] lg:py-1 rounded-full max-md:backdrop-blur-none md:backdrop-blur-md border text-[9.5px] lg:text-[10.5px] font-semibold tracking-tight shadow-sm hover:shadow-md transition-[opacity,background-color,box-shadow] duration-300 cursor-pointer select-none whitespace-nowrap ${
                isDarkSky
                  ? 'max-md:bg-slate-950/90 md:bg-slate-950/78 hover:bg-slate-900/92 text-slate-100'
                  : 'max-md:bg-white/94 md:bg-white/78 hover:bg-white/95 text-slate-900'
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: spec.accentHex }}
              />
              <span>{spec.tabLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
