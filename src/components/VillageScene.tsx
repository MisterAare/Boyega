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
  TownEra,
  VILLAGE_STOPS,
  VillageStop,
} from '../data/villageData';
import { BuiltVillage, buildVillageWorld, getTerrainHeight } from '../village/builders';
import { createVillageMaterials, VillageMaterials } from '../village/materials';
import { ERA_THEMES } from '../utils/townTheme';

export interface SceneControlsHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  walkTo: (stopId: string) => void;
  returnToStable: () => void;
}

interface VillageSceneProps {
  activeEra: TownEra;
  activeStopId: string | null;
  walkingTargetId: string | null;
  visitedIds: Set<string>;
  onSelectStop: (stopId: string) => void;
  onArriveStop: (stopId: string) => void;
  onControlsReady: (handle: SceneControlsHandle) => void;
}

const DEFAULT_CAM_OFFSET = new THREE.Vector3(0, 32.5, 35.5);
const DEFAULT_TARGET = new THREE.Vector3(0.4, 0.4, -1.0);

function getResponsiveCamScale(w: number, h: number): number {
  const aspect = w / Math.max(1, h);
  if (w < 640) {
    return aspect < 0.65 ? 1.52 : 1.32;
  }
  if (w < 1024) {
    return aspect < 0.9 ? 1.24 : 1.12;
  }
  return 1.0;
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
  afternoon: buildRoadGraph('afternoon'),
  evening: buildRoadGraph('evening'),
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
  activeStopId,
  walkingTargetId,
  visitedIds,
  onSelectStop,
  onArriveStop,
  onControlsReady,
}: VillageSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const [contextLost, setContextLost] = useState(false);

  const callbacksRef = useRef({ onSelectStop, onArriveStop, onControlsReady });
  callbacksRef.current = { onSelectStop, onArriveStop, onControlsReady };

  const activeIdRef = useRef<string | null>(activeStopId);
  activeIdRef.current = activeStopId;

  const walkingIdRef = useRef<string | null>(walkingTargetId);
  walkingIdRef.current = walkingTargetId;

  const activeEraRef = useRef<TownEra>(activeEra);
  activeEraRef.current = activeEra;

  const theme = ERA_THEMES[activeEra];

  const eraRuntimeRef = useRef<{
    applyEra: (era: TownEra) => void;
  } | null>(null);

  useEffect(() => {
    eraRuntimeRef.current?.applyEra(activeEra);
  }, [activeEra]);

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
      }
    } catch {
      isSoftwareGl = false;
    }

    const useShadows = !isSoftwareGl;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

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
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = useShadows;
    if (useShadows) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x7ca936);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0x7ca936, 0.0105);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.55;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 165);
    const initialScale = getResponsiveCamScale(width, height);
    camera.position.copy(DEFAULT_CAM_OFFSET).multiplyScalar(initialScale);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 12.0;
    controls.maxDistance = 68;
    controls.minPolarAngle = 0.45;
    controls.maxPolarAngle = 1.08;
    controls.panSpeed = 0.9;
    controls.rotateSpeed = 0.72;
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

    const hemiLight = new THREE.HemisphereLight(0xd9f2ff, 0x456b1d, 0.92);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d0, 2.25);
    sunLight.position.set(22, 32, 18);
    if (useShadows) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(2048, 2048);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 95;
      const d = 34;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.025;
    }
    scene.add(sunLight);

    const mats: VillageMaterials = createVillageMaterials(renderer.capabilities.getMaxAnisotropy());
    const world: BuiltVillage = buildVillageWorld(scene, mats, useShadows);

    // Pre-allocated vectors for zero-GC updates
    const _proj = new THREE.Vector3();
    const _camDesiredTarget = new THREE.Vector3().copy(DEFAULT_TARGET);
    const _deltaTarget = new THREE.Vector3();
    const _raycaster = new THREE.Raycaster();
    const _pointer = new THREE.Vector2();
    const _fishPos = new THREE.Vector3();
    const _fishTan = new THREE.Vector3();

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
    let gallopPhase = 0;
    let walkPhase = 0;
    let cameraAutoGlide = false;
    let hoveredStopId: string | null = null;

    let fireYaw = Math.atan2(
      ERA_CAMPS.day.firePos[0] - ERA_CAMPS.day.seatPos[0],
      ERA_CAMPS.day.firePos[1] - ERA_CAMPS.day.seatPos[1],
    );

    const getVehicleRoot = (era: TownEra) =>
      era === 'day'
        ? world.rider.root
        : era === 'afternoon'
          ? world.modernCar.root
          : world.eveningCar.root;

    const setDriverVisible = (era: TownEra, visible: boolean) => {
      world.rider.riderMounted.visible = era === 'day' && visible;
      world.modernCar.driver.visible = era === 'afternoon' && visible;
      world.eveningCar.driver.visible = era === 'evening' && visible;
    };

    const isSafeAnimalSpot = (x: number, z: number, era: TownEra = activeEraRef.current) => {
      if (Math.hypot(x, z) < 2.6) return false;
      const camp = ERA_CAMPS[era];
      if (Math.hypot(x - camp.stableCenter[0], z - camp.stableCenter[1]) < 3.4) return false;
      if (Math.hypot(x - camp.firePos[0], z - camp.firePos[1]) < 2.2) return false;
      const streamZ = 15.6 - Math.max(0, x + 3) * 0.36;
      if (Math.abs(z - streamZ) < 2.2) return false;
      for (const s of VILLAGE_STOPS) {
        const p = getStopPlacement(s, era);
        const minDist = s.architecture === 'castle' ? 4.4 : 3.2;
        if (Math.hypot(x - p.position[0], z - p.position[1]) < minDist) return false;
      }
      return true;
    };

    const onControlStart = () => {
      cameraAutoGlide = false;
    };
    controls.addEventListener('start', onControlStart);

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
      if (vw < 640) {
        // Mobile: shift target south so building sits in upper 42% above the bottom sheet
        _camDesiredTarget.set(
          THREE.MathUtils.clamp(p.position[0], -20.0, 20.0),
          0.4,
          THREE.MathUtils.clamp(p.position[1] + 4.4, -19.5, 17.5),
        );
      } else if (vw < 1024) {
        // Tablet: shift target east so building stays centered in left viewport beside drawer
        _camDesiredTarget.set(
          THREE.MathUtils.clamp(p.position[0] + 3.4, -20.5, 20.5),
          0.4,
          THREE.MathUtils.clamp(p.position[1] + 0.5, -19.5, 17.5),
        );
      } else {
        // Desktop: shift target east so building stays clear of right-hand detail drawer
        _camDesiredTarget.set(
          THREE.MathUtils.clamp(p.position[0] + 4.3, -20.5, 20.5),
          0.4,
          THREE.MathUtils.clamp(p.position[1] + 0.4, -19.5, 17.5),
        );
      }
      cameraAutoGlide = true;
    };

    const applyEra = (era: TownEra) => {
      // 1. Toggle distinct era props, roads, bridges, and buildings
      for (const obj of world.eraContainers.day) obj.visible = false;
      for (const obj of world.eraContainers.afternoon) obj.visible = false;
      for (const obj of world.eraContainers.evening) obj.visible = false;
      for (const obj of world.eraContainers[era]) obj.visible = true;

      // 2. Reposition & orient every stop to this era's town layout
      for (const stop of VILLAGE_STOPS) {
        const grp = world.hutGroups.get(stop.id);
        if (!grp) continue;
        const p = getStopPlacement(stop, era);
        grp.position.set(p.position[0], 0, p.position[1]);
        grp.rotation.y = p.rotationY;
      }

      // 3. Relocate Stable / Carports & Campfire Hearth
      const camp = ERA_CAMPS[era];
      world.stableAnchor.position.set(camp.stableCenter[0], 0, camp.stableCenter[1]);
      world.stableAnchor.rotation.y = camp.stallYaw;
      world.campGroup.position.set(camp.firePos[0], 0, camp.firePos[1]);
      world.benchGroup.position.set(camp.seatPos[0], 0, camp.seatPos[1]);
      fireYaw = Math.atan2(camp.firePos[0] - camp.seatPos[0], camp.firePos[1] - camp.seatPos[1]);
      world.benchGroup.rotation.y = fireYaw;

      // 4. Sync active vehicle (Horse / Modern Car / Evening Car) with current explorer state
      const prevPos =
        world.rider.root.visible
          ? world.rider.root.position.clone()
          : world.modernCar.root.visible
            ? world.modernCar.root.position.clone()
            : world.eveningCar.root.visible
              ? world.eveningCar.root.position.clone()
              : new THREE.Vector3(camp.stallPos[0], 0, camp.stallPos[1]);

      world.rider.root.visible = false;
      world.modernCar.root.visible = false;
      world.eveningCar.root.visible = false;
      world.rider.root.position.set(ERA_CAMPS.day.stallPos[0], 0, ERA_CAMPS.day.stallPos[1]);
      world.modernCar.root.position.set(
        ERA_CAMPS.afternoon.stallPos[0],
        0,
        ERA_CAMPS.afternoon.stallPos[1],
      );
      world.eveningCar.root.position.set(
        ERA_CAMPS.evening.stallPos[0],
        0,
        ERA_CAMPS.evening.stallPos[1],
      );

      const activeVehicle = getVehicleRoot(era);
      activeVehicle.visible = true;

      if (explorerState === 'camp_cooking') {
        world.manOnFoot.root.position.set(camp.seatPos[0], 0, camp.seatPos[1]);
        world.manOnFoot.root.rotation.y = fireYaw;
        activeVehicle.position.set(camp.stallPos[0], 0, camp.stallPos[1]);
        activeVehicle.rotation.y = camp.stallYaw;
        setDriverVisible(era, false);
      } else if (explorerState === 'walking_to_horse' || explorerState === 'walking_to_fire') {
        activeVehicle.position.set(camp.stallPos[0], 0, camp.stallPos[1]);
        activeVehicle.rotation.y = camp.stallYaw;
        setDriverVisible(era, false);
        world.manOnFoot.root.position.set(camp.mountPos[0], 0, camp.mountPos[1]);
      } else if (explorerState === 'at_hut') {
        const st = currentTargetId ? stopMap.get(currentTargetId) : null;
        if (st) {
          const p = getStopPlacement(st, era);
          activeVehicle.position.set(p.doorPosition[0], 0, p.doorPosition[1]);
          activeVehicle.rotation.y = Math.atan2(
            p.position[0] - p.doorPosition[0],
            p.position[1] - p.doorPosition[1],
          );
          setDriverVisible(era, true);
          frameStopCamera(st, era);
        }
      } else if (explorerState === 'riding') {
        activeVehicle.position.set(prevPos.x, 0, prevPos.z);
        setDriverVisible(era, true);
        const st = currentTargetId ? stopMap.get(currentTargetId) : null;
        if (st) {
          const p = getStopPlacement(st, era);
          waypoints.length = 0;
          pushRideRoute(
            activeVehicle.position.x,
            activeVehicle.position.z,
            p.doorPosition[0],
            p.doorPosition[1],
            era,
          );
          frameStopCamera(st, era);
        }
      } else if (explorerState === 'returning_to_stable') {
        activeVehicle.position.set(prevPos.x, 0, prevPos.z);
        setDriverVisible(era, true);
        waypoints.length = 0;
        pushRideRoute(
          activeVehicle.position.x,
          activeVehicle.position.z,
          camp.mountPos[0],
          camp.mountPos[1],
          era,
        );
        waypoints.push(new THREE.Vector2(camp.stallPos[0], camp.stallPos[1]));
      }

      // 5. Nudge any animal overlapping relocated buildings onto nearest safe park ground
      for (const a of world.animals) {
        if (!isSafeAnimalSpot(a.root.position.x, a.root.position.z, era)) {
          for (let ring = 1; ring <= 8; ring++) {
            let moved = false;
            for (let k = 0; k < 12; k++) {
              const ang = (k / 12) * Math.PI * 2;
              const nx = a.homeX + Math.cos(ang) * ring * 1.4;
              const nz = a.homeZ + Math.sin(ang) * ring * 1.4;
              if (Math.hypot(nx, nz) < 23 && isSafeAnimalSpot(nx, nz, era)) {
                a.root.position.set(nx, getTerrainHeight(nx, nz), nz);
                a.targetX = nx;
                a.targetZ = nz;
                moved = true;
                break;
              }
            }
            if (moved) break;
          }
        }
      }

      // 6. Distinct atmosphere, lighting, sky & terrain shader palette per era
      const ringMat = world.selectionRing.material as THREE.MeshBasicMaterial;
      if (era === 'day') {
        skyColor.setHex(0x7ca936);
        scene.fog = new THREE.FogExp2(0x7ca936, 0.0105);
        scene.environmentIntensity = 0.55;
        renderer.toneMappingExposure = 1.06;
        hemiLight.color.setHex(0xd9f2ff);
        hemiLight.groundColor.setHex(0x456b1d);
        hemiLight.intensity = 0.92;
        sunLight.color.setHex(0xfff1d0);
        sunLight.intensity = 2.25;
        sunLight.position.set(22, 32, 18);
        mats.grass.color.setHex(0xffffff);
        mats.grassBlades.color.setHex(0xffffff);
        mats.dirtPath.color.setHex(0xa89268);
        mats.dirtPath.emissive.setHex(0x000000);
        mats.water.color.setHex(0x4cc4ff);
        mats.water.emissive.setHex(0x000000);
        mats.water.emissiveIntensity = 0;
        mats.windowGlow.emissiveIntensity = 1.45;
        ringMat.color.setHex(0xfff3b0);
        for (const l of world.eveningLights) l.intensity = 0;
      } else if (era === 'afternoon') {
        skyColor.setHex(0x4ca1e8);
        scene.fog = new THREE.FogExp2(0x88c8f5, 0.0058);
        scene.environmentIntensity = 0.78;
        renderer.toneMappingExposure = 1.08;
        hemiLight.color.setHex(0xdbeafe);
        hemiLight.groundColor.setHex(0x4b6a38);
        hemiLight.intensity = 1.1;
        sunLight.color.setHex(0xfff5e4);
        sunLight.intensity = 2.65;
        sunLight.position.set(28, 26, 16);
        mats.grass.color.setHex(0xc8e4b0);
        mats.grassBlades.color.setHex(0xdaf0c0);
        mats.dirtPath.color.setHex(0x5c6670);
        mats.dirtPath.emissive.setHex(0x000000);
        mats.water.color.setHex(0x2898d8);
        mats.water.emissive.setHex(0x000000);
        mats.water.emissiveIntensity = 0;
        mats.windowGlow.emissiveIntensity = 1.35;
        ringMat.color.setHex(0x2a87e0);
        for (const l of world.eveningLights) l.intensity = 0;
      } else {
        skyColor.setHex(0x99a6ae);
        scene.fog = new THREE.FogExp2(0xa5b1b8, 0.0085);
        scene.environmentIntensity = 0.72;
        renderer.toneMappingExposure = 1.06;
        hemiLight.color.setHex(0xdbe2e8);
        hemiLight.groundColor.setHex(0x3b473a);
        hemiLight.intensity = 1.05;
        sunLight.color.setHex(0xffdcb8);
        sunLight.intensity = 2.05;
        sunLight.position.set(-24, 18, 12);
        mats.grass.color.setHex(0x637d53);
        mats.grassBlades.color.setHex(0x6d895d);
        mats.dirtPath.color.setHex(0x252b31);
        mats.dirtPath.emissive.setHex(0x000000);
        mats.water.color.setHex(0x5b707a);
        mats.water.emissive.setHex(0x1d2d35);
        mats.water.emissiveIntensity = 0.18;
        mats.windowGlow.emissiveIntensity = 2.1;
        ringMat.color.setHex(0xffba5c);
        for (const l of world.eveningLights) l.intensity = 2.8;
      }
    };

    eraRuntimeRef.current = { applyEra };
    applyEra(activeEraRef.current);

    const startRideTo = (stopId: string) => {
      const stop = stopMap.get(stopId);
      if (!stop) return;

      const era = activeEraRef.current;
      const p = getStopPlacement(stop, era);
      frameStopCamera(stop, era);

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
      explorerState = 'riding';
    };

    const returnToStable = () => {
      currentTargetId = null;
      pendingStopId = null;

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

      _camDesiredTarget.copy(DEFAULT_TARGET);
      cameraAutoGlide = true;
    };

    callbacksRef.current.onControlsReady({
      zoomIn: () => {
        cameraAutoGlide = false;
        const offset = camera.position.clone().sub(controls.target);
        offset.multiplyScalar(0.8);
        if (offset.length() >= controls.minDistance) {
          camera.position.copy(controls.target).add(offset);
          controls.update();
        }
      },
      zoomOut: () => {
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
        cameraAutoGlide = false;
        controls.update();
      },
      walkTo: startRideTo,
      returnToStable,
    });

    let pointerDownPos = { x: 0, y: 0 };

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
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const hitId = getStopFromPointer(e.clientX, e.clientY);
      if (hitId !== hoveredStopId) {
        hoveredStopId = hitId;
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 8) return;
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
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let disposed = false;

    const afterDraw = (fn: FrameRequestCallback) => {
      if (isSoftwareGl) {
        setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(fn);
        }, 0);
      } else {
        rafId = requestAnimationFrame(fn);
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      const elapsed = now * 0.001;
      const era = activeEraRef.current;
      const camp = ERA_CAMPS[era];
      const activeVehicle = getVehicleRoot(era);

      // 1. Clamp pan bounds
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -21.0, 21.0);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -20.0, 18.0);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.2, 1.0);

      // 2. Gentle auto-camera glide when selecting a hut
      if (cameraAutoGlide) {
        const lerpAlpha = 1 - Math.exp(-3.6 * dt);
        _deltaTarget.copy(_camDesiredTarget).sub(controls.target).multiplyScalar(lerpAlpha);
        controls.target.add(_deltaTarget);
        camera.position.add(_deltaTarget);
        if (_camDesiredTarget.distanceTo(controls.target) < 0.03) {
          cameraAutoGlide = false;
        }
      }

      controls.update();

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

      // 4. Selection ring highlight (tracks active era building location)
      const ringTargetId = walkingIdRef.current || activeIdRef.current || hoveredStopId;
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
        if (era === 'day') {
          world.rider.frontLeftLeg.rotation.x *= 1 - settle;
          world.rider.frontRightLeg.rotation.x *= 1 - settle;
          world.rider.backLeftLeg.rotation.x *= 1 - settle;
          world.rider.backRightLeg.rotation.x *= 1 - settle;
          world.rider.horseBody.rotation.x *= 1 - settle;
          world.rider.horseBody.position.y = Math.sin(elapsed * 2.1) * 0.012;
          world.rider.neckPivot.rotation.x = Math.sin(elapsed * 1.4) * 0.06;
          world.rider.tailPivot.rotation.x = Math.sin(elapsed * 2.6) * 0.08;
          world.rider.riderMounted.rotation.x *= 1 - settle;
        } else if (era === 'afternoon') {
          world.modernCar.chassis.position.y = Math.sin(elapsed * 2.2) * 0.004;
          world.modernCar.chassis.rotation.x *= 1 - settle;
          world.modernCar.chassis.rotation.z *= 1 - settle;
        } else {
          world.eveningCar.chassis.position.y = 0.24 + Math.sin(elapsed * 2.8) * 0.055;
          world.eveningCar.chassis.rotation.x *= 1 - settle;
          world.eveningCar.chassis.rotation.z *= 1 - settle;
        }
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
        const arrivedMount = stepManWalkToward(camp.mountPos[0], camp.mountPos[1], 5.0);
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
            explorerState = 'riding';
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
        const wp = waypoints[0];
        const rx = activeVehicle.position.x;
        const rz = activeVehicle.position.z;
        const dx = wp.x - rx;
        const dz = wp.y - rz;
        const dist = Math.hypot(dx, dz);

        const rideSpeed = era === 'day' ? 10.5 : 13.4;
        if (dist <= 0.2) {
          activeVehicle.position.x = wp.x;
          activeVehicle.position.z = wp.y;
          waypoints.shift();

          if (waypoints.length === 0) {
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
                }
                callbacksRef.current.onArriveStop(arrivedId);
              }
            } else {
              // Arrived back inside stable / carport -> exit & walk to fire seat
              activeVehicle.rotation.y = camp.stallYaw;
              setDriverVisible(era, false);
              world.manOnFoot.root.position.set(camp.mountPos[0], 0, camp.mountPos[1]);
              world.manOnFoot.spoon.visible = false;
              world.manOnFoot.body.position.y = 0;
              world.manOnFoot.root.visible = true;
              explorerState = 'walking_to_fire';
            }
          }
        } else {
          const step = Math.min(dist, rideSpeed * dt);
          activeVehicle.position.x += (dx / dist) * step;
          activeVehicle.position.z += (dz / dist) * step;

          const yawDiff = rotateToward(activeVehicle, Math.atan2(dx, dz), era === 'day' ? 13 : 10);

          if (era === 'day') {
            gallopPhase += dt * 16.5;
            world.rider.frontLeftLeg.rotation.x = Math.sin(gallopPhase) * 0.72;
            world.rider.frontRightLeg.rotation.x = Math.sin(gallopPhase + 0.55) * 0.72;
            world.rider.backLeftLeg.rotation.x = Math.sin(gallopPhase + Math.PI) * 0.68;
            world.rider.backRightLeg.rotation.x = Math.sin(gallopPhase + Math.PI + 0.55) * 0.68;
            world.rider.horseBody.position.y = Math.abs(Math.sin(gallopPhase)) * 0.075;
            world.rider.horseBody.rotation.x = Math.cos(gallopPhase) * 0.055;
            world.rider.neckPivot.rotation.x = Math.sin(gallopPhase - 0.45) * 0.1;
            world.rider.tailPivot.rotation.x = 0.25 + Math.sin(gallopPhase * 1.1) * 0.2;
            world.rider.riderMounted.rotation.x = 0.12 + Math.cos(gallopPhase) * 0.045;
          } else if (era === 'afternoon') {
            for (const wheel of world.modernCar.wheels) {
              wheel.rotation.x += step * 4.5;
            }
            world.modernCar.chassis.position.y = Math.sin(elapsed * 20) * 0.012;
            world.modernCar.chassis.rotation.x = -0.025;
            world.modernCar.chassis.rotation.z = THREE.MathUtils.clamp(-yawDiff * 0.14, -0.14, 0.14);
          } else {
            world.eveningCar.chassis.position.y = 0.28 + Math.sin(elapsed * 3.4) * 0.045;
            world.eveningCar.chassis.rotation.x = -0.045;
            world.eveningCar.chassis.rotation.z = THREE.MathUtils.clamp(-yawDiff * 0.28, -0.24, 0.24);
          }
        }
      } else {
        animateVehicleIdle();
      }

      // 6. Animate roaming animals (grazing sheep, cows & woodland deer - Day Village only)
      if (era === 'day') {
        for (let i = 0; i < world.animals.length; i++) {
          const a = world.animals[i];
          if (a.pauseTimer > 0) {
            a.pauseTimer -= dt;
            // Lower head gently to graze
            a.headPivot.rotation.x = 0.45 + Math.sin(elapsed * 3.4 + a.phase) * 0.12;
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
            if (adist < 0.12) {
              a.pauseTimer = 1.6 + Math.random() * 2.4;
            } else {
              const step = Math.min(adist, a.speed * dt);
              a.root.position.x += (adx / adist) * step;
              a.root.position.z += (adz / adist) * step;
              a.root.position.y = getTerrainHeight(a.root.position.x, a.root.position.z);

              const targetYaw = Math.atan2(adx, adz);
              let yDiff = targetYaw - a.root.rotation.y;
              while (yDiff > Math.PI) yDiff -= Math.PI * 2;
              while (yDiff < -Math.PI) yDiff += Math.PI * 2;
              a.root.rotation.y += yDiff * Math.min(1, dt * 6);

              a.headPivot.rotation.x *= 0.9;
              a.phase += dt * (a.speed * 10);
              const swing = Math.sin(a.phase) * 0.48;
              a.legs[0].rotation.x = swing;
              a.legs[3].rotation.x = swing;
              a.legs[1].rotation.x = -swing;
              a.legs[2].rotation.x = -swing;
            }
          }
        }
      }

      // 7. Animate swimming fish & paddling ducks (ducks Day Village only)
      for (let i = 0; i < world.fish.length; i++) {
        const f = world.fish[i];
        if (f.isDuck && era !== 'day') continue;

        f.t += f.direction * f.speed * dt;
        if (f.t >= 0.94) {
          f.t = 0.94;
          f.direction = -1;
        } else if (f.t <= 0.06) {
          f.t = 0.06;
          f.direction = 1;
        }

        world.streamCurve.getPointAt(f.t, _fishPos);
        world.streamCurve.getTangentAt(f.t, _fishTan);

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

      // 7b. Animate soaring town birds wheeling overhead (Day Village only)
      if (era === 'day') {
        for (let i = 0; i < world.birds.length; i++) {
          const b = world.birds[i];
          b.angle += b.speed * dt * ambientRate;
          const bx = b.centerX + Math.cos(b.angle) * b.radius;
          const bz = b.centerZ + Math.sin(b.angle) * b.radius;
          const by = b.altitude + Math.sin(elapsed * 1.4 + b.flapPhase) * 0.45;
          b.root.position.set(bx, by, bz);

          const tx = -Math.sin(b.angle) * b.speed;
          const tz = Math.cos(b.angle) * b.speed;
          b.root.rotation.y = Math.atan2(tx, tz);

          const flap = Math.sin(elapsed * 8.5 + b.flapPhase) * 0.58;
          b.leftWing.rotation.z = flap;
          b.rightWing.rotation.z = -flap;
        }
      }

      // 7c. Animate River Port Cranes, Cargo Ships / Wooden Canoes & Fishermen Activities
      for (const c of world.ports.cranes) {
        if (c.era !== era) continue;
        c.pivot.rotation.y = -0.35 + Math.sin(elapsed * 0.48 * ambientRate + c.phase) * 0.72;
        c.hoist.position.y = 1.82 + Math.cos(elapsed * 0.96 * ambientRate + c.phase) * 0.24;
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
          const castWave = Math.sin(elapsed * 2.0 + actor.phase);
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
          // 'paddle' rowing stroke in wooden canoe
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

      for (const v of world.ports.vessels) {
        if (v.era !== era) continue;
        v.t += v.direction * v.speed * dt * ambientRate;
        if (v.t >= v.tMax) {
          v.t = v.tMax;
          v.direction = -1;
        } else if (v.t <= v.tMin) {
          v.t = v.tMin;
          v.direction = 1;
        }
        world.streamCurve.getPointAt(v.t, _fishPos);
        world.streamCurve.getTangentAt(v.t, _fishTan);
        const nx = -_fishTan.z;
        const nz = _fishTan.x;
        const bob = Math.sin(elapsed * 2.2 + v.phase) * 0.015;
        v.root.position.set(_fishPos.x + nx * v.lateralOffset, 0.045 + bob, _fishPos.z + nz * v.lateralOffset);
        v.root.rotation.y =
          v.era === 'day'
            ? Math.atan2(_fishTan.x * v.direction, _fishTan.z * v.direction)
            : Math.atan2(-_fishTan.z * v.direction, _fishTan.x * v.direction);
        v.root.rotation.z = Math.sin(elapsed * 1.8 + v.phase) * 0.025;
        if (v.paddler) animatePortActor(v.paddler);
      }

      // 8. Render scene
      renderer.render(scene, camera);

      // 9. Project hut labels onto DOM buttons with 2D collision decluttering
      const viewW = renderer.domElement.clientWidth || width;
      const viewH = renderer.domElement.clientHeight || height;
      const topSafeY = viewW < 640 ? 68 : 74;
      const drawerOpen = Boolean(activeIdRef.current);
      const bottomSafeY = drawerOpen && viewW < 640 ? viewH * 0.42 : viewH - (viewW < 640 ? 84 : 78);
      const desktopDrawerWidth = viewW >= 1024 ? 448 : viewW >= 768 ? 416 : 380;

      for (let i = 0; i < _pinEntries.length; i++) {
        const entry = _pinEntries[i];
        const stop = entry.stop;
        const p = getStopPlacement(stop, era);
        _proj.set(p.position[0], stop.labelHeight, p.position[1]);
        _proj.project(camera);

        if (_proj.z > 1 || _proj.z < -1) {
          entry.visible = false;
          continue;
        }

        const rawSx = (_proj.x * 0.5 + 0.5) * viewW;
        const rawSy = (-_proj.y * 0.5 + 0.5) * viewH;

        const outOfView =
          rawSx < 18 || rawSx > viewW - 18 || rawSy < 36 || rawSy > viewH - 12;

        const hiddenBehindDrawer =
          drawerOpen &&
          (viewW < 640
            ? rawSy > viewH * 0.43
            : rawSx > viewW - desktopDrawerWidth - 28 && rawSy > 64);

        if (outOfView || hiddenBehindDrawer) {
          entry.visible = false;
          continue;
        }

        entry.visible = true;
        entry.dimmed = false;
        entry.sx = THREE.MathUtils.clamp(rawSx, 50, viewW - 50);
        entry.sy = THREE.MathUtils.clamp(rawSy, topSafeY, Math.max(topSafeY + 10, bottomSafeY));
        entry.z = _proj.z;
        const isFocus =
          activeIdRef.current === stop.id ||
          walkingIdRef.current === stop.id ||
          hoveredStopId === stop.id;
        entry.priority = isFocus ? 2 : 1;
      }

      // Sort copy-free via index ranking: higher priority & nearer pins claim anchor spots first
      _placedPins.length = 0;
      const minX = viewW < 640 ? 86 : 104;
      const minY = viewW < 640 ? 28 : 30;

      for (let pass = 2; pass >= 1; pass--) {
        for (let i = 0; i < _pinEntries.length; i++) {
          const entry = _pinEntries[i];
          if (!entry.visible || entry.priority !== pass) continue;

          // Check against already-placed pins and nudge cleanly vertically if colliding
          for (let k = 0; k < _placedPins.length; k++) {
            const prev = _placedPins[k];
            if (Math.abs(entry.sx - prev.sx) < minX && Math.abs(entry.sy - prev.sy) < minY) {
              const tryDown = prev.sy + minY;
              const tryUp = prev.sy - minY;
              if (tryDown <= bottomSafeY) {
                entry.sy = tryDown;
              } else if (tryUp >= topSafeY) {
                entry.sy = tryUp;
              } else {
                entry.dimmed = true;
              }
            }
          }
          _placedPins.push({ sx: entry.sx, sy: entry.sy });
        }
      }

      for (let i = 0; i < _pinEntries.length; i++) {
        const entry = _pinEntries[i];
        const el = labelElsRef.current[entry.stop.id];
        if (!el) continue;

        if (!entry.visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        el.style.transform = `translate3d(${entry.sx.toFixed(1)}px, ${entry.sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = entry.dimmed ? '0.68' : '1';
        el.style.pointerEvents = 'auto';
        el.style.zIndex = entry.priority === 2 ? '15' : '10';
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
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      for (const g of world.disposables) g.dispose();
      for (const t of mats.textures) t.dispose();
      for (const m of mats.materials) m.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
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
          style={{ backgroundColor: theme.backdropBg }}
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
              aria-label={`Travel to ${stop.title}`}
              style={{ opacity: 0, willChange: 'transform' }}
              className={`absolute top-0 left-0 inline-flex items-center gap-1 sm:gap-1.5 rounded-lg pl-1 pr-2 py-0.5 sm:pl-1.5 sm:pr-2.5 sm:py-1 text-[11px] sm:text-xs font-medium shadow-md border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                isActive || isRidingHere
                  ? `${theme.accentBg} text-white border-transparent shadow-lg`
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
