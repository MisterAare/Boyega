import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ERA_CAMPS,
  ERA_PLAZA_EDGES,
  ERA_ROAD_EDGES,
  getStopPlacement,
  RoadSegment,
  TownAtmosphere,
  TownEra,
  VILLAGE_STOPS,
  VillageStop,
} from '../data/villageData';
import { BuiltVillage, buildVillageWorld, getStreamZ, getTerrainHeight, isDryLand } from '../village/builders';
import { createVillageMaterials, VillageMaterials } from '../village/materials';
import {
  createAtmosphericParticleSystem,
  createPlanarFlowWater,
  createPostProcessingPipeline,
  createVolumetricLightingRig,
  installPCSSShadowPatch,
  PostProcessingPipeline,
} from '../village/graphicsEnhancements';
import { createAtmosphericSkyDome } from '../village/skyDome';
import { townAudio } from '../utils/ambientAudio';
import { ATMOSPHERE_PRESETS, ERA_THEMES } from '../utils/townTheme';
import {
  buildRoutePlan,
  CameraPerspective,
  computeRideTelemetry,
  getRidePaceConfig,
  RidePace,
  RideSummaryRecord,
  RideTelemetrySnapshot,
  RoutePlan,
} from '../utils/rideNavigation';

export interface SceneControlsHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  walkTo: (stopId: string) => void;
  returnToStable: () => void;
  focusStop: (stopId: string) => void;
}

interface VillageSceneProps {
  activeEra: TownEra;
  atmosphere: TownAtmosphere;
  activeStopId: string | null;
  walkingTargetId: string | null;
  visitedIds: Set<string>;
  cameraMode: CameraPerspective;
  ridePace?: RidePace;
  isRidePaused: boolean;
  onSelectStop: (stopId: string) => void;
  onArriveStop: (stopId: string) => void;
  onControlsReady: (handle: SceneControlsHandle) => void;
  onTelemetryUpdate?: (snapshot: RideTelemetrySnapshot | null) => void;
  onRideCompleted?: (summary: RideSummaryRecord) => void;
  onSceneReady?: () => void;
  isHudCollapsed?: boolean;
}

const DEFAULT_CAM_OFFSET = new THREE.Vector3(0, 38.5, 42.5);
const DEFAULT_TARGET = new THREE.Vector3(0.8, 0.4, 1.5);

function getResponsiveCamScale(w: number, h: number): number {
  const aspect = w / Math.max(1, h);
  if (w < 640) {
    return aspect < 0.58 ? 1.82 : aspect < 0.78 ? 1.54 : 1.32;
  }
  if (w < 1024) {
    return aspect < 0.9 ? 1.24 : 1.12;
  }
  return 1.0;
}

function getOverviewFov(w: number, h: number): number {
  return w < 640 && w < h ? 47 : 40;
}

interface RoadNode {
  x: number;
  z: number;
  neighbors: { key: string; cost: number }[];
}

interface RoadGraph {
  nodes: Map<string, RoadNode>;
  edges: RoadSegment[];
}

const nodeKey = (x: number, z: number) => `${x.toFixed(2)},${z.toFixed(2)}`;

function buildRoadGraph(era: TownEra): RoadGraph {
  const edges = [...ERA_ROAD_EDGES[era], ...ERA_PLAZA_EDGES[era]];
  const nodes = new Map<string, RoadNode>();

  const ensureNode = (x: number, z: number) => {
    const k = nodeKey(x, z);
    let node = nodes.get(k);
    if (!node) {
      node = { x, z, neighbors: [] };
      nodes.set(k, node);
    }
    return { key: k, node };
  };

  for (const [ax, az, bx, bz] of edges) {
    const a = ensureNode(ax, az);
    const b = ensureNode(bx, bz);
    const cost = Math.hypot(bx - ax, bz - az);
    if (cost < 0.001) continue;
    a.node.neighbors.push({ key: b.key, cost });
    b.node.neighbors.push({ key: a.key, cost });
  }

  return { nodes, edges };
}

const ROAD_GRAPHS: Record<TownEra, RoadGraph> = {
  day: buildRoadGraph('day'),
};

function closestPointOnSegment(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  px: number,
  pz: number,
): { x: number; z: number; dist: number } {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq <= 0.0001 ? 0 : THREE.MathUtils.clamp((wx * vx + wz * vz) / lenSq, 0, 1);
  const cx = ax + t * vx;
  const cz = az + t * vz;
  return { x: cx, z: cz, dist: Math.hypot(px - cx, pz - cz) };
}

function computeRoadRoute(
  era: TownEra,
  fromX: number,
  fromZ: number,
  destX: number,
  destZ: number,
): THREE.Vector2[] {
  const graph = ROAD_GRAPHS[era];
  const out: THREE.Vector2[] = [];

  let bestStartEdge: RoadSegment | null = null;
  let bestStartProj = { x: fromX, z: fromZ, dist: Infinity };
  let bestEndEdge: RoadSegment | null = null;
  let bestEndDist = Infinity;

  for (const seg of graph.edges) {
    const p1 = closestPointOnSegment(seg[0], seg[1], seg[2], seg[3], fromX, fromZ);
    if (p1.dist < bestStartProj.dist) {
      bestStartProj = p1;
      bestStartEdge = seg;
    }
    const p2 = closestPointOnSegment(seg[0], seg[1], seg[2], seg[3], destX, destZ);
    if (p2.dist < bestEndDist) {
      bestEndDist = p2.dist;
      bestEndEdge = seg;
    }
  }

  if (bestStartProj.dist > 0.28) {
    out.push(new THREE.Vector2(bestStartProj.x, bestStartProj.z));
  }

  if (bestStartEdge && bestEndEdge && bestStartEdge === bestEndEdge && bestEndDist < 0.45) {
    out.push(new THREE.Vector2(destX, destZ));
    return out;
  }

  let endKey = '';
  let endMinDist = Infinity;
  for (const [k, node] of graph.nodes) {
    const d = Math.hypot(node.x - destX, node.z - destZ);
    if (d < endMinDist) {
      endMinDist = d;
      endKey = k;
    }
  }
  if (!endKey || !bestStartEdge) {
    out.push(new THREE.Vector2(destX, destZ));
    return out;
  }

  const startAKey = nodeKey(bestStartEdge[0], bestStartEdge[1]);
  const startBKey = nodeKey(bestStartEdge[2], bestStartEdge[3]);

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const unvisited = new Set<string>(graph.nodes.keys());

  for (const k of unvisited) dist.set(k, Infinity);

  const dA = Math.hypot(bestStartProj.x - bestStartEdge[0], bestStartProj.z - bestStartEdge[1]);
  const dB = Math.hypot(bestStartProj.x - bestStartEdge[2], bestStartProj.z - bestStartEdge[3]);
  dist.set(startAKey, dA);
  prev.set(startAKey, null);
  if (dB < (dist.get(startBKey) ?? Infinity)) {
    dist.set(startBKey, dB);
    prev.set(startBKey, null);
  }

  while (unvisited.size > 0) {
    let curr: string | null = null;
    let bestD = Infinity;
    for (const k of unvisited) {
      const dk = dist.get(k) ?? Infinity;
      if (dk < bestD) {
        bestD = dk;
        curr = k;
      }
    }
    if (!curr || bestD === Infinity || curr === endKey) break;
    unvisited.delete(curr);

    const node = graph.nodes.get(curr);
    if (!node) continue;
    for (const edge of node.neighbors) {
      if (!unvisited.has(edge.key)) continue;
      const alt = bestD + edge.cost;
      if (alt < (dist.get(edge.key) ?? Infinity)) {
        dist.set(edge.key, alt);
        prev.set(edge.key, curr);
      }
    }
  }

  const chain: string[] = [];
  let trace: string | null | undefined = endKey;
  while (trace) {
    chain.push(trace);
    trace = prev.get(trace);
  }
  chain.reverse();

  let lastX = out.length > 0 ? out[out.length - 1].x : fromX;
  let lastZ = out.length > 0 ? out[out.length - 1].y : fromZ;

  for (const k of chain) {
    const n = graph.nodes.get(k);
    if (!n) continue;
    if (Math.hypot(n.x - lastX, n.z - lastZ) > 0.22) {
      out.push(new THREE.Vector2(n.x, n.z));
      lastX = n.x;
      lastZ = n.z;
    }
  }

  if (Math.hypot(destX - lastX, destZ - lastZ) > 0.15) {
    out.push(new THREE.Vector2(destX, destZ));
  } else if (out.length === 0) {
    out.push(new THREE.Vector2(destX, destZ));
  }

  return out;
}

export function VillageScene({
  activeEra,
  atmosphere,
  activeStopId,
  walkingTargetId,
  visitedIds,
  cameraMode,
  ridePace = 'normal',
  isRidePaused,
  onSelectStop,
  onArriveStop,
  onControlsReady,
  onTelemetryUpdate,
  onRideCompleted,
  onSceneReady,
  isHudCollapsed = false,
}: VillageSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const hoveredLabelIdRef = useRef<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const callbacksRef = useRef({
    onSelectStop,
    onArriveStop,
    onControlsReady,
    onTelemetryUpdate,
    onRideCompleted,
    onSceneReady,
  });
  callbacksRef.current = {
    onSelectStop,
    onArriveStop,
    onControlsReady,
    onTelemetryUpdate,
    onRideCompleted,
    onSceneReady,
  };

  const activeIdRef = useRef<string | null>(activeStopId);
  activeIdRef.current = activeStopId;

  const walkingIdRef = useRef<string | null>(walkingTargetId);
  walkingIdRef.current = walkingTargetId;

  const activeEraRef = useRef<TownEra>(activeEra);
  activeEraRef.current = activeEra;

  const atmosphereRef = useRef<TownAtmosphere>(atmosphere);
  atmosphereRef.current = atmosphere;

  const cameraModeRef = useRef<CameraPerspective>(cameraMode);
  cameraModeRef.current = cameraMode;

  const ridePaceRef = useRef<RidePace>(ridePace);
  ridePaceRef.current = ridePace;

  const isRidePausedRef = useRef<boolean>(isRidePaused);
  isRidePausedRef.current = isRidePaused;

  const isHudCollapsedRef = useRef<boolean>(isHudCollapsed);
  isHudCollapsedRef.current = isHudCollapsed;

  const theme = ERA_THEMES[activeEra];
  const atmoPreset = ATMOSPHERE_PRESETS[atmosphere];

  const eraRuntimeRef = useRef<{
    applyEra: (era: TownEra) => void;
    syncCameraMode: (mode: CameraPerspective) => void;
  } | null>(null);

  useEffect(() => {
    eraRuntimeRef.current?.applyEra(activeEra);
  }, [activeEra]);

  useEffect(() => {
    eraRuntimeRef.current?.syncCameraMode(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl2 = probeCanvas.getContext('webgl2');
      if (gl2) {
        const dbg = gl2.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          const r = String(gl2.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
          isSoftwareGl = /swiftshader|llvmpipe|software|mesa/i.test(r);
        }
        gl2.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      isSoftwareGl = false;
    }

    const useShadows = !isSoftwareGl;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    let liveViewW = width;
    let liveViewH = height;
    const getTargetPixelRatio = (w: number) =>
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, w < 900 ? 1.0 : w >= 1600 ? 1.05 : 1.15);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }
    renderer.setPixelRatio(getTargetPixelRatio(width));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const initAtmo = ATMOSPHERE_PRESETS[atmosphereRef.current];
    renderer.toneMappingExposure = initAtmo.exposure;
    renderer.shadowMap.enabled = useShadows;
    if (useShadows) {
      installPCSSShadowPatch();
      // BasicShadowMap uses a non-comparison DepthTexture so our PCSS blocker search runs in GLSL.
      renderer.shadowMap.type = THREE.BasicShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(initAtmo.overviewSkyHex);
    scene.background = bgColor;
    const initialScale = getResponsiveCamScale(width, height);
    const initialFov = getOverviewFov(width, height);
    const sceneFog = new THREE.Fog(initAtmo.overviewFogHex, 72 * initialScale, 190 * initialScale);
    scene.fog = sceneFog;

    let pmremGenerator: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    if (!isSoftwareGl && width >= 1024) {
      pmremGenerator = new THREE.PMREMGenerator(renderer);
      envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = initAtmo.envIntensity;
    }

    const camera = new THREE.PerspectiveCamera(initialFov, width / height, 0.25, 260);
    camera.position.copy(DEFAULT_CAM_OFFSET).multiplyScalar(initialScale);
    scene.add(camera);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.12;
    controls.screenSpacePanning = false;
    controls.minDistance = 12.0;
    controls.maxDistance = 128;
    controls.minPolarAngle = 0.42;
    controls.maxPolarAngle = 1.08;
    controls.panSpeed = 2.0;
    controls.rotateSpeed = 1.15;
    controls.zoomSpeed = 1.35;
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    controls.touches = {
      ONE: THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.update();

    const hemiLight = new THREE.HemisphereLight(
      initAtmo.hemiSkyHex,
      initAtmo.hemiGroundHex,
      initAtmo.hemiIntensity + (envRT ? 0 : 0.16),
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(initAtmo.sunColorHex, initAtmo.sunIntensity);
    sunLight.position.set(initAtmo.sunPos[0], initAtmo.sunPos[1], initAtmo.sunPos[2]);
    if (useShadows) {
      sunLight.castShadow = true;
      const shadowRes = width >= 1024 ? 1024 : 768;
      sunLight.shadow.mapSize.set(shadowRes, shadowRes);
      sunLight.shadow.radius = 2.4;
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 120;
      const d = 38;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.025;
    }
    scene.add(sunLight);

    // Celestial Sun / Moon disc & twinkling Starfield Dome for Morning / Afternoon / Night
    const celestialGeo = new THREE.SphereGeometry(4.2, 20, 16);
    const celestialMat = new THREE.MeshStandardMaterial({
      color: initAtmo.celestialHex,
      emissive: initAtmo.celestialEmissiveHex,
      emissiveIntensity: 1.6,
      roughness: 0.4,
      fog: false,
      toneMapped: false,
    });
    const celestialMesh = new THREE.Mesh(celestialGeo, celestialMat);
    celestialMesh.position.copy(sunLight.position).normalize().multiplyScalar(98);
    scene.add(celestialMesh);

    const STAR_COUNT = 420;
    const starPositions = new Float32Array(STAR_COUNT * 3);
    let starSeed = 42197;
    const starRand = () => {
      starSeed = (starSeed * 1664525 + 1013904223) >>> 0;
      return starSeed / 4294967296;
    };
    for (let i = 0; i < STAR_COUNT; i++) {
      const theta = starRand() * Math.PI * 2;
      const phi = Math.acos(0.12 + starRand() * 0.88);
      const r = 132 + starRand() * 14;
      starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPositions[i * 3 + 1] = Math.cos(phi) * r;
      starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe8f1ff,
      size: 1.15,
      sizeAttenuation: true,
      transparent: true,
      opacity: initAtmo.starOpacity,
      fog: false,
      depthWrite: false,
    });
    const starField = new THREE.Points(starGeo, starMat);
    starField.visible = initAtmo.starOpacity > 0.01;
    scene.add(starField);

    // Warm atmospheric evening/night lantern light pools across key town hubs
    // Keep always visible (intensity ramps to 0 in daytime) so NUM_POINT_LIGHTS never triggers shader recompiles
    const nightLights: THREE.PointLight[] = [
      new THREE.PointLight(0xffaa48, initAtmo.nightLightIntensity, 22, 1.5),
      new THREE.PointLight(0xffb95c, initAtmo.nightLightIntensity, 22, 1.5),
    ];
    nightLights[0].position.set(6.4, 4.6, -4.6); // Grand Market Square
    nightLights[1].position.set(15.2, 5.2, 12.2); // Sea Harbor Lighthouse
    nightLights.forEach((nl) => {
      nl.visible = true;
      scene.add(nl);
    });

    const mats: VillageMaterials = createVillageMaterials(renderer.capabilities.getMaxAnisotropy());
    mats.water.color.setHex(initAtmo.waterHex);
    mats.windowGlow.emissiveIntensity = initAtmo.windowEmissive;
    mats.fireFlame.emissiveIntensity = initAtmo.flameEmissive;
    const skyDome = createAtmosphericSkyDome(scene, atmosphereRef.current);
    celestialMesh.visible = false;
    const world: BuiltVillage = buildVillageWorld(scene, mats, useShadows);
    const usePlanarReflector = !isSoftwareGl;
    const reflectionSize = width >= 1280 ? 320 : 256;
    const planarWater = createPlanarFlowWater(
      scene,
      mats.waterNormalA,
      mats.waterNormalB,
      usePlanarReflector,
      reflectionSize,
      world.disposables,
    );
    const particleSystem = createAtmosphericParticleSystem(
      scene,
      ERA_CAMPS.day.firePos,
      world.chimneyWorldPositions,
    );
    const volumetricRig = createVolumetricLightingRig(
      scene,
      world.ports.lighthouseWorldPos,
      ERA_CAMPS.day.firePos,
    );
    planarWater.setHideDuringReflection([volumetricRig.group, particleSystem.group]);
    const postPipeline: PostProcessingPipeline | null = !isSoftwareGl
      ? createPostProcessingPipeline(
          renderer,
          scene,
          camera,
          width,
          height,
          [volumetricRig.group, particleSystem.group],
          planarWater.setGtaoSkip,
        )
      : null;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Dynamic glowing road route ribbon & destination ring (matches live navigation path)
    const MAX_ROUTE_PTS = 64;
    const routePositions = new Float32Array(MAX_ROUTE_PTS * 2 * 3);
    const routeIndices: number[] = [];
    for (let i = 0; i < MAX_ROUTE_PTS - 1; i++) {
      const a = i * 2;
      routeIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const routeGeo = new THREE.BufferGeometry();
    routeGeo.setAttribute('position', new THREE.BufferAttribute(routePositions, 3));
    routeGeo.setIndex(routeIndices);
    routeGeo.setDrawRange(0, 0);
    const routeMat = new THREE.MeshStandardMaterial({
      color: 0xa3e635,
      emissive: 0x65a30d,
      emissiveIntensity: 0.72,
      roughness: 0.35,
      metalness: 0.1,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const routeMesh = new THREE.Mesh(routeGeo, routeMat);
    routeMesh.frustumCulled = false;
    routeMesh.visible = false;
    scene.add(routeMesh);

    const destBeaconGeo = new THREE.RingGeometry(0.42, 0.64, 28);
    destBeaconGeo.rotateX(-Math.PI / 2);
    const destBeaconMat = new THREE.MeshBasicMaterial({
      color: 0xa3e635,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const destBeaconMesh = new THREE.Mesh(destBeaconGeo, destBeaconMat);
    destBeaconMesh.visible = false;
    scene.add(destBeaconMesh);

    const destBeamGeo = new THREE.CylinderGeometry(0.16, 0.42, 5.4, 16, 1, true);
    destBeamGeo.translate(0, 2.7, 0);
    const destBeamMat = new THREE.MeshBasicMaterial({
      color: 0xa3e635,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const destBeamMesh = new THREE.Mesh(destBeamGeo, destBeamMat);
    destBeamMesh.visible = false;
    destBeaconMesh.add(destBeamMesh);

    // Soft earthy hoof-dust puffs kicked up on dirt lanes while galloping
    const DUST_COUNT = 22;
    const dustGeo = new THREE.DodecahedronGeometry(0.085, 0);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xd8c39a,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const hoofDustMesh = new THREE.InstancedMesh(dustGeo, dustMat, DUST_COUNT);
    hoofDustMesh.frustumCulled = false;
    const dustParticles = Array.from({ length: DUST_COUNT }, (_, i) => ({
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vz: 0,
      life: 1 + (i / DUST_COUNT) * 0.55,
      maxLife: 0.55,
    }));
    const _dustDummy = new THREE.Object3D();
    let dustSpawnAccum = 0;
    let dustCursor = 0;
    let anyDustActive = true;
    scene.add(hoofDustMesh);

    // Pre-allocated vectors for zero-GC updates
    const _proj = new THREE.Vector3();
    const _camDesiredTarget = new THREE.Vector3().copy(DEFAULT_TARGET);
    const _deltaTarget = new THREE.Vector3();
    const _raycaster = new THREE.Raycaster();
    const _pointer = new THREE.Vector2();
    const _fishPos = new THREE.Vector3();
    const _fishTan = new THREE.Vector3();
    const _povEyeTarget = new THREE.Vector3();
    const _povLookCurrent = new THREE.Vector3().copy(DEFAULT_TARGET);
    const _atmoSkyTarget = new THREE.Color();
    const _atmoFogTarget = new THREE.Color();
    const _atmoColorTmp = new THREE.Color();
    const _atmoVecTmp = new THREE.Vector3();
    const _sunDirTmp = new THREE.Vector3();

    // Pre-allocated pool for zero-GC label collision decluttering
    const _pinEntries = VILLAGE_STOPS.map((stop) => ({
      stop,
      sx: 0,
      sy: 0,
      z: 0,
      visible: false,
      dimmed: false,
      priority: 0,
    }));
    const _placedPins: { sx: number; sy: number }[] = [];
    const _labelStyleCache = new Map<string, { t: string; o: string; pe: string; z: string }>();

    const stopMap = new Map<string, VillageStop>(VILLAGE_STOPS.map((s) => [s.id, s]));
    const waypoints: THREE.Vector2[] = [];
    type ExplorerState =
      | 'camp_cooking'
      | 'walking_to_horse'
      | 'riding'
      | 'at_hut'
      | 'returning_to_stable'
      | 'walking_to_fire';
    let explorerState: ExplorerState = 'camp_cooking';
    let currentTargetId: string | null = null;
    let pendingStopId: string | null = null;
    let activeRoutePlan: RoutePlan | null = null;
    let rideElapsedSec = 0;
    let lastTelemetryEmit = 0;
    let gallopPhase = 0;
    let walkPhase = 0;
    let cameraAutoGlide = false;
    let hoveredStopId: string | null = null;
    let steerBank = 0;
    let trailYaw = ERA_CAMPS.day.stallYaw;
    let peekYaw = 0;
    let peekPitch = 0;
    let wasInPov = false;

    let fireYaw = Math.atan2(
      ERA_CAMPS.day.firePos[0] - ERA_CAMPS.day.seatPos[0],
      ERA_CAMPS.day.firePos[1] - ERA_CAMPS.day.seatPos[1],
    );

    const getVehicleRoot = (_era: TownEra) => world.rider.root;

    const setDriverVisible = (_era: TownEra, visible: boolean) => {
      world.rider.riderMounted.visible = visible;
    };

    const isSafeAnimalSpot = (x: number, z: number, era: TownEra = activeEraRef.current) => {
      if (Math.hypot(x, z) < 2.6) return false;
      if (!isDryLand(x, z)) return false;
      const camp = ERA_CAMPS[era];
      if (Math.hypot(x - camp.stableCenter[0], z - camp.stableCenter[1]) < 3.4) return false;
      if (Math.hypot(x - camp.firePos[0], z - camp.firePos[1]) < 2.2) return false;
      if (Math.hypot(x - 15.8, z - 12.2) < 6.0) return false;
      const streamZ = getStreamZ(x);
      if (Math.abs(z - streamZ) < 2.65) return false;
      for (const s of VILLAGE_STOPS) {
        const p = getStopPlacement(s, era);
        const minDist =
          s.architecture === 'castle'
            ? 4.6
            : s.architecture === 'gallery' || s.architecture === 'observatory'
              ? 3.8
              : 3.3;
        if (Math.hypot(x - p.position[0], z - p.position[1]) < minDist) return false;
      }
      for (const ez of world.districtExclusions) {
        if (Math.hypot(x - ez.x, z - ez.z) < ez.radius + 0.5) return false;
      }
      return true;
    };

    let isUserOrbiting = false;
    let lastAtmoSeen: TownAtmosphere = atmosphereRef.current;

    const onControlStart = () => {
      cameraAutoGlide = false;
      isUserOrbiting = true;
      planarWater.setReflectionInterval(6);
    };
    const onControlEnd = () => {
      isUserOrbiting = false;
      planarWater.setReflectionInterval(adaptiveLowTier ? 6 : 3);
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    const pushRideRoute = (
      fromX: number,
      fromZ: number,
      destX: number,
      destZ: number,
      era: TownEra,
    ) => {
      const roadWaypoints = computeRoadRoute(era, fromX, fromZ, destX, destZ);
      for (const wp of roadWaypoints) {
        waypoints.push(wp);
      }
    };

    const frameStopCamera = (stop: VillageStop, era: TownEra = activeEraRef.current) => {
      const p = getStopPlacement(stop, era);
      const vw = container.clientWidth || window.innerWidth;
      const vh = container.clientHeight || window.innerHeight;
      const isLandscapePhone = vw < 960 && vh <= 500;
      if (isLandscapePhone) {
        _camDesiredTarget.set(
          THREE.MathUtils.clamp(p.position[0] + 3.0, -28.5, 28.5),
          0.4,
          THREE.MathUtils.clamp(p.position[1] + 0.4, -24.0, 28.5),
        );
      } else if (vw < 640) {
        _camDesiredTarget.set(
          THREE.MathUtils.clamp(p.position[0], -28.0, 28.0),
          0.4,
          THREE.MathUtils.clamp(p.position[1] + 5.2, -24.0, 32.0),
        );
      } else if (vw < 1024) {
        _camDesiredTarget.set(
          THREE.MathUtils.clamp(p.position[0] + 3.4, -28.5, 28.5),
          0.4,
          THREE.MathUtils.clamp(p.position[1] + 0.5, -24.0, 28.5),
        );
      } else {
        _camDesiredTarget.set(
          THREE.MathUtils.clamp(p.position[0] + 4.3, -28.5, 28.5),
          0.4,
          THREE.MathUtils.clamp(p.position[1] + 0.4, -24.0, 28.5),
        );
      }
      cameraAutoGlide = true;
    };

    const applyEra = (era: TownEra) => {
      for (const obj of world.eraContainers.day) obj.visible = true;

      for (const stop of VILLAGE_STOPS) {
        const grp = world.hutGroups.get(stop.id);
        if (!grp) continue;
        const p = getStopPlacement(stop, era);
        grp.position.set(p.position[0], 0, p.position[1]);
        grp.rotation.y = p.rotationY;
      }

      const camp = ERA_CAMPS[era];
      world.stableAnchor.position.set(camp.stableCenter[0], 0, camp.stableCenter[1]);
      world.stableAnchor.rotation.y = camp.stallYaw;
      world.campGroup.position.set(camp.firePos[0], 0, camp.firePos[1]);
      world.benchGroup.position.set(camp.seatPos[0], 0, camp.seatPos[1]);
      fireYaw = Math.atan2(camp.firePos[0] - camp.seatPos[0], camp.firePos[1] - camp.seatPos[1]);
      world.benchGroup.rotation.y = fireYaw;

      const activeVehicle = world.rider.root;
      activeVehicle.visible = true;
      if (explorerState === 'camp_cooking') {
        world.manOnFoot.root.position.set(camp.seatPos[0], 0, camp.seatPos[1]);
        world.manOnFoot.root.rotation.y = fireYaw;
        activeVehicle.position.set(camp.stallPos[0], 0, camp.stallPos[1]);
        activeVehicle.rotation.y = camp.stallYaw;
        setDriverVisible(era, false);
      }
    };

    const updateRouteRibbon = (vx: number, vz: number, _era: TownEra) => {
      if (waypoints.length === 0 || (explorerState !== 'riding' && explorerState !== 'returning_to_stable')) {
        routeMesh.visible = false;
        destBeaconMesh.visible = false;
        return;
      }

      const count = Math.min(MAX_ROUTE_PTS, waypoints.length + 1);
      const yBase = 0.068;
      const halfW = 0.24;

      let prevX = vx;
      let prevZ = vz;
      for (let i = 0; i < count; i++) {
        const px = i === 0 ? vx : waypoints[i - 1].x;
        const pz = i === 0 ? vz : waypoints[i - 1].y;
        const nx = i < count - 1 ? waypoints[i].x : px;
        const nz = i < count - 1 ? waypoints[i].y : pz;

        const dirX = i === 0 ? nx - px : i === count - 1 ? px - prevX : nx - prevX;
        const dirZ = i === 0 ? nz - pz : i === count - 1 ? pz - prevZ : nz - prevZ;
        const len = Math.hypot(dirX, dirZ) || 1;
        const perpX = (-dirZ / len) * halfW;
        const perpZ = (dirX / len) * halfW;

        const vIdx = i * 6;
        routePositions[vIdx] = px - perpX;
        routePositions[vIdx + 1] = yBase;
        routePositions[vIdx + 2] = pz - perpZ;

        routePositions[vIdx + 3] = px + perpX;
        routePositions[vIdx + 4] = yBase;
        routePositions[vIdx + 5] = pz + perpZ;

        prevX = px;
        prevZ = pz;
      }

      (routeGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      routeGeo.setDrawRange(0, (count - 1) * 6);
      routeMesh.visible = explorerState === 'riding';

      if (explorerState === 'riding' && waypoints.length > 0) {
        const lastWp = waypoints[waypoints.length - 1];
        destBeaconMesh.position.set(lastWp.x, yBase + 0.008, lastWp.y);
        destBeaconMesh.visible = true;
      } else {
        destBeaconMesh.visible = false;
      }
    };

    const syncCameraMode = (mode: CameraPerspective) => {
      if (mode === 'overview') {
        wasInPov = false;
        world.rider.root.visible = true;
        controls.enabled = true;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const overviewFov = getOverviewFov(w, h);
        if (Math.abs(camera.fov - overviewFov) > 0.1) {
          camera.fov = overviewFov;
          camera.updateProjectionMatrix();
        }
        const st = (currentTargetId && stopMap.get(currentTargetId)) || null;
        if (st) {
          frameStopCamera(st, activeEraRef.current);
        } else {
          _camDesiredTarget.copy(DEFAULT_TARGET);
          cameraAutoGlide = true;
        }
        const scale = getResponsiveCamScale(w, h);
        camera.position.copy(_camDesiredTarget).addScaledVector(DEFAULT_CAM_OFFSET, scale);
        controls.target.copy(_camDesiredTarget);
        controls.update();
      } else {
        cameraAutoGlide = false;
        const subj = explorerState === 'walking_to_horse' ? world.manOnFoot.root : world.rider.root;
        trailYaw = subj.rotation.y;
        peekYaw = 0;
        peekPitch = 0;
        _povLookCurrent.set(
          subj.position.x + Math.sin(trailYaw) * 5.0,
          1.05,
          subj.position.z + Math.cos(trailYaw) * 5.0,
        );
      }
    };

    eraRuntimeRef.current = { applyEra, syncCameraMode };
    applyEra(activeEraRef.current);

    const startRideTo = (stopId: string) => {
      const stop = stopMap.get(stopId);
      if (!stop) return;

      const era = activeEraRef.current;
      const p = getStopPlacement(stop, era);
      if (cameraModeRef.current === 'overview') {
        frameStopCamera(stop, era);
      }

      if (explorerState === 'camp_cooking' || explorerState === 'walking_to_fire') {
        pendingStopId = stopId;
        currentTargetId = null;
        explorerState = 'walking_to_horse';
        world.manOnFoot.spoon.visible = false;
        world.manOnFoot.body.position.y = 0;
        return;
      }

      if (explorerState === 'walking_to_horse') {
        pendingStopId = stopId;
        return;
      }

      // Already mounted or driving ('riding' | 'at_hut' | 'returning_to_stable')
      pendingStopId = null;
      currentTargetId = stopId;
      setDriverVisible(era, true);
      world.manOnFoot.root.visible = false;

      const activeVehicle = getVehicleRoot(era);
      waypoints.length = 0;
      pushRideRoute(
        activeVehicle.position.x,
        activeVehicle.position.z,
        p.doorPosition[0],
        p.doorPosition[1],
        era,
      );
      activeRoutePlan = buildRoutePlan(
        era,
        activeVehicle.position.x,
        activeVehicle.position.z,
        waypoints.map((w) => ({ x: w.x, z: w.y })),
      );
      rideElapsedSec = 0;
      explorerState = 'riding';
      updateRouteRibbon(activeVehicle.position.x, activeVehicle.position.z, era);
    };

    const returnToStable = () => {
      currentTargetId = null;
      pendingStopId = null;
      activeRoutePlan = null;
      rideElapsedSec = 0;
      callbacksRef.current.onTelemetryUpdate?.(null);

      if (explorerState === 'camp_cooking' || explorerState === 'walking_to_fire') {
        return;
      }

      if (explorerState === 'walking_to_horse') {
        explorerState = 'walking_to_fire';
        return;
      }

      const era = activeEraRef.current;
      const camp = ERA_CAMPS[era];
      const activeVehicle = getVehicleRoot(era);

      if (explorerState !== 'returning_to_stable') {
        waypoints.length = 0;
        pushRideRoute(
          activeVehicle.position.x,
          activeVehicle.position.z,
          camp.mountPos[0],
          camp.mountPos[1],
          era,
        );
        waypoints.push(new THREE.Vector2(camp.stallPos[0], camp.stallPos[1]));
        explorerState = 'returning_to_stable';
      }

      routeMesh.visible = false;
      destBeaconMesh.visible = false;

      if (cameraModeRef.current === 'overview') {
        _camDesiredTarget.copy(DEFAULT_TARGET);
        cameraAutoGlide = true;
      }
    };

    callbacksRef.current.onControlsReady({
      zoomIn: () => {
        if (cameraModeRef.current === 'pov') return;
        cameraAutoGlide = false;
        const offset = camera.position.clone().sub(controls.target);
        offset.multiplyScalar(0.8);
        if (offset.length() >= controls.minDistance) {
          camera.position.copy(controls.target).add(offset);
          controls.update();
        }
      },
      zoomOut: () => {
        if (cameraModeRef.current === 'pov') return;
        cameraAutoGlide = false;
        const offset = camera.position.clone().sub(controls.target);
        offset.multiplyScalar(1.24);
        if (offset.length() <= controls.maxDistance) {
          camera.position.copy(controls.target).add(offset);
          controls.update();
        }
      },
      resetView: () => {
        returnToStable();
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const scale = getResponsiveCamScale(w, h);
        _camDesiredTarget.copy(DEFAULT_TARGET);
        controls.target.copy(DEFAULT_TARGET);
        camera.position.copy(DEFAULT_CAM_OFFSET).multiplyScalar(scale);
        camera.fov = getOverviewFov(w, h);
        camera.updateProjectionMatrix();
        controls.enabled = true;
        world.rider.root.visible = true;
        cameraAutoGlide = false;
        controls.update();
      },
      walkTo: startRideTo,
      returnToStable,
      focusStop: (stopId: string) => {
        const stop = stopMap.get(stopId);
        if (!stop) return;
        if (cameraModeRef.current === 'overview') {
          frameStopCamera(stop, activeEraRef.current);
        }
      },
    });

    let pointerDownPos = { x: 0, y: 0 };
    let isPovDragging = false;
    let lastPovPointer = { x: 0, y: 0 };

    const getStopFromPointer = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(world.interactiveMeshes, true);
      if (hits.length === 0) return null;
      return (hits[0].object.userData.stopId as string) || null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (cameraModeRef.current === 'pov') {
        isPovDragging = true;
        lastPovPointer = { x: e.clientX, y: e.clientY };
        renderer.domElement.style.cursor = 'grabbing';
      }
    };

    let lastHoverRaycast = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (isPovDragging && cameraModeRef.current === 'pov') {
        const dx = e.clientX - lastPovPointer.x;
        const dy = e.clientY - lastPovPointer.y;
        lastPovPointer = { x: e.clientX, y: e.clientY };
        peekYaw = THREE.MathUtils.clamp(peekYaw - dx * 0.006, -2.35, 2.35);
        peekPitch = THREE.MathUtils.clamp(peekPitch - dy * 0.004, -0.25, 0.44);
        return;
      }
      if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
      const now = performance.now();
      if (now - lastHoverRaycast < 90) return;
      lastHoverRaycast = now;
      const hitId = getStopFromPointer(e.clientX, e.clientY);
      if (hitId !== hoveredStopId) {
        hoveredStopId = hitId;
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      }
    };

    const endPovDrag = () => {
      if (isPovDragging) {
        isPovDragging = false;
        renderer.domElement.style.cursor = hoveredStopId ? 'pointer' : 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      endPovDrag();
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      const maxTapMove = e.pointerType === 'mouse' ? 8 : 16;
      if (moved > maxTapMove) return;
      const hitId = getStopFromPointer(e.clientX, e.clientY);
      if (hitId) {
        callbacksRef.current.onSelectStop(hitId);
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', endPovDrag);
    renderer.domElement.addEventListener('pointerleave', endPovDrag);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      liveViewW = w;
      liveViewH = h;
      camera.aspect = w / h;
      if (cameraModeRef.current === 'overview') {
        camera.fov = getOverviewFov(w, h);
      }
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(getTargetPixelRatio(w));
      renderer.setSize(w, h, false);
      postPipeline?.setSize(w, h, getTargetPixelRatio(w));
    });
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let shadowFrameCounter = 0;
    let lastLabelProjKey = '';
    let disposed = false;
    let emaFrameMs = 16.6;
    let slowFrames = 0;
    let fastFrames = 0;
    let adaptiveLowTier = false;
    let warmupFrames = 0;
    let emittedSceneReady = false;

    const gl2Ctx = renderer.getContext() as WebGL2RenderingContext;

    const afterDraw = (fn: FrameRequestCallback) => {
      if (isSoftwareGl) {
        if (gl2Ctx && typeof gl2Ctx.fenceSync === 'function') {
          const sync = gl2Ctx.fenceSync(gl2Ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl2Ctx.flush();
          if (sync) gl2Ctx.deleteSync(sync);
        }
        setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(fn);
        }, 80);
      } else {
        rafId = requestAnimationFrame(fn);
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      const safeNow = Number.isFinite(now) ? now : performance.now();
      const dt = Math.max(0.0001, Math.min((safeNow - lastTime) / 1000, 0.08));
      lastTime = safeNow;
      const elapsed = safeNow * 0.001;
      const era = activeEraRef.current;
      const camp = ERA_CAMPS[era];
      const activeVehicle = getVehicleRoot(era);

      // 1. Clamp pan bounds & update camera (Overview vs Over-the-Shoulder Rider View)
      const usePovCamera =
        cameraModeRef.current === 'pov' &&
        (explorerState === 'walking_to_horse' ||
          explorerState === 'riding' ||
          explorerState === 'at_hut' ||
          explorerState === 'returning_to_stable');

      // 1. Smoothly blend Morning / Afternoon / Night atmosphere lighting, sky, sea & stars
      const preset = ATMOSPHERE_PRESETS[atmosphereRef.current];
      const atmoChanged = lastAtmoSeen !== atmosphereRef.current;
      if (atmoChanged) {
        lastAtmoSeen = atmosphereRef.current;
        if (useShadows) renderer.shadowMap.needsUpdate = true;
      }
      const atmoLerp = 1 - Math.exp(-3.4 * dt);
      _atmoSkyTarget.setHex(usePovCamera ? preset.riderSkyHex : preset.overviewSkyHex);
      _atmoFogTarget.setHex(usePovCamera ? preset.riderFogHex : preset.overviewFogHex);
      bgColor.lerp(_atmoSkyTarget, atmoLerp);
      sceneFog.color.lerp(_atmoFogTarget, atmoLerp);

      _atmoColorTmp.setHex(preset.sunColorHex);
      sunLight.color.lerp(_atmoColorTmp, atmoLerp);
      sunLight.intensity = THREE.MathUtils.damp(
        sunLight.intensity,
        preset.sunIntensity,
        3.4,
        dt,
      );
      _atmoVecTmp.set(preset.sunPos[0], preset.sunPos[1], preset.sunPos[2]);
      sunLight.position.lerp(_atmoVecTmp, atmoLerp);

      celestialMesh.position.copy(sunLight.position).normalize().multiplyScalar(98);
      _atmoColorTmp.setHex(preset.celestialHex);
      celestialMat.color.lerp(_atmoColorTmp, atmoLerp);
      _atmoColorTmp.setHex(preset.celestialEmissiveHex);
      celestialMat.emissive.lerp(_atmoColorTmp, atmoLerp);

      _atmoColorTmp.setHex(preset.hemiSkyHex);
      hemiLight.color.lerp(_atmoColorTmp, atmoLerp);
      _atmoColorTmp.setHex(preset.hemiGroundHex);
      hemiLight.groundColor.lerp(_atmoColorTmp, atmoLerp);
      hemiLight.intensity = THREE.MathUtils.damp(
        hemiLight.intensity,
        preset.hemiIntensity + (envRT ? 0 : 0.16),
        3.4,
        dt,
      );

      if (envRT) {
        scene.environmentIntensity = THREE.MathUtils.damp(scene.environmentIntensity, preset.envIntensity, 3.4, dt);
      }
      renderer.toneMappingExposure = THREE.MathUtils.damp(renderer.toneMappingExposure, preset.exposure, 3.4, dt);

      _atmoColorTmp.setHex(preset.waterHex);
      mats.water.color.lerp(_atmoColorTmp, atmoLerp);
      mats.windowGlow.emissiveIntensity = THREE.MathUtils.damp(
        mats.windowGlow.emissiveIntensity,
        preset.windowEmissive,
        3.4,
        dt,
      );
      mats.fireFlame.emissiveIntensity = THREE.MathUtils.damp(
        mats.fireFlame.emissiveIntensity,
        preset.flameEmissive,
        3.4,
        dt,
      );

      starMat.opacity = THREE.MathUtils.damp(starMat.opacity, preset.starOpacity, 3.0, dt);
      starField.visible = starMat.opacity > 0.01;
      if (starField.visible && !prefersReducedMotion) {
        starField.rotation.y += dt * 0.005;
      }

      for (let li = 0; li < nightLights.length; li++) {
        nightLights[li].intensity = THREE.MathUtils.damp(
          nightLights[li].intensity,
          preset.nightLightIntensity,
          3.4,
          dt,
        );
      }

      if (!usePovCamera) {
        if (wasInPov) {
          wasInPov = false;
          syncCameraMode('overview');
        }
        const viewWNow = liveViewW;
        const viewHNow = liveViewH;
        const camScaleNow = getResponsiveCamScale(viewWNow, viewHNow);
        sceneFog.near = THREE.MathUtils.damp(sceneFog.near, 72 * camScaleNow, 5.5, dt);
        sceneFog.far = THREE.MathUtils.damp(sceneFog.far, 190 * camScaleNow, 5.5, dt);

        controls.enabled = true;
        controls.target.x = THREE.MathUtils.clamp(controls.target.x, -34.0, 50.0);
        controls.target.z = THREE.MathUtils.clamp(controls.target.z, -25.0, 44.0);
        controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.2, 1.0);

        if (cameraAutoGlide) {
          const lerpAlpha = 1 - Math.exp(-5.6 * dt);
          _deltaTarget.copy(_camDesiredTarget).sub(controls.target).multiplyScalar(lerpAlpha);
          controls.target.add(_deltaTarget);
          camera.position.add(_deltaTarget);
          if (_camDesiredTarget.distanceTo(controls.target) < 0.03) {
            cameraAutoGlide = false;
          }
        }
        const targetOverviewFov = getOverviewFov(viewWNow, viewHNow);
        if (Math.abs(camera.fov - targetOverviewFov) > 0.08) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetOverviewFov, 7, dt);
          camera.updateProjectionMatrix();
        }
        controls.update();
      } else {
        wasInPov = true;
        controls.enabled = false;
        sceneFog.near = THREE.MathUtils.damp(sceneFog.near, 42, 5.5, dt);
        sceneFog.far = THREE.MathUtils.damp(sceneFog.far, 108, 5.5, dt);
      }

      // 3. Ambient village & nature animations
      const ambientRate = prefersReducedMotion ? 0.25 : 1.0;
      mats.windTime.value = elapsed * ambientRate;
      for (const blades of world.windmillBlades) {
        blades.rotation.z -= dt * 0.95 * ambientRate;
      }
      for (const wheel of world.waterwheels) {
        wheel.rotation.x += dt * 1.15 * ambientRate;
      }
      if (mats.water.map) {
        mats.water.map.offset.x = (elapsed * 0.14 * ambientRate) % 1;
      }

      const activeAtmo = atmosphereRef.current;
      const isNightNow = activeAtmo === 'night';
      const isMorningNow = activeAtmo === 'morning';
      const reflectionStrength = isNightNow ? 0.56 : isMorningNow ? 0.72 : 0.68;
      _sunDirTmp.copy(sunLight.position).normalize();
      skyDome.update(elapsed * ambientRate, _sunDirTmp, activeAtmo, dt);
      planarWater.update(
        elapsed * ambientRate,
        mats.water.color,
        _sunDirTmp,
        sunLight.color,
        sceneFog.color,
        sceneFog.near,
        sceneFog.far,
        reflectionStrength,
      );
      particleSystem.update(elapsed * ambientRate, isNightNow, isMorningNow);
      volumetricRig.update(elapsed * ambientRate, sunLight.position, sunLight.color, activeAtmo);

      // Campfire & stew flicker
      world.campfire.flameOuter.scale.set(
        1 + Math.sin(elapsed * 11) * 0.08,
        0.92 + Math.sin(elapsed * 15) * 0.18,
        1 + Math.cos(elapsed * 12) * 0.08,
      );
      world.campfire.flameInner.scale.set(
        1 + Math.cos(elapsed * 14) * 0.09,
        0.9 + Math.cos(elapsed * 17) * 0.22,
        1 + Math.sin(elapsed * 13) * 0.09,
      );
      world.campfire.stewSurface.scale.setScalar(0.96 + Math.sin(elapsed * 5.2) * 0.04);
      if (world.campfire.fireLight) {
        world.campfire.fireLight.intensity =
          2.25 + Math.sin(elapsed * 13) * 0.35 + Math.cos(elapsed * 21) * 0.15;
      }

      // 4. Selection ring highlight (hovered building/label takes immediate priority so clicks feel unambiguous)
      const hoverFocusId = hoveredLabelIdRef.current || hoveredStopId;
      const ringTargetId = hoverFocusId || walkingIdRef.current || activeIdRef.current;
      if (ringTargetId) {
        const st = stopMap.get(ringTargetId);
        if (st) {
          const p = getStopPlacement(st, era);
          world.selectionRing.visible = true;
          world.selectionRing.position.set(p.position[0], 0.045, p.position[1]);
          const baseScale = st.architecture === 'castle' ? 1.48 : 1;
          const pulse = (1 + Math.sin(elapsed * 3.5) * 0.045) * baseScale;
          world.selectionRing.scale.set(pulse, pulse, 1);
        }
      } else {
        world.selectionRing.visible = false;
      }

      // 5. Explorer & Era Vehicle state machine (Horse in Day | Modern Car in Afternoon | Evening Car in Evening)
      const rotateToward = (obj: THREE.Object3D, targetYaw: number, turnSpeed: number) => {
        let diff = targetYaw - obj.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        obj.rotation.y += diff * Math.min(1, dt * turnSpeed);
        return diff;
      };

      const animateVehicleIdle = () => {
        const settle = Math.min(1, dt * 10);
        world.rider.frontLeftLeg.rotation.x *= 1 - settle;
        world.rider.frontRightLeg.rotation.x *= 1 - settle;
        world.rider.backLeftLeg.rotation.x *= 1 - settle;
        world.rider.backRightLeg.rotation.x *= 1 - settle;
        world.rider.horseBody.rotation.x *= 1 - settle;
        world.rider.horseBody.position.y = Math.sin(elapsed * 2.1) * 0.012;
        world.rider.neckPivot.rotation.x = Math.sin(elapsed * 1.4) * 0.06;
        world.rider.tailPivot.rotation.x = Math.sin(elapsed * 2.6) * 0.08;
        world.rider.riderMounted.rotation.x *= 1 - settle;
      };

      const stepManWalkToward = (tx: number, tz: number, speed: number): boolean => {
        const mx = world.manOnFoot.root.position.x;
        const mz = world.manOnFoot.root.position.z;
        const dx = tx - mx;
        const dz = tz - mz;
        const dist = Math.hypot(dx, dz);

        if (dist <= 0.14) {
          world.manOnFoot.root.position.x = tx;
          world.manOnFoot.root.position.z = tz;
          return true;
        }

        const step = Math.min(dist, speed * dt);
        world.manOnFoot.root.position.x += (dx / dist) * step;
        world.manOnFoot.root.position.z += (dz / dist) * step;
        rotateToward(world.manOnFoot.root, Math.atan2(dx, dz), 14);

        walkPhase += dt * 13.5;
        world.manOnFoot.body.position.y = Math.abs(Math.cos(walkPhase)) * 0.045;
        world.manOnFoot.leftLeg.rotation.x = Math.sin(walkPhase) * 0.56;
        world.manOnFoot.rightLeg.rotation.x = -Math.sin(walkPhase) * 0.56;
        world.manOnFoot.leftArm.rotation.x = -Math.sin(walkPhase) * 0.48;
        world.manOnFoot.rightArm.rotation.x = Math.sin(walkPhase) * 0.48;
        world.manOnFoot.rightArm.rotation.z = 0;
        world.manOnFoot.head.rotation.x *= 0.85;
        return false;
      };

      const paceCfg = getRidePaceConfig(ridePaceRef.current);

      if (explorerState === 'camp_cooking') {
        world.manOnFoot.root.visible = true;
        world.manOnFoot.spoon.visible = true;
        setDriverVisible(era, false);
        rotateToward(world.manOnFoot.root, fireYaw, 10);
        rotateToward(activeVehicle, camp.stallYaw, 8);
        animateVehicleIdle();

        // Seated by campfire, stirring stew pot
        world.manOnFoot.body.position.y = -0.17;
        world.manOnFoot.leftLeg.rotation.x = -1.32;
        world.manOnFoot.rightLeg.rotation.x = -1.32;
        world.manOnFoot.leftArm.rotation.x = -0.32 + Math.sin(elapsed * 2.1) * 0.04;
        world.manOnFoot.rightArm.rotation.x = -1.12 + Math.sin(elapsed * 3.8) * 0.16;
        world.manOnFoot.rightArm.rotation.z = 0.14 + Math.cos(elapsed * 3.8) * 0.12;
        world.manOnFoot.head.rotation.x = 0.16 + Math.sin(elapsed * 1.9) * 0.05;
      } else if (explorerState === 'walking_to_horse') {
        animateVehicleIdle();
        const mountWalkSpeed = cameraModeRef.current === 'pov' ? 2.8 : 4.8;
        const arrivedMount = stepManWalkToward(camp.mountPos[0], camp.mountPos[1], mountWalkSpeed);
        if (arrivedMount) {
          world.manOnFoot.root.visible = false;
          setDriverVisible(era, true);

          const destStop = pendingStopId ? stopMap.get(pendingStopId) : null;
          if (destStop) {
            const p = getStopPlacement(destStop, era);
            currentTargetId = destStop.id;
            pendingStopId = null;
            waypoints.length = 0;
            waypoints.push(new THREE.Vector2(camp.mountPos[0], camp.mountPos[1]));
            pushRideRoute(
              camp.mountPos[0],
              camp.mountPos[1],
              p.doorPosition[0],
              p.doorPosition[1],
              era,
            );
            activeRoutePlan = buildRoutePlan(
              era,
              activeVehicle.position.x,
              activeVehicle.position.z,
              waypoints.map((w) => ({ x: w.x, z: w.y })),
            );
            rideElapsedSec = 0;
            explorerState = 'riding';
            updateRouteRibbon(activeVehicle.position.x, activeVehicle.position.z, era);
          } else {
            world.manOnFoot.root.visible = true;
            setDriverVisible(era, false);
            explorerState = 'walking_to_fire';
          }
        }
      } else if (explorerState === 'walking_to_fire') {
        rotateToward(activeVehicle, camp.stallYaw, 8);
        animateVehicleIdle();
        const arrivedBench = stepManWalkToward(camp.seatPos[0], camp.seatPos[1], 4.6);
        if (arrivedBench) {
          explorerState = 'camp_cooking';
        }
      } else if (
        (explorerState === 'riding' || explorerState === 'returning_to_stable') &&
        waypoints.length > 0
      ) {
        if (explorerState === 'riding' && isRidePausedRef.current) {
          animateVehicleIdle();
          steerBank = THREE.MathUtils.damp(steerBank, 0, 8, dt);
        } else {
          if (explorerState === 'riding') {
            rideElapsedSec += dt;
          }
          const wp = waypoints[0];
          const rx = activeVehicle.position.x;
          const rz = activeVehicle.position.z;
          const dx = wp.x - rx;
          const dz = wp.y - rz;
          const dist = Math.hypot(dx, dz);

          const rideSpeed = cameraModeRef.current === 'pov' ? paceCfg.worldSpeed : 6.4;
          if (dist <= 0.2) {
            activeVehicle.position.x = wp.x;
            activeVehicle.position.z = wp.y;
            waypoints.shift();

            if (waypoints.length === 0) {
              routeMesh.visible = false;
              destBeaconMesh.visible = false;
              if (explorerState === 'riding') {
                explorerState = 'at_hut';
                const arrivedId = currentTargetId;
                if (arrivedId) {
                  const st = stopMap.get(arrivedId);
                  if (st) {
                    const p = getStopPlacement(st, era);
                    activeVehicle.rotation.y = Math.atan2(
                      p.position[0] - activeVehicle.position.x,
                      p.position[1] - activeVehicle.position.z,
                    );
                    if (cameraModeRef.current === 'pov' && activeRoutePlan) {
                      callbacksRef.current.onRideCompleted?.({
                        stopId: st.id,
                        stopTitle: st.title,
                        era,
                        distanceM: Math.max(15, Math.round(activeRoutePlan.totalWorldDist * 14)),
                        durationSec: Math.max(1, Math.round(rideElapsedSec)),
                        rating: null,
                      });
                    }
                  }
                  callbacksRef.current.onTelemetryUpdate?.(null);
                  if (cameraModeRef.current === 'pov' || walkingIdRef.current === arrivedId) {
                    callbacksRef.current.onArriveStop(arrivedId);
                  }
                }
              } else {
                // Arrived back inside stable -> dismount & walk to campfire seat
                activeVehicle.rotation.y = camp.stallYaw;
                setDriverVisible(era, false);
                world.manOnFoot.root.position.set(camp.mountPos[0], 0, camp.mountPos[1]);
                world.manOnFoot.spoon.visible = false;
                world.manOnFoot.body.position.y = 0;
                world.manOnFoot.root.visible = true;
                explorerState = 'walking_to_fire';
              }
            } else {
              updateRouteRibbon(activeVehicle.position.x, activeVehicle.position.z, era);
            }
          } else {
            const step = Math.min(dist, rideSpeed * dt);
            activeVehicle.position.x += (dx / dist) * step;
            activeVehicle.position.z += (dz / dist) * step;

            const bzOff = (activeVehicle.position.z - 17.8) / 3.4;
            if (Math.abs(activeVehicle.position.x + 2.5) < 1.15 && Math.abs(bzOff) < 1.0) {
              activeVehicle.position.y = 0.24 + (1 - bzOff * bzOff) * 0.72;
            } else {
              activeVehicle.position.y = 0;
            }

            const yawDiff = rotateToward(activeVehicle, Math.atan2(dx, dz), 9.5);
            steerBank = THREE.MathUtils.damp(steerBank, THREE.MathUtils.clamp(yawDiff, -0.45, 0.45), 10, dt);

            gallopPhase += dt * (rideSpeed * 3.15);
            world.rider.frontLeftLeg.rotation.x = Math.sin(gallopPhase) * 0.72;
            world.rider.frontRightLeg.rotation.x = Math.sin(gallopPhase + 0.55) * 0.72;
            world.rider.backLeftLeg.rotation.x = Math.sin(gallopPhase + Math.PI) * 0.68;
            world.rider.backRightLeg.rotation.x = Math.sin(gallopPhase + Math.PI + 0.55) * 0.68;
            world.rider.horseBody.position.y = Math.abs(Math.sin(gallopPhase)) * 0.065;
            world.rider.horseBody.rotation.x = Math.cos(gallopPhase) * 0.045;
            world.rider.neckPivot.rotation.x = Math.sin(gallopPhase - 0.45) * 0.09;
            world.rider.tailPivot.rotation.x = 0.25 + Math.sin(gallopPhase * 1.1) * 0.18;
            world.rider.riderMounted.rotation.x = 0.1 + Math.cos(gallopPhase) * 0.04;

            if (explorerState === 'riding') {
              updateRouteRibbon(activeVehicle.position.x, activeVehicle.position.z, era);
            }
          }
        }
      } else {
        animateVehicleIdle();
        steerBank = THREE.MathUtils.damp(steerBank, 0, 8, dt);
      }

      // 5a. Update earthy hoof-dust puffs while galloping
      const isGalloping =
        (explorerState === 'riding' || explorerState === 'returning_to_stable') &&
        waypoints.length > 0 &&
        !(explorerState === 'riding' && isRidePausedRef.current) &&
        !prefersReducedMotion;
      if (isGalloping) {
        dustSpawnAccum += dt;
        if (dustSpawnAccum >= 0.055) {
          dustSpawnAccum = 0;
          const dp = dustParticles[dustCursor % DUST_COUNT];
          dustCursor++;
          const hyaw = world.rider.root.rotation.y;
          const sideJitter = ((dustCursor % 3) - 1) * 0.16;
          dp.x = world.rider.root.position.x - Math.sin(hyaw) * 0.48 - Math.cos(hyaw) * sideJitter;
          dp.y = 0.07;
          dp.z = world.rider.root.position.z - Math.cos(hyaw) * 0.48 + Math.sin(hyaw) * sideJitter;
          dp.vx = -Math.sin(hyaw) * 0.55 + sideJitter * 0.6;
          dp.vz = -Math.cos(hyaw) * 0.55 - sideJitter * 0.6;
          dp.life = 0;
        }
      }
      let hasLiveDust = false;
      for (let i = 0; i < DUST_COUNT; i++) {
        const dp = dustParticles[i];
        if (dp.life < dp.maxLife) {
          dp.life += dt;
          if (dp.life < dp.maxLife) {
            hasLiveDust = true;
            dp.x += dp.vx * dt;
            dp.y += 0.34 * dt;
            dp.z += dp.vz * dt;
          }
        }
      }
      if (hasLiveDust || anyDustActive) {
        for (let i = 0; i < DUST_COUNT; i++) {
          const dp = dustParticles[i];
          if (dp.life < dp.maxLife) {
            const t = dp.life / dp.maxLife;
            const s = (1 - t) * (0.65 + t * 0.85);
            _dustDummy.position.set(dp.x, dp.y, dp.z);
            _dustDummy.scale.setScalar(s);
          } else {
            _dustDummy.position.set(0, -10, 0);
            _dustDummy.scale.setScalar(0.001);
          }
          _dustDummy.updateMatrix();
          hoofDustMesh.setMatrixAt(i, _dustDummy.matrix);
        }
        hoofDustMesh.instanceMatrix.needsUpdate = true;
        anyDustActive = hasLiveDust;
      }

      // 5b. Position & animate elevated chase Rider View camera + emit live telemetry
      if (!isPovDragging) {
        peekYaw = THREE.MathUtils.damp(peekYaw, 0, 2.4, dt);
        peekPitch = THREE.MathUtils.damp(peekPitch, 0, 2.8, dt);
      }

      if (usePovCamera) {
        const subject = explorerState === 'walking_to_horse' ? world.manOnFoot.root : world.rider.root;
        const isMoving =
          (explorerState === 'riding' || explorerState === 'returning_to_stable' || explorerState === 'walking_to_horse') &&
          !isRidePausedRef.current;

        let yawDelta = subject.rotation.y - trailYaw;
        while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
        while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
        trailYaw += yawDelta * Math.min(1, dt * 3.6);

        const camYaw = trailYaw + peekYaw;
        const fwdX = Math.sin(camYaw);
        const fwdZ = Math.cos(camYaw);
        const rightX = -Math.cos(camYaw);
        const rightZ = Math.sin(camYaw);

        const isAtStop = explorerState === 'at_hut';
        const isWalkingMount = explorerState === 'walking_to_horse';
        const followDist = isAtStop ? 8.8 : isWalkingMount ? 6.0 : 8.2;
        const shoulderOffset = isAtStop ? -1.4 : isWalkingMount ? 0.7 : 0.6;
        const baseEyeY = isAtStop ? 5.2 : isWalkingMount ? 3.8 : 4.9;
        const cadenceBob =
          isMoving && !isWalkingMount
            ? Math.abs(Math.sin(gallopPhase)) * 0.02
            : Math.sin(elapsed * 2.0) * 0.005;

        _povEyeTarget.set(
          subject.position.x - fwdX * followDist + rightX * shoulderOffset,
          Math.max(1.8, baseEyeY + cadenceBob + peekPitch * 1.4),
          subject.position.z - fwdZ * followDist + rightZ * shoulderOffset,
        );
        camera.position.lerp(_povEyeTarget, 1 - Math.exp(-7.5 * dt));

        const lookAhead = isWalkingMount ? 2.6 : 3.2;
        let desiredLookX = subject.position.x + fwdX * lookAhead + rightX * 0.14;
        let desiredLookY = (isAtStop ? 1.2 : 1.05) + peekPitch * 3.4;
        let desiredLookZ = subject.position.z + fwdZ * lookAhead + rightZ * 0.14;

        if (isAtStop && currentTargetId) {
          const arrivedStop = stopMap.get(currentTargetId);
          if (arrivedStop) {
            const sp = getStopPlacement(arrivedStop, era);
            const drawerShift = liveViewW >= 640 ? 1.5 : 0;
            desiredLookX = (subject.position.x + sp.position[0]) * 0.5 + rightX * drawerShift;
            desiredLookZ = (subject.position.z + sp.position[1]) * 0.5 + rightZ * drawerShift;
            desiredLookY = 1.3 + peekPitch * 3.0;
          }
        }

        _povLookCurrent.x = THREE.MathUtils.damp(_povLookCurrent.x, desiredLookX, 8, dt);
        _povLookCurrent.y = THREE.MathUtils.damp(_povLookCurrent.y, desiredLookY, 8, dt);
        _povLookCurrent.z = THREE.MathUtils.damp(_povLookCurrent.z, desiredLookZ, 8, dt);
        camera.lookAt(_povLookCurrent);

        const targetPovFov = 44;
        if (Math.abs(camera.fov - targetPovFov) > 0.08) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetPovFov, 6, dt);
          camera.updateProjectionMatrix();
        }

        world.rider.root.visible = true;
      } else {
        world.rider.root.visible = true;
      }

      if (cameraModeRef.current === 'pov' && explorerState === 'riding' && currentTargetId) {
        if (now - lastTelemetryEmit >= 120) {
          lastTelemetryEmit = now;
          const targetStop = stopMap.get(currentTargetId) ?? null;
          const activeRideSpeed = paceCfg.worldSpeed;
          const activeKmh = paceCfg.speedKmh;
          const snap = computeRideTelemetry(
            activeRoutePlan,
            era,
            targetStop,
            activeVehicle.position.x,
            activeVehicle.position.z,
            activeVehicle.rotation.y,
            waypoints.length,
            rideElapsedSec,
            isRidePausedRef.current,
            activeRideSpeed,
            activeKmh,
          );
          callbacksRef.current.onTelemetryUpdate?.(snap);
        }
      } else if (lastTelemetryEmit !== 0) {
        lastTelemetryEmit = 0;
        callbacksRef.current.onTelemetryUpdate?.(null);
      }

      destBeamMesh.visible = destBeaconMesh.visible && usePovCamera;
      if (destBeaconMesh.visible) {
        const pulseScale = 1 + Math.sin(elapsed * 4.5) * 0.14;
        destBeaconMesh.scale.set(pulseScale, pulseScale, 1);
      }

      // 6. Animate roaming animals (sheep, cows, woodland deer & stalking predators - Day Village only)
      if (era === 'day') {
        for (let i = 0; i < world.animals.length; i++) {
          const a = world.animals[i];
          if (a.tailPivot) {
            a.tailPivot.rotation.y = Math.sin(elapsed * 5.4 + a.phase) * 0.28;
          }

          // Check predator stalking & prey evasion in woodland fringes
          let chaseTarget: { x: number; z: number; dist: number } | null = null;
          let fleeFrom: { x: number; z: number; dist: number } | null = null;

          if (a.kind === 'predator') {
            let bestDist = 7.2;
            for (let j = 0; j < world.animals.length; j++) {
              const other = world.animals[j];
              if (other.kind !== 'prey') continue;
              const d = Math.hypot(other.root.position.x - a.root.position.x, other.root.position.z - a.root.position.z);
              if (d < bestDist && Math.hypot(other.root.position.x - a.homeX, other.root.position.z - a.homeZ) <= a.roamRadius + 3.2) {
                bestDist = d;
                chaseTarget = { x: other.root.position.x, z: other.root.position.z, dist: d };
              }
            }
          } else if (a.kind === 'prey') {
            let closestThreat = 4.2;
            for (let j = 0; j < world.animals.length; j++) {
              const other = world.animals[j];
              if (other.kind !== 'predator') continue;
              const d = Math.hypot(other.root.position.x - a.root.position.x, other.root.position.z - a.root.position.z);
              if (d < closestThreat) {
                closestThreat = d;
                fleeFrom = { x: other.root.position.x, z: other.root.position.z, dist: d };
              }
            }
            for (let j = 0; j < world.townNpcs.length; j++) {
              const npc = world.townNpcs[j];
              if (npc.kind !== 'hunter') continue;
              const d = Math.hypot(npc.root.position.x - a.root.position.x, npc.root.position.z - a.root.position.z);
              if (d < closestThreat) {
                closestThreat = d;
                fleeFrom = { x: npc.root.position.x, z: npc.root.position.z, dist: d };
              }
            }
          }

          if (fleeFrom && fleeFrom.dist > 0.05) {
            // Flee rapidly away from predator or hunter
            a.pauseTimer = 0;
            const awayX = (a.root.position.x - fleeFrom.x) / fleeFrom.dist;
            const awayZ = (a.root.position.z - fleeFrom.z) / fleeFrom.dist;
            const candX = a.root.position.x + awayX * 2.2;
            const candZ = a.root.position.z + awayZ * 2.2;
            if (isSafeAnimalSpot(candX, candZ, era) && Math.hypot(candX - a.homeX, candZ - a.homeZ) <= a.roamRadius + 2.4) {
              a.targetX = candX;
              a.targetZ = candZ;
            }
          } else if (chaseTarget) {
            if (chaseTarget.dist > 1.35 && isSafeAnimalSpot(chaseTarget.x, chaseTarget.z, era)) {
              a.pauseTimer = 0;
              a.targetX = chaseTarget.x;
              a.targetZ = chaseTarget.z;
            } else {
              // Hold stalking crouch just shy of prey so animals never overlap
              a.pauseTimer = 0.35;
            }
          }

          if (a.pauseTimer > 0) {
            a.pauseTimer -= dt;
            if (a.kind === 'predator') {
              // Alert scanning/stalking posture instead of grass grazing
              a.headPivot.rotation.x = 0.14 + Math.sin(elapsed * 2.1 + a.phase) * 0.08;
              a.headPivot.rotation.y = Math.sin(elapsed * 1.3 + a.phase) * 0.32;
            } else {
              // Lower head gently to graze
              a.headPivot.rotation.x = 0.45 + Math.sin(elapsed * 3.4 + a.phase) * 0.12;
              a.headPivot.rotation.y *= 0.85;
            }
            for (const leg of a.legs) leg.rotation.x *= 0.85;
            if (a.pauseTimer <= 0) {
              for (let attempt = 0; attempt < 6; attempt++) {
                const ang = Math.random() * Math.PI * 2;
                const rad = 0.6 + Math.random() * a.roamRadius;
                const nx = a.homeX + Math.cos(ang) * rad;
                const nz = a.homeZ + Math.sin(ang) * rad;
                if (isSafeAnimalSpot(nx, nz, era)) {
                  a.targetX = nx;
                  a.targetZ = nz;
                  break;
                }
              }
            }
          } else {
            const adx = a.targetX - a.root.position.x;
            const adz = a.targetZ - a.root.position.z;
            const adist = Math.hypot(adx, adz);
            if (adist < 0.14) {
              a.pauseTimer = a.kind === 'predator' ? 0.9 + Math.random() * 1.4 : 1.6 + Math.random() * 2.4;
            } else {
              const fx = adx / adist;
              const fz = adz / adist;
              let animalBlocked = false;
              for (let j = 0; j < world.animals.length; j++) {
                if (j === i) continue;
                const other = world.animals[j];
                const ox = other.root.position.x - a.root.position.x;
                const oz = other.root.position.z - a.root.position.z;
                const oDist = Math.hypot(ox, oz);
                if (oDist < 1.05 && (ox * fx + oz * fz) / Math.max(0.001, oDist) > 0.2) {
                  animalBlocked = true;
                  break;
                }
              }

              if (animalBlocked) {
                for (const leg of a.legs) leg.rotation.x *= 0.85;
                a.pauseTimer = 0.35;
              } else {
                const moveSpeed =
                  fleeFrom
                    ? a.speed * 1.7
                    : chaseTarget
                      ? a.speed * 1.38
                      : a.speed;
                const step = Math.min(adist, moveSpeed * dt);
                a.root.position.x += fx * step;
                a.root.position.z += fz * step;
                a.root.position.y = getTerrainHeight(a.root.position.x, a.root.position.z);

                const targetYaw = Math.atan2(adx, adz);
                let yDiff = targetYaw - a.root.rotation.y;
                while (yDiff > Math.PI) yDiff -= Math.PI * 2;
                while (yDiff < -Math.PI) yDiff += Math.PI * 2;
                a.root.rotation.y += yDiff * Math.min(1, dt * 6);

                a.headPivot.rotation.x = chaseTarget ? 0.24 : fleeFrom ? -0.16 : a.headPivot.rotation.x * 0.9;
                a.headPivot.rotation.y *= 0.88;
                a.phase += dt * (moveSpeed * 10);
                const swing = Math.sin(a.phase) * 0.48;
                a.legs[0].rotation.x = swing;
                a.legs[3].rotation.x = swing;
                a.legs[1].rotation.x = -swing;
                a.legs[2].rotation.x = -swing;
              }
            }
          }
        }
      }

      // 6b. Animate bustling town NPCs (merchants, shoppers, nobles, blacksmith, sparring soldiers, patrols & walkers)
      for (let i = 0; i < world.townNpcs.length; i++) {
        const npc = world.townNpcs[i];
        const t = elapsed * ambientRate + npc.phase;
        if (npc.kind === 'merchant' || npc.kind === 'villager') {
          npc.torso.rotation.y = Math.sin(t * 1.4) * 0.16;
          npc.leftArm.rotation.x = -0.35 + Math.sin(t * 2.2) * 0.24;
          npc.rightArm.rotation.x = -0.38 + Math.cos(t * 2.1) * 0.28;
        } else if (npc.kind === 'performer') {
          npc.torso.rotation.y = Math.sin(t * 2.4) * 0.25;
          npc.torso.rotation.x = 0.06 + Math.abs(Math.sin(t * 4.2)) * 0.08;
          npc.leftArm.rotation.x = -0.68 + Math.sin(t * 4.2) * 0.24;
          npc.rightArm.rotation.x = -0.58 + Math.cos(t * 6.4) * 0.34;
        } else if (npc.kind === 'smith') {
          const strike = Math.pow(Math.max(0, Math.sin(t * 3.6)), 2);
          npc.torso.rotation.x = 0.12 + strike * 0.28;
          npc.rightArm.rotation.x = -1.35 + strike * 1.1;
          npc.leftArm.rotation.x = -0.42;
        } else if (npc.kind === 'soldier_spar') {
          const lunge = Math.sin(t * 3.8);
          npc.torso.rotation.y = lunge * 0.22;
          npc.rightArm.rotation.x = -0.78 + lunge * 0.56;
          npc.leftArm.rotation.x = -0.65 - lunge * 0.2;
          npc.leftLeg.rotation.x = lunge * 0.22;
          npc.rightLeg.rotation.x = -lunge * 0.22;
        } else if (npc.kind === 'guard') {
          npc.torso.rotation.y = Math.sin(t * 0.7) * 0.14;
          npc.rightArm.rotation.x = -0.45 + Math.sin(t * 0.9) * 0.06;
        } else if (
          (npc.kind === 'patrol' || npc.kind === 'walker' || npc.kind === 'hunter') &&
          npc.waypoints &&
          npc.waypoints.length > 1
        ) {
          // Woodland hunters pause periodically or when game is near to aim their bow
          let aimTarget: { x: number; z: number } | null = null;
          let isAiming = false;
          if (npc.kind === 'hunter') {
            let bestGame = 6.8;
            for (let g = 0; g < world.animals.length; g++) {
              const an = world.animals[g];
              if (an.kind !== 'prey' && an.kind !== 'predator') continue;
              const gd = Math.hypot(an.root.position.x - npc.root.position.x, an.root.position.z - npc.root.position.z);
              if (gd < bestGame) {
                bestGame = gd;
                aimTarget = { x: an.root.position.x, z: an.root.position.z };
              }
            }
            isAiming = Boolean(aimTarget) || Math.sin(t * 0.48) > 0.58;
          }

          if (isAiming) {
            const lookX = aimTarget ? aimTarget.x - npc.root.position.x : npc.waypoints[npc.wpIdx ?? 0][0] - npc.root.position.x;
            const lookZ = aimTarget ? aimTarget.z - npc.root.position.z : npc.waypoints[npc.wpIdx ?? 0][1] - npc.root.position.z;
            const targetYaw = Math.atan2(lookX, lookZ);
            let yDiff = targetYaw - npc.root.rotation.y;
            while (yDiff > Math.PI) yDiff -= Math.PI * 2;
            while (yDiff < -Math.PI) yDiff += Math.PI * 2;
            npc.root.rotation.y += yDiff * Math.min(1, dt * 6);

            npc.torso.rotation.x = 0.08;
            npc.leftArm.rotation.x = -1.26;
            npc.rightArm.rotation.x = -1.12 + Math.sin(t * 2.4) * 0.1;
            npc.rightArm.rotation.y = 0.36;
            npc.leftLeg.rotation.x *= 0.82;
            npc.rightLeg.rotation.x *= 0.82;
            continue;
          }

          if (npc.kind === 'hunter') {
            npc.torso.rotation.x *= 0.85;
            npc.rightArm.rotation.y *= 0.85;
          }

          const wps = npc.waypoints;
          const idx = npc.wpIdx ?? 0;
          const target = wps[idx];
          const ndx = target[0] - npc.root.position.x;
          const ndz = target[1] - npc.root.position.z;
          const ndist = Math.hypot(ndx, ndz);
          const spd = (npc.speed ?? 1.05) * ambientRate;
          if (ndist < 0.14) {
            npc.wpIdx = (idx + 1) % wps.length;
          } else if (spd > 0) {
            const fx = ndx / ndist;
            const fz = ndz / ndist;
            let blocked = false;

            // Yield to horse & rider
            const rx = world.rider.root.position.x - npc.root.position.x;
            const rz = world.rider.root.position.z - npc.root.position.z;
            const rDist = Math.hypot(rx, rz);
            if (rDist < 1.55 && (rDist < 0.85 || (rx * fx + rz * fz) / Math.max(0.001, rDist) > 0.15)) {
              blocked = true;
            }

            // Yield to walking explorer when visible
            if (!blocked && world.manOnFoot.root.visible) {
              const mx = world.manOnFoot.root.position.x - npc.root.position.x;
              const mz = world.manOnFoot.root.position.z - npc.root.position.z;
              const mDist = Math.hypot(mx, mz);
              if (mDist < 1.05 && (mDist < 0.65 || (mx * fx + mz * fz) / Math.max(0.001, mDist) > 0.15)) {
                blocked = true;
              }
            }

            // Yield to other town NPCs (index tie-breaker prevents moving deadlocks)
            if (!blocked) {
              for (let j = 0; j < world.townNpcs.length; j++) {
                if (j === i) continue;
                const other = world.townNpcs[j];
                const ox = other.root.position.x - npc.root.position.x;
                const oz = other.root.position.z - npc.root.position.z;
                const oDist = Math.hypot(ox, oz);
                const otherMoves = other.kind === 'patrol' || other.kind === 'walker';
                const minGap = otherMoves ? 0.95 : 0.88;
                if (oDist < minGap) {
                  const dot = (ox * fx + oz * fz) / Math.max(0.001, oDist);
                  if (dot > 0.2 && (!otherMoves || i > j || oDist < 0.58)) {
                    blocked = true;
                    break;
                  }
                }
              }
            }

            // Yield to passing horse-drawn town carriages
            if (!blocked) {
              for (let c = 0; c < world.carriages.length; c++) {
                const car = world.carriages[c];
                const cx = car.root.position.x - npc.root.position.x;
                const cz = car.root.position.z - npc.root.position.z;
                const cDist = Math.hypot(cx, cz);
                if (cDist < 2.2 && (cDist < 1.25 || (cx * fx + cz * fz) / Math.max(0.001, cDist) > 0.12)) {
                  blocked = true;
                  break;
                }
              }
            }

            const targetYaw = Math.atan2(ndx, ndz);
            let yDiff = targetYaw - npc.root.rotation.y;
            while (yDiff > Math.PI) yDiff -= Math.PI * 2;
            while (yDiff < -Math.PI) yDiff += Math.PI * 2;
            npc.root.rotation.y += yDiff * Math.min(1, dt * 6);

            if (blocked) {
              npc.leftLeg.rotation.x *= 0.82;
              npc.rightLeg.rotation.x *= 0.82;
              npc.leftArm.rotation.x *= 0.82;
              npc.rightArm.rotation.x *= 0.82;
            } else {
              const step = Math.min(ndist, spd * dt);
              npc.root.position.x += fx * step;
              npc.root.position.z += fz * step;
              npc.root.position.y = getTerrainHeight(npc.root.position.x, npc.root.position.z);

              npc.phase += dt * spd * 6.2;
              const swing = Math.sin(npc.phase) * 0.52;
              npc.leftLeg.rotation.x = swing;
              npc.rightLeg.rotation.x = -swing;
              npc.leftArm.rotation.x = -swing * 0.72;
              npc.rightArm.rotation.x = swing * 0.72;
            }
          }
        }
      }

      // 6c. Animate Horse-Drawn Carriages along town boulevards & arched sea bridge
      for (let i = 0; i < world.carriages.length; i++) {
        const car = world.carriages[i];
        const wps = car.waypoints;
        if (wps.length < 2) continue;

        const target = wps[car.wpIdx];
        const cdx = target[0] - car.root.position.x;
        const cdz = target[1] - car.root.position.z;
        const cdist = Math.hypot(cdx, cdz);

        if (cdist < 0.22) {
          car.wpIdx = (car.wpIdx + 1) % wps.length;
        } else {
          const fx = cdx / cdist;
          const fz = cdz / cdist;
          let blocked = false;

          // Yield gently if player's horse or explorer on foot is directly ahead
          const rx = world.rider.root.position.x - car.root.position.x;
          const rz = world.rider.root.position.z - car.root.position.z;
          const rDist = Math.hypot(rx, rz);
          if (rDist < 2.65 && (rDist < 1.5 || (rx * fx + rz * fz) / Math.max(0.001, rDist) > 0.28)) {
            blocked = true;
          }

          if (!blocked && world.manOnFoot.root.visible) {
            const mx = world.manOnFoot.root.position.x - car.root.position.x;
            const mz = world.manOnFoot.root.position.z - car.root.position.z;
            const mDist = Math.hypot(mx, mz);
            if (mDist < 2.0 && (mx * fx + mz * fz) / Math.max(0.001, mDist) > 0.28) {
              blocked = true;
            }
          }

          if (!blocked) {
            for (let j = 0; j < world.carriages.length; j++) {
              if (j === i) continue;
              const other = world.carriages[j];
              const ox = other.root.position.x - car.root.position.x;
              const oz = other.root.position.z - car.root.position.z;
              const oDist = Math.hypot(ox, oz);
              if (oDist < 2.95 && (ox * fx + oz * fz) / Math.max(0.001, oDist) > 0.25) {
                blocked = true;
                break;
              }
            }
          }

          const targetYaw = Math.atan2(cdx, cdz);
          let yDiff = targetYaw - car.root.rotation.y;
          while (yDiff > Math.PI) yDiff -= Math.PI * 2;
          while (yDiff < -Math.PI) yDiff += Math.PI * 2;
          car.root.rotation.y += yDiff * Math.min(1, dt * 5.2);

          if (blocked) {
            for (const h of car.horses) {
              for (const leg of h.legs) leg.rotation.x *= 0.85;
              h.neckPivot.rotation.x = Math.sin(elapsed * 1.5 + car.phase) * 0.05;
              h.tailPivot.rotation.x = 0.14 + Math.sin(elapsed * 2.4 + car.phase) * 0.07;
            }
          } else {
            const spd = car.speed * ambientRate;
            const step = Math.min(cdist, spd * dt);
            car.root.position.x += fx * step;
            car.root.position.z += fz * step;

            const bzOff = (car.root.position.z - 17.8) / 3.4;
            if (Math.abs(car.root.position.x + 2.5) < 1.15 && Math.abs(bzOff) < 1.0) {
              car.root.position.y = 0.24 + (1 - bzOff * bzOff) * 0.72;
              const slope = (-2 * bzOff * 0.72) / 3.4;
              car.root.rotation.x = THREE.MathUtils.damp(
                car.root.rotation.x,
                -slope * Math.cos(car.root.rotation.y),
                8,
                dt,
              );
            } else {
              car.root.position.y = getTerrainHeight(car.root.position.x, car.root.position.z);
              car.root.rotation.x = THREE.MathUtils.damp(car.root.rotation.x, 0, 8, dt);
            }

            for (const w of car.wheels) {
              w.mesh.rotation.x += step / w.radius;
            }

            car.phase += dt * spd * 4.8;
            for (let hi = 0; hi < car.horses.length; hi++) {
              const h = car.horses[hi];
              const hPhase = car.phase + hi * 0.55;
              const fl = Math.sin(hPhase) * 0.54;
              const fr = Math.sin(hPhase + 0.5) * 0.54;
              h.legs[0].rotation.x = fl;
              h.legs[1].rotation.x = fr;
              h.legs[2].rotation.x = -fr;
              h.legs[3].rotation.x = -fl;
              h.neckPivot.rotation.x = Math.sin(hPhase - 0.4) * 0.08;
              h.tailPivot.rotation.x = 0.2 + Math.sin(hPhase * 1.1) * 0.14;
            }
          }
        }
      }

      // 7. Animate swimming fish & paddling ducks (ducks Day Village only)
      for (let i = 0; i < world.fish.length; i++) {
        const f = world.fish[i];
        if (f.isDuck && era !== 'day') continue;

        if (!Number.isFinite(f.t)) f.t = 0.5;
        f.t += f.direction * f.speed * dt;
        if (f.t >= 0.94) {
          f.t = 0.94;
          f.direction = -1;
        } else if (f.t <= 0.06) {
          f.t = 0.06;
          f.direction = 1;
        }

        const safeFishT = THREE.MathUtils.clamp(f.t, 0, 1);
        world.streamCurve.getPointAt(safeFishT, _fishPos);
        world.streamCurve.getTangentAt(safeFishT, _fishTan);

        const lat = f.lateralOffset + Math.sin(elapsed * 1.4 + f.phase) * 0.14;
        const nx = -_fishTan.z;
        const nz = _fishTan.x;

        if (f.isDuck) {
          const bob = Math.sin(elapsed * 3.1 + f.phase) * 0.016;
          f.root.position.set(_fishPos.x + nx * lat, 0.055 + bob, _fishPos.z + nz * lat);
          f.root.rotation.y = Math.atan2(_fishTan.x * f.direction, _fishTan.z * f.direction);
          f.tailPivot.rotation.x = Math.sin(elapsed * 5.2 + f.phase) * 0.18;
        } else {
          const hop = Math.max(0, Math.sin(elapsed * 1.35 + f.phase * 2.1) - 0.9) * 1.1;
          f.root.position.set(_fishPos.x + nx * lat, 0.055 + hop, _fishPos.z + nz * lat);
          f.root.rotation.y = Math.atan2(_fishTan.x * f.direction, _fishTan.z * f.direction);
          f.tailPivot.rotation.y = Math.sin(elapsed * 13 + f.phase) * 0.46;
        }
      }

      // 7b. Animate soaring town birds & circling hawks wheeling overhead (Day Village only)
      if (era === 'day') {
        for (let i = 0; i < world.birds.length; i++) {
          const b = world.birds[i];
          b.angle += b.speed * dt * ambientRate;
          const bx = b.centerX + Math.cos(b.angle) * b.radius;
          const bz = b.centerZ + Math.sin(b.angle) * b.radius;
          const by = b.altitude + Math.sin(elapsed * 1.4 + b.flapPhase) * 0.48;
          b.root.position.set(bx, by, bz);

          const tx = -Math.sin(b.angle) * b.speed;
          const tz = Math.cos(b.angle) * b.speed;
          b.root.rotation.y = Math.atan2(tx, tz);
          b.root.rotation.z = -Math.sign(b.speed) * 0.24;

          const glideMix = Math.sin(elapsed * 0.9 + b.flapPhase) > 0.35 ? 0.14 : 1.0;
          const flap = Math.sin(elapsed * 9.2 + b.flapPhase) * 0.62 * glideMix;
          b.leftWing.rotation.z = flap;
          b.rightWing.rotation.z = -flap;
        }
      }

      // 7c. Animate Port Cranes, Channel Buoys & Purposeful Harbor Missions (Cargo, Pilot, Fishing, Ferry)
      const { cargo, fishing, ferry, pilot, skiff } = world.ports.missions;
      const cargoAtBerth = cargo.stage === 'docked_cargo_ops';

      for (const c of world.ports.cranes) {
        if (c.era !== era) continue;
        if (cargoAtBerth) {
          // Swing harbor cranes inward directly over cargo ship deck hold and transfer slings
          const craneTargetYaw = c.phase < 1.2 ? 0.42 : -0.42;
          c.pivot.rotation.y = THREE.MathUtils.damp(c.pivot.rotation.y, craneTargetYaw, 3.2, dt);
          c.hoist.position.y = 1.62 + Math.sin(elapsed * 2.1 * ambientRate + c.phase) * 0.46;
        } else {
          c.pivot.rotation.y = THREE.MathUtils.damp(
            c.pivot.rotation.y,
            -0.35 + Math.sin(elapsed * 0.48 * ambientRate + c.phase) * 0.72,
            3.0,
            dt,
          );
          c.hoist.position.y = THREE.MathUtils.damp(
            c.hoist.position.y,
            1.88 + Math.cos(elapsed * 0.96 * ambientRate + c.phase) * 0.22,
            3.0,
            dt,
          );
        }
      }

      for (const b of world.ports.channelBuoys) {
        b.root.position.y = 0.05 + Math.sin(elapsed * 2.4 + b.phase) * 0.032;
        b.root.rotation.z = Math.sin(elapsed * 1.9 + b.phase) * 0.08;
        b.root.rotation.x = Math.cos(elapsed * 1.6 + b.phase) * 0.06;
      }

      const animatePortActor = (actor: {
        kind: 'rod' | 'net' | 'sort' | 'paddle';
        torso: THREE.Group;
        leftArm: THREE.Group;
        rightArm: THREE.Group;
        prop?: THREE.Object3D;
        phase: number;
      }) => {
        if (actor.kind === 'rod') {
          actor.torso.rotation.x = 0.08 + Math.sin(elapsed * 1.6 + actor.phase) * 0.06;
          actor.rightArm.rotation.x = -0.78 + Math.sin(elapsed * 2.1 + actor.phase) * 0.14;
          actor.leftArm.rotation.x = -0.45 + Math.cos(elapsed * 1.6 + actor.phase) * 0.08;
          if (actor.prop) actor.prop.rotation.x = Math.sin(elapsed * 2.1 + actor.phase) * 0.09;
        } else if (actor.kind === 'net') {
          const castWave = Math.sin(elapsed * 2.4 + actor.phase);
          actor.torso.rotation.x = 0.18 + castWave * 0.22;
          actor.leftArm.rotation.x = -0.72 + castWave * 0.45;
          actor.rightArm.rotation.x = -0.72 + castWave * 0.45;
          if (actor.prop) actor.prop.position.y = Math.max(-0.08, -castWave * 0.12);
        } else if (actor.kind === 'sort') {
          const bend = Math.abs(Math.sin(elapsed * 2.3 + actor.phase));
          actor.torso.rotation.x = 0.16 + bend * 0.26;
          actor.leftArm.rotation.x = -0.58 - bend * 0.25;
          actor.rightArm.rotation.x = -0.62 - Math.cos(elapsed * 2.3 + actor.phase) * 0.22;
        } else {
          const row = Math.sin(elapsed * 4.2 + actor.phase);
          actor.torso.rotation.x = 0.12 + Math.cos(elapsed * 4.2 + actor.phase) * 0.12;
          actor.rightArm.rotation.x = -0.6 + row * 0.44;
          actor.leftArm.rotation.x = -0.5 + row * 0.36;
          if (actor.prop) actor.prop.rotation.x = row * 0.44;
        }
      };

      for (const f of world.ports.fishermen) {
        if (f.era !== era) continue;
        animatePortActor(f);
      }

      if (era === 'day') {
        const steerShortestYaw = (cur: number, tgt: number, rate: number) => {
          const diff = Math.atan2(Math.sin(tgt - cur), Math.cos(tgt - cur));
          return cur + diff * Math.min(1, rate * dt);
        };

        // ---- Mission A: Heavy Cargo Freighter (Inbound -> Pilot Escort -> Crane Unload/Load -> Outbound) ----
        if (cargo.stage === 'sheltered') {
          cargo.vessel.t = 0.96;
          cargo.stage = 'docked_cargo_ops';
          cargo.stageTimer = 2.0;
        }

        if (cargo.stage === 'inbound_horizon') {
          cargo.deckCargo.visible = true;
          cargo.deckCargo.scale.setScalar(1);
          cargo.vessel.t = THREE.MathUtils.clamp((Number.isFinite(cargo.vessel.t) ? cargo.vessel.t : 0) + 0.036 * dt * ambientRate, 0, 1);
          if (cargo.vessel.t >= 0.46) {
            cargo.vessel.t = 0.46;
            cargo.stage = 'awaiting_pilot';
            cargo.stageTimer = 0;
          }
          const safeInboundT = THREE.MathUtils.clamp(cargo.vessel.t, 0, 1);
          cargo.inboundCurve.getPointAt(safeInboundT, _fishPos);
          cargo.inboundCurve.getTangentAt(safeInboundT, _fishTan);
          cargo.vessel.root.position.set(_fishPos.x, 0.055 + Math.sin(elapsed * 2.0) * 0.024, _fishPos.z);
          cargo.vessel.root.rotation.y = steerShortestYaw(
            cargo.vessel.root.rotation.y,
            Math.atan2(_fishTan.x, _fishTan.z),
            3.5,
          );
        } else if (cargo.stage === 'awaiting_pilot') {
          cargo.stageTimer += dt;
          cargo.vessel.t = THREE.MathUtils.clamp(
            Math.min(0.52, (Number.isFinite(cargo.vessel.t) ? cargo.vessel.t : 0.46) + 0.008 * dt * ambientRate),
            0,
            1,
          );
          cargo.inboundCurve.getPointAt(cargo.vessel.t, _fishPos);
          cargo.inboundCurve.getTangentAt(cargo.vessel.t, _fishTan);
          cargo.vessel.root.position.set(_fishPos.x, 0.055 + Math.sin(elapsed * 1.8) * 0.022, _fishPos.z);
          cargo.vessel.root.rotation.y = steerShortestYaw(
            cargo.vessel.root.rotation.y,
            Math.atan2(_fishTan.x, _fishTan.z),
            2.5,
          );
          const pilotDist = Math.hypot(pilot.x - _fishPos.x, pilot.z - _fishPos.z);
          if (pilotDist < 5.0 || cargo.stageTimer > 6.5) {
            cargo.stage = 'guided_approach';
          }
        } else if (cargo.stage === 'guided_approach') {
          cargo.vessel.t = THREE.MathUtils.clamp((Number.isFinite(cargo.vessel.t) ? cargo.vessel.t : 0.5) + 0.032 * dt * ambientRate, 0, 1);
          if (cargo.vessel.t >= 1.0) {
            cargo.vessel.t = 1.0;
            cargo.stage = 'docked_cargo_ops';
            cargo.stageTimer = 0;
          }
          const safeApproachT = THREE.MathUtils.clamp(cargo.vessel.t, 0, 1);
          cargo.inboundCurve.getPointAt(safeApproachT, _fishPos);
          cargo.inboundCurve.getTangentAt(safeApproachT, _fishTan);
          const targetYaw = cargo.vessel.t > 0.9 ? cargo.berthYaw : Math.atan2(_fishTan.x, _fishTan.z);
          cargo.vessel.root.position.set(_fishPos.x, 0.055 + Math.sin(elapsed * 1.9) * 0.018, _fishPos.z);
          cargo.vessel.root.rotation.y = steerShortestYaw(cargo.vessel.root.rotation.y, targetYaw, 3.0);
        } else if (cargo.stage === 'docked_cargo_ops') {
          cargo.stageTimer += dt * ambientRate;
          cargo.vessel.root.position.set(cargo.berthPos.x, 0.055 + Math.sin(elapsed * 1.7) * 0.014, cargo.berthPos.z);
          cargo.vessel.root.rotation.y = steerShortestYaw(cargo.vessel.root.rotation.y, cargo.berthYaw, 3.2);
          // Progressive deck unload (0..2.5s), empty transfer (2.5..3.5s), reload outbound shipment (3.5..6.0s)
          if (cargo.stageTimer < 2.5) {
            const k = 1 - cargo.stageTimer / 2.5;
            cargo.deckCargo.visible = true;
            cargo.deckCargo.scale.set(1, Math.max(0.08, k), 1);
          } else if (cargo.stageTimer < 3.5) {
            cargo.deckCargo.visible = false;
          } else if (cargo.stageTimer < 6.0) {
            const k = (cargo.stageTimer - 3.5) / 2.5;
            cargo.deckCargo.visible = true;
            cargo.deckCargo.scale.set(1, Math.max(0.08, k), 1);
          } else {
            cargo.deckCargo.visible = true;
            cargo.deckCargo.scale.setScalar(1);
            cargo.vessel.t = 0;
            cargo.stage = 'departing';
          }
        } else if (cargo.stage === 'departing') {
          cargo.deckCargo.visible = true;
          cargo.deckCargo.scale.setScalar(1);
          cargo.vessel.t = THREE.MathUtils.clamp((Number.isFinite(cargo.vessel.t) ? cargo.vessel.t : 0) + 0.036 * dt * ambientRate, 0, 1);
          if (cargo.vessel.t >= 1.0) {
            cargo.vessel.t = 0;
            cargo.stage = 'inbound_horizon';
          }
          const safeOutT = THREE.MathUtils.clamp(cargo.vessel.t, 0, 1);
          cargo.outboundCurve.getPointAt(safeOutT, _fishPos);
          cargo.outboundCurve.getTangentAt(safeOutT, _fishTan);
          cargo.vessel.root.position.set(_fishPos.x, 0.055 + Math.sin(elapsed * 2.1) * 0.024, _fishPos.z);
          cargo.vessel.root.rotation.y = steerShortestYaw(
            cargo.vessel.root.rotation.y,
            Math.atan2(_fishTan.x, _fishTan.z),
            3.2,
          );
        }
        cargo.vessel.root.rotation.z = Math.sin(elapsed * 1.6 + 0.6) * 0.022;

        // ---- Mission B: Harbor Pilot Cutter ("the one guiding port should guide port") ----
        pilot.beaconMesh.rotation.y += dt * 3.8;
        animatePortActor(pilot.pilotActor);
        const needEscort =
          cargo.stage === 'awaiting_pilot' || (cargo.stage === 'guided_approach' && cargo.vessel.t < 0.88);
        if (needEscort) {
          pilot.beamMesh.visible = true;
          const leadT = THREE.MathUtils.clamp((Number.isFinite(cargo.vessel.t) ? cargo.vessel.t : 0.45) + 0.085, 0, 0.95);
          cargo.inboundCurve.getPointAt(leadT, _fishPos);
          cargo.inboundCurve.getTangentAt(leadT, _fishTan);
          // Position Pilot slightly starboard of incoming ship's forward bow line to lead safely into channel
          const leadX = _fishPos.x - _fishTan.z * 0.45;
          const leadZ = _fishPos.z + _fishTan.x * 0.45;
          const dist = Math.hypot(leadX - pilot.x, leadZ - pilot.z);
          pilot.stage = dist > 4.2 ? 'intercepting' : 'escorting_in';
          const moveSpd = dist > 4.2 ? 3.8 : 2.6;
          if (dist > 0.2) {
            const targetYaw = Math.atan2(leadX - pilot.x, leadZ - pilot.z);
            pilot.yaw = steerShortestYaw(pilot.yaw, targetYaw, 3.8);
            const step = Math.min(dist, moveSpd * dt * ambientRate);
            pilot.x += Math.sin(pilot.yaw) * step;
            pilot.z += Math.cos(pilot.yaw) * step;
          } else {
            pilot.yaw = steerShortestYaw(pilot.yaw, Math.atan2(_fishTan.x, _fishTan.z), 3.2);
          }
        } else {
          pilot.beamMesh.visible = false;
          const basePatrol = Number.isFinite(pilot.patrolT) ? pilot.patrolT : 0;
          pilot.patrolT = (((basePatrol + 0.065 * dt * ambientRate) % 1) + 1) % 1;
          const safePatrolT = THREE.MathUtils.clamp(pilot.patrolT, 0, 1);
          pilot.patrolCurve.getPointAt(safePatrolT, _fishPos);
          pilot.patrolCurve.getTangentAt(safePatrolT, _fishTan);
          const dPat = Math.hypot(_fishPos.x - pilot.x, _fishPos.z - pilot.z);
          if (dPat > 1.2) {
            pilot.stage = 'returning_station';
            const tYaw = Math.atan2(_fishPos.x - pilot.x, _fishPos.z - pilot.z);
            pilot.yaw = steerShortestYaw(pilot.yaw, tYaw, 3.0);
            pilot.x += Math.sin(pilot.yaw) * 3.2 * dt * ambientRate;
            pilot.z += Math.cos(pilot.yaw) * 3.2 * dt * ambientRate;
          } else {
            pilot.stage = 'patrol_channel';
            pilot.x = THREE.MathUtils.damp(pilot.x, _fishPos.x, 4.5, dt);
            pilot.z = THREE.MathUtils.damp(pilot.z, _fishPos.z, 4.5, dt);
            pilot.yaw = steerShortestYaw(pilot.yaw, Math.atan2(_fishTan.x, _fishTan.z), 3.6);
          }
        }
        pilot.vessel.root.position.set(pilot.x, 0.055 + Math.sin(elapsed * 2.5 + 0.3) * 0.02, pilot.z);
        pilot.vessel.root.rotation.set(Math.cos(elapsed * 1.7) * 0.018, pilot.yaw, Math.sin(elapsed * 2.0) * 0.032);

        // ---- Mission C: Offshore Fishing Trawler ("the one fishing should fish") ----
        const steerFishShipTo = (tx: number, tz: number, speed: number): boolean => {
          const dx = tx - fishing.x;
          const dz = tz - fishing.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.35) return true;
          const tYaw = Math.atan2(dx, dz);
          fishing.yaw = steerShortestYaw(fishing.yaw, tYaw, 3.2);
          const step = Math.min(dist, speed * dt * ambientRate);
          fishing.x += Math.sin(fishing.yaw) * step;
          fishing.z += Math.cos(fishing.yaw) * step;
          return false;
        };

        let boomTargetRot = 0.65; // hoisted upright when cruising
        if (fishing.stage === 'sailing_out') {
          fishing.stageTimer += dt * ambientRate;
          const wp =
            fishing.stageTimer < 2.2
              ? fishing.channelWaypoints[0]
              : fishing.stageTimer < 5.0
                ? fishing.channelWaypoints[1]
                : fishing.groundsPoints[fishing.groundIdx];
          const reached = steerFishShipTo(wp.x, wp.z, 2.8);
          if (reached && wp === fishing.groundsPoints[fishing.groundIdx]) {
            fishing.stage = 'fishing';
            fishing.stageTimer = 0;
          }
        } else if (fishing.stage === 'fishing') {
          fishing.stageTimer += dt * ambientRate;
          boomTargetRot = -0.22; // Lower outrigger boom & cast net into the water!
          // Slow circular trolling drift on the fishing grounds
          fishing.yaw += dt * 0.24 * ambientRate;
          fishing.x += Math.sin(fishing.yaw) * 0.45 * dt * ambientRate;
          fishing.z += Math.cos(fishing.yaw) * 0.45 * dt * ambientRate;
          fishing.catchRatio = Math.min(1, 0.15 + (fishing.stageTimer / 6.5) * 0.85);
          // Animate active net hauling & ripple ring directly under lowered net tip
          animatePortActor(fishing.fishermen[0]);
          animatePortActor(fishing.fishermen[1]);
          const starX = Math.cos(fishing.yaw);
          const starZ = -Math.sin(fishing.yaw);
          fishing.rippleRing.visible = true;
          fishing.rippleRing.position.set(fishing.x + starX * 1.45, 0.075, fishing.z + starZ * 1.45);
          const pulse = 0.75 + ((elapsed * 1.2) % 1) * 1.25;
          fishing.rippleRing.scale.setScalar(pulse);
          (fishing.rippleRing.material as THREE.MeshBasicMaterial).opacity = 0.58 * (1 - ((elapsed * 1.2) % 1));
          if (fishing.stageTimer >= 6.5) {
            fishing.stage = 'returning';
            fishing.stageTimer = 0;
            fishing.rippleRing.visible = false;
          }
        } else if (fishing.stage === 'returning') {
          fishing.rippleRing.visible = false;
          fishing.stageTimer += dt * ambientRate;
          const wp =
            fishing.stageTimer < 3.0
              ? fishing.channelWaypoints[1]
              : fishing.stageTimer < 5.6
                ? fishing.channelWaypoints[0]
                : fishing.berthPos;
          const reached = steerFishShipTo(wp.x, wp.z, 2.9);
          if (reached && wp === fishing.berthPos) {
            fishing.stage = 'unloading_dock';
            fishing.stageTimer = 0;
          }
        } else if (fishing.stage === 'unloading_dock') {
          fishing.rippleRing.visible = false;
          fishing.stageTimer += dt * ambientRate;
          fishing.x = THREE.MathUtils.damp(fishing.x, fishing.berthPos.x, 3.5, dt);
          fishing.z = THREE.MathUtils.damp(fishing.z, fishing.berthPos.z, 3.5, dt);
          fishing.yaw = steerShortestYaw(fishing.yaw, fishing.berthYaw, 3.2);
          fishing.catchRatio = Math.max(0.15, 1.0 - (fishing.stageTimer / 4.2) * 0.85);
          animatePortActor(fishing.fishermen[1]);
          if (fishing.stageTimer >= 4.4) {
            fishing.groundIdx = (fishing.groundIdx + 1) % fishing.groundsPoints.length;
            fishing.stage = 'sailing_out';
            fishing.stageTimer = 0;
          }
        }
        fishing.trawlBoom.rotation.z = THREE.MathUtils.damp(fishing.trawlBoom.rotation.z, boomTargetRot, 3.8, dt);
        fishing.catchPile.scale.set(1, fishing.catchRatio, 1);
        fishing.vessel.root.position.set(fishing.x, 0.055 + Math.sin(elapsed * 2.2 + 1.4) * 0.02, fishing.z);
        fishing.vessel.root.rotation.set(Math.cos(elapsed * 1.5) * 0.016, fishing.yaw, Math.sin(elapsed * 1.9 + 1.4) * 0.032);

        // ---- Mission D: Coastal Passenger Ferry ("the one carrying people should do so with purpose") ----
        if (ferry.stage === 'docked_mainland') {
          ferry.stageTimer += dt * ambientRate;
          ferry.vessel.root.position.set(ferry.mainlandDockPos.x, 0.055 + Math.sin(elapsed * 1.8) * 0.014, ferry.mainlandDockPos.z);
          ferry.vessel.root.rotation.y = steerShortestYaw(ferry.vessel.root.rotation.y, ferry.mainlandDockYaw, 3.5);
          const boarded = ferry.stageTimer > 1.4;
          ferry.onboardPassengers.visible = boarded;
          ferry.mainlandPassengers.visible = !boarded;
          if (ferry.stageTimer >= 3.8) {
            ferry.vessel.t = 0;
            ferry.stage = 'crossing_to_island';
          }
        } else if (ferry.stage === 'crossing_to_island') {
          ferry.onboardPassengers.visible = true;
          ferry.mainlandPassengers.visible = false;
          ferry.vessel.t = THREE.MathUtils.clamp((Number.isFinite(ferry.vessel.t) ? ferry.vessel.t : 0) + 0.145 * dt * ambientRate, 0, 1);
          if (ferry.vessel.t >= 1) {
            ferry.vessel.t = 1;
            ferry.stage = 'docked_island';
            ferry.stageTimer = 0;
          }
          const safeFerryOut = THREE.MathUtils.clamp(ferry.vessel.t, 0, 1);
          ferry.mainlandToIslandCurve.getPointAt(safeFerryOut, _fishPos);
          ferry.mainlandToIslandCurve.getTangentAt(safeFerryOut, _fishTan);
          ferry.vessel.root.position.set(_fishPos.x, 0.055 + Math.sin(elapsed * 2.3) * 0.018, _fishPos.z);
          ferry.vessel.root.rotation.y = steerShortestYaw(
            ferry.vessel.root.rotation.y,
            Math.atan2(_fishTan.x, _fishTan.z),
            4.2,
          );
        } else if (ferry.stage === 'docked_island') {
          ferry.stageTimer += dt * ambientRate;
          ferry.vessel.root.position.set(ferry.islandDockPos.x, 0.055 + Math.sin(elapsed * 1.8) * 0.014, ferry.islandDockPos.z);
          ferry.vessel.root.rotation.y = steerShortestYaw(ferry.vessel.root.rotation.y, ferry.islandDockYaw, 3.5);
          const disembarked = ferry.stageTimer > 0.8 && ferry.stageTimer < 2.6;
          ferry.onboardPassengers.visible = !disembarked;
          ferry.islandPassengers.visible = disembarked;
          if (ferry.stageTimer >= 3.8) {
            ferry.onboardPassengers.visible = true;
            ferry.islandPassengers.visible = false;
            ferry.vessel.t = 0;
            ferry.stage = 'crossing_to_mainland';
          }
        } else if (ferry.stage === 'crossing_to_mainland') {
          ferry.onboardPassengers.visible = true;
          ferry.islandPassengers.visible = false;
          ferry.vessel.t = THREE.MathUtils.clamp((Number.isFinite(ferry.vessel.t) ? ferry.vessel.t : 0) + 0.145 * dt * ambientRate, 0, 1);
          if (ferry.vessel.t >= 1) {
            ferry.vessel.t = 1;
            ferry.stage = 'docked_mainland';
            ferry.stageTimer = 0;
          }
          const safeFerryIn = THREE.MathUtils.clamp(ferry.vessel.t, 0, 1);
          ferry.islandToMainlandCurve.getPointAt(safeFerryIn, _fishPos);
          ferry.islandToMainlandCurve.getTangentAt(safeFerryIn, _fishTan);
          ferry.vessel.root.position.set(_fishPos.x, 0.055 + Math.sin(elapsed * 2.3) * 0.018, _fishPos.z);
          ferry.vessel.root.rotation.y = steerShortestYaw(
            ferry.vessel.root.rotation.y,
            Math.atan2(_fishTan.x, _fishTan.z),
            4.2,
          );
        }
        ferry.vessel.root.rotation.z = Math.sin(elapsed * 1.7 + 2.2) * 0.025;

        // ---- Mission E: Harbor Trap Skiff (rows purposefully from pier to Crab-Trap Buoy & hauls traps) ----
        if (skiff.stage === 'rowing_out') {
          skiff.vessel.t += 0.12 * dt * ambientRate;
          if (skiff.vessel.t >= 1) {
            skiff.vessel.t = 1;
            skiff.stage = 'hauling_trap';
            skiff.stageTimer = 0;
          }
          skiff.vessel.root.position.lerpVectors(skiff.dockPos, skiff.trapBuoyPos, skiff.vessel.t);
          skiff.vessel.root.position.y = 0.052 + Math.sin(elapsed * 2.8) * 0.016;
          skiff.vessel.root.rotation.y = Math.atan2(
            skiff.trapBuoyPos.x - skiff.dockPos.x,
            skiff.trapBuoyPos.z - skiff.dockPos.z,
          );
          if (skiff.vessel.paddler) animatePortActor(skiff.vessel.paddler);
        } else if (skiff.stage === 'hauling_trap') {
          skiff.stageTimer += dt * ambientRate;
          skiff.vessel.root.position.y = 0.052 + Math.sin(elapsed * 3.2) * 0.02;
          if (skiff.vessel.paddler) {
            skiff.vessel.paddler.torso.rotation.x = 0.25 + Math.sin(elapsed * 3.0) * 0.18;
            skiff.vessel.paddler.rightArm.rotation.x = -0.85 + Math.sin(elapsed * 3.0) * 0.35;
          }
          if (skiff.stageTimer >= 3.2) {
            skiff.stage = 'returning_shore';
          }
        } else {
          skiff.vessel.t -= 0.12 * dt * ambientRate;
          if (skiff.vessel.t <= 0) {
            skiff.vessel.t = 0;
            skiff.stage = 'rowing_out';
          }
          skiff.vessel.root.position.lerpVectors(skiff.dockPos, skiff.trapBuoyPos, skiff.vessel.t);
          skiff.vessel.root.position.y = 0.052 + Math.sin(elapsed * 2.8) * 0.016;
          skiff.vessel.root.rotation.y = Math.atan2(
            skiff.dockPos.x - skiff.trapBuoyPos.x,
            skiff.dockPos.z - skiff.trapBuoyPos.z,
          );
          if (skiff.vessel.paddler) animatePortActor(skiff.vessel.paddler);
        }
      }

      // Standard patrol routes for Royal Navy & outer horizon trade ships
      for (const v of world.ports.vessels) {
        if (v.era !== era || v.overrideControl) continue;
        if (!v.isBobbingOnly) {
          if (!Number.isFinite(v.t)) v.t = v.tMin;
          v.t += v.direction * v.speed * dt * ambientRate;
          if (v.t >= v.tMax) {
            v.t = v.tMax;
            v.direction = -1;
          } else if (v.t <= v.tMin) {
            v.t = v.tMin;
            v.direction = 1;
          }
          const vesselCurve = v.customCurve ?? world.streamCurve;
          const safeVesselT = THREE.MathUtils.clamp(v.t, 0, 1);
          vesselCurve.getPointAt(safeVesselT, _fishPos);
          vesselCurve.getTangentAt(safeVesselT, _fishTan);
          const nx = -_fishTan.z;
          const nz = _fishTan.x;
          const bob = Math.sin(elapsed * 2.2 + v.phase) * 0.018;
          v.root.position.set(_fishPos.x + nx * v.lateralOffset, 0.055 + bob, _fishPos.z + nz * v.lateralOffset);
          v.root.rotation.y = Math.atan2(_fishTan.x * v.direction, _fishTan.z * v.direction);
          v.root.rotation.z = Math.sin(elapsed * 1.8 + v.phase) * 0.03;
          v.root.rotation.x = Math.cos(elapsed * 1.4 + v.phase) * 0.015;
        } else {
          const bob = Math.sin(elapsed * 1.9 + v.phase) * 0.022;
          v.root.position.y = 0.055 + bob;
          v.root.rotation.z = Math.sin(elapsed * 1.5 + v.phase) * 0.028;
          v.root.rotation.x = Math.cos(elapsed * 1.2 + v.phase) * 0.014;
        }
        if (v.paddler) animatePortActor(v.paddler);
      }

      // 8. Adaptive GPU pacing governor + render scene
      if (!isSoftwareGl && postPipeline) {
        warmupFrames++;
        const rawMs = dt * 1000;
        emaFrameMs = emaFrameMs * 0.88 + rawMs * 0.12;
        if (warmupFrames > 20) {
          if (emaFrameMs > 26) {
            slowFrames++;
            fastFrames = 0;
            if (slowFrames > 10 && !adaptiveLowTier) {
              adaptiveLowTier = true;
              planarWater.setReflectionInterval(6);
              postPipeline.setGtaoEnabled(false);
              renderer.setPixelRatio(1);
              postPipeline.setSize(liveViewW, liveViewH, 1);
            }
          } else if (emaFrameMs < 18) {
            fastFrames++;
            slowFrames = 0;
            if (fastFrames > 80 && adaptiveLowTier) {
              adaptiveLowTier = false;
              const targetPr = getTargetPixelRatio(liveViewW);
              planarWater.setReflectionInterval(isUserOrbiting ? 6 : 3);
              postPipeline.setGtaoEnabled(true);
              renderer.setPixelRatio(targetPr);
              postPipeline.setSize(liveViewW, liveViewH, targetPr);
            }
          } else {
            slowFrames = Math.max(0, slowFrames - 1);
            fastFrames = Math.max(0, fastFrames - 1);
          }
        }
      }

      shadowFrameCounter++;
      const highActionShadows = explorerState === 'riding' || explorerState === 'walking_to_horse';
      const sunSettling = sunLight.position.distanceToSquared(_atmoVecTmp) > 0.04;
      const shadowInterval = adaptiveLowTier ? 24 : highActionShadows || sunSettling ? 6 : 18;
      if (useShadows && !isUserOrbiting && shadowFrameCounter % shadowInterval === 0) {
        renderer.shadowMap.needsUpdate = true;
      }
      if (postPipeline) {
        const bloomTarget =
          atmosphereRef.current === 'night'
            ? 0.5
            : atmosphereRef.current === 'morning'
              ? 0.28
              : 0.16;
        postPipeline.render(bloomTarget);
      } else {
        renderer.render(scene, camera);
      }
      if (!emittedSceneReady) {
        emittedSceneReady = true;
        callbacksRef.current.onSceneReady?.();
      }

      // 9. Project hut labels onto DOM buttons with 2D collision decluttering (dirty-checked)
      const viewW = liveViewW;
      const viewH = liveViewH;
      const labelProjKey = `${viewW}x${viewH}|${usePovCamera ? 1 : 0}|${isHudCollapsedRef.current ? 1 : 0}|${activeIdRef.current ?? ''}|${walkingIdRef.current ?? ''}|${hoveredStopId ?? ''}|${hoveredLabelIdRef.current ?? ''}|${camera.position.x.toFixed(2)},${camera.position.y.toFixed(2)},${camera.position.z.toFixed(2)}|${camera.quaternion.x.toFixed(3)},${camera.quaternion.y.toFixed(3)},${camera.quaternion.z.toFixed(3)}|${camera.fov.toFixed(1)}`;
      if (labelProjKey !== lastLabelProjKey) {
        lastLabelProjKey = labelProjKey;
        const isLandscapePhone = viewW < 960 && viewH <= 500;
        const topSafeY = usePovCamera
          ? viewW < 640
            ? 104
            : 112
          : isLandscapePhone
            ? 56
            : viewW < 640
              ? 62
              : 68;
        const drawerOpen = Boolean(activeIdRef.current);
        const drawerBottomSheet = drawerOpen && viewW < 640 && !isLandscapePhone;
        const drawerRightPanel = drawerOpen && !drawerBottomSheet;
        const bottomSafeY = usePovCamera
          ? viewH - 96
          : drawerBottomSheet
            ? viewH * 0.41
            : viewH - (isHudCollapsedRef.current ? 46 : viewW < 640 ? 96 : 68);
        const rightDrawerWidth = isLandscapePhone
          ? 332
          : viewW >= 1024
            ? 448
            : viewW >= 768
              ? 404
              : 348;

        for (let i = 0; i < _pinEntries.length; i++) {
          const entry = _pinEntries[i];
          const stop = entry.stop;
          const p = getStopPlacement(stop, era);
          const isFocus =
            activeIdRef.current === stop.id ||
            walkingIdRef.current === stop.id ||
            hoveredStopId === stop.id ||
            hoveredLabelIdRef.current === stop.id;

          if (usePovCamera && !isFocus) {
            const distToCam = Math.hypot(
              p.position[0] - camera.position.x,
              p.position[1] - camera.position.z,
            );
            if (distToCam > 19) {
              entry.visible = false;
              continue;
            }
          }

          _proj.set(p.position[0], stop.labelHeight, p.position[1]);
          _proj.project(camera);

          if (_proj.z > 1 || _proj.z < -1) {
            entry.visible = false;
            continue;
          }

          const rawSx = (_proj.x * 0.5 + 0.5) * viewW;
          const rawSy = (-_proj.y * 0.5 + 0.5) * viewH;

          const outOfView = usePovCamera
            ? rawSx < 44 || rawSx > viewW - 44 || rawSy < topSafeY || rawSy > bottomSafeY
            : rawSx < 14 || rawSx > viewW - 14 || rawSy < topSafeY || rawSy > bottomSafeY;

          const hiddenBehindDrawer =
            drawerBottomSheet
              ? rawSy > viewH * 0.41
              : drawerRightPanel
                ? rawSx > viewW - rightDrawerWidth - 24 && rawSy > 54
                : false;

          if (outOfView || hiddenBehindDrawer) {
            entry.visible = false;
            continue;
          }

          entry.visible = true;
          entry.dimmed = false;
          const edgePad = viewW < 640 ? 60 : 50;
          entry.sx = THREE.MathUtils.clamp(rawSx, edgePad, Math.max(edgePad + 1, viewW - edgePad));
          entry.sy = THREE.MathUtils.clamp(rawSy, topSafeY, Math.max(topSafeY + 10, bottomSafeY));
          entry.z = _proj.z;
          entry.priority = isFocus ? 2 : 1;
        }

        _placedPins.length = 0;
        const minX = viewW < 640 ? 90 : 126;
        const minY = viewW < 640 ? 28 : 38;
        const candidateOffsets = [0, minY, -minY, minY * 2, -minY * 2, minY * 3, -minY * 3];

        const overlapsPlaced = (cx: number, cy: number) => {
          for (let k = 0; k < _placedPins.length; k++) {
            const prev = _placedPins[k];
            if (Math.abs(cx - prev.sx) < minX && Math.abs(cy - prev.sy) < minY) {
              return true;
            }
          }
          return false;
        };

        for (let pass = 2; pass >= 1; pass--) {
          for (let i = 0; i < _pinEntries.length; i++) {
            const entry = _pinEntries[i];
            if (!entry.visible || entry.priority !== pass) continue;

            const baseY = entry.sy;
            let chosenY = baseY;
            let foundClearSlot = false;

            for (let o = 0; o < candidateOffsets.length; o++) {
              const tryY = baseY + candidateOffsets[o];
              if (tryY < topSafeY || tryY > bottomSafeY) continue;
              if (!overlapsPlaced(entry.sx, tryY)) {
                chosenY = tryY;
                foundClearSlot = true;
                break;
              }
            }

            entry.sy = chosenY;
            entry.dimmed = !foundClearSlot;
            _placedPins.push({ sx: entry.sx, sy: entry.sy });
          }
        }

        for (let i = 0; i < _pinEntries.length; i++) {
          const entry = _pinEntries[i];
          const el = labelElsRef.current[entry.stop.id];
          if (!el) continue;

          let cached = _labelStyleCache.get(entry.stop.id);
          if (!cached) {
            cached = { t: '', o: '', pe: '', z: '' };
            _labelStyleCache.set(entry.stop.id, cached);
          }

          if (!entry.visible) {
            if (cached.o !== '0') {
              el.style.opacity = '0';
              cached.o = '0';
            }
            if (cached.pe !== 'none') {
              el.style.pointerEvents = 'none';
              cached.pe = 'none';
            }
            continue;
          }

          const isLabelHovered = hoveredLabelIdRef.current === entry.stop.id;
          const snapX = Math.round(entry.sx);
          const snapY = Math.round(entry.sy);
          const nextTransform = `translate3d(${snapX}px, ${snapY}px, 0) translate(-50%, -100%)`;
          const nextOpacity = entry.dimmed && !isLabelHovered ? '0.68' : '1';
          const nextZ = isLabelHovered ? '20' : entry.priority === 2 ? '15' : '10';

          if (cached.t !== nextTransform) {
            el.style.transform = nextTransform;
            cached.t = nextTransform;
          }
          if (cached.o !== nextOpacity) {
            el.style.opacity = nextOpacity;
            cached.o = nextOpacity;
          }
          if (cached.pe !== 'auto') {
            el.style.pointerEvents = 'auto';
            cached.pe = 'auto';
          }
          if (cached.z !== nextZ) {
            el.style.zIndex = nextZ;
            cached.z = nextZ;
          }
        }
      }

      afterDraw(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      eraRuntimeRef.current = null;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', endPovDrag);
      renderer.domElement.removeEventListener('pointerleave', endPovDrag);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      postPipeline?.dispose();
      skyDome.dispose();
      volumetricRig.dispose();
      particleSystem.dispose();
      planarWater.dispose();
      for (const g of world.disposables) g.dispose();
      celestialGeo.dispose();
      celestialMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      routeGeo.dispose();
      routeMat.dispose();
      destBeaconGeo.dispose();
      destBeaconMat.dispose();
      destBeamGeo.dispose();
      destBeamMat.dispose();
      for (const t of mats.textures) t.dispose();
      for (const m of mats.materials) m.dispose();
      envRT?.dispose();
      pmremGenerator?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="no-print relative w-full h-full overflow-hidden select-none">
      {/* Isolated WebGL canvas container */}
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center p-6"
          style={{ backgroundColor: atmoPreset.backdropHex }}
        >
          <div
            className={`max-w-sm rounded-2xl ${theme.surfaceBg} border ${theme.border} p-5 text-center shadow-lg`}
          >
            <p className={`font-display text-base font-semibold ${theme.ink}`}>
              3D Town Viewport Paused
            </p>
            <p className={`mt-1.5 text-xs sm:text-sm ${theme.mutedInk}`}>
              Use the top Stops directory to explore every section of the portfolio.
            </p>
          </div>
        </div>
      )}

      {/* World-projected floating stop labels */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {VILLAGE_STOPS.map((stop) => {
          const isActive = activeStopId === stop.id;
          const isRidingHere = walkingTargetId === stop.id;
          const isVisited = visitedIds.has(stop.id);
          return (
            <button
              key={stop.id}
              ref={(el) => {
                labelElsRef.current[stop.id] = el;
              }}
              type="button"
              onClick={() => callbacksRef.current.onSelectStop(stop.id)}
              onMouseEnter={() => {
                hoveredLabelIdRef.current = stop.id;
              }}
              onMouseLeave={() => {
                if (hoveredLabelIdRef.current === stop.id) {
                  hoveredLabelIdRef.current = null;
                }
              }}
              aria-label={`Travel to ${stop.title}`}
              style={{ opacity: 0, willChange: 'transform' }}
              className={`absolute top-0 left-0 inline-flex items-center gap-1 sm:gap-1.5 rounded-lg min-h-[26px] pl-1 pr-1.5 py-0.5 sm:pl-1.5 sm:pr-2.5 sm:py-1 text-[10px] sm:text-xs font-medium shadow-sm border transition-colors duration-150 hover:ring-2 ${theme.ringFocus} whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 ${
                isActive || isRidingHere
                  ? `${theme.accentBg} text-white border-transparent`
                  : `${theme.panelBg} ${theme.ink} ${theme.border} ${theme.softHover}`
              }`}
            >
              <span
                className={`w-4 h-4 sm:w-5 sm:h-5 rounded inline-flex items-center justify-center font-mono text-[9px] sm:text-[10px] font-semibold tabular-nums ${
                  isActive || isRidingHere
                    ? 'bg-white/20 text-white'
                    : stop.isContactHub
                      ? `${theme.hubBg} text-white`
                      : isVisited
                        ? `${theme.softBg} ${theme.accentText}`
                        : `${theme.accentBg} text-white`
                }`}
              >
                {isVisited && !isActive && !isRidingHere ? (
                  <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                ) : (
                  stop.code
                )}
              </span>
              <span>{stop.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
