import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  ERA_CAMPS,
  ERA_ROAD_EDGES,
  getStopPlacement,
  HutArchitecture,
  TownEra,
  VILLAGE_STOPS,
  VillageStop,
} from '../data/villageData';
import {
  buildBirdMesh,
  buildCowMesh,
  buildDuckMesh,
} from './eraBuilders';
import {
  buildDisplacedCoastalRockGeo,
  buildFractalTreeTemplate,
  buildReedClusterGeo,
} from './fractalTrees';
import { VillageMaterials } from './materials';
import { mergeStaticGroupByMaterial } from './meshBatching';
import { buildRiverPorts, BuiltRiverPorts } from './portBuilders';
import {
  AnimatedCarriage,
  AnimatedTownNpc,
  buildArticulatedEquine,
  buildTownDistricts,
  ExclusionZone,
} from './townDistricts';

export { ERA_CAMPS };
export const STABLE_CAMP = ERA_CAMPS.day;

export interface HorseRiderRig {
  root: THREE.Group;
  horseBody: THREE.Group;
  frontLeftLeg: THREE.Group;
  frontRightLeg: THREE.Group;
  backLeftLeg: THREE.Group;
  backRightLeg: THREE.Group;
  neckPivot: THREE.Group;
  tailPivot: THREE.Group;
  riderMounted: THREE.Group;
}

export interface ManOnFootRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  spoon: THREE.Mesh;
}

export interface CampfireEffects {
  flameOuter: THREE.Mesh;
  flameInner: THREE.Mesh;
  fireLight: THREE.PointLight | null;
  stewSurface: THREE.Mesh;
}

export interface RoamingAnimal {
  kind?: 'livestock' | 'prey' | 'predator';
  root: THREE.Group;
  body: THREE.Group;
  headPivot: THREE.Group;
  legs: THREE.Group[];
  tailPivot?: THREE.Group;
  homeX: number;
  homeZ: number;
  roamRadius: number;
  targetX: number;
  targetZ: number;
  speed: number;
  pauseTimer: number;
  phase: number;
}

export interface StreamFish {
  root: THREE.Group;
  tailPivot: THREE.Group;
  t: number;
  speed: number;
  direction: 1 | -1;
  lateralOffset: number;
  phase: number;
  isDuck?: boolean;
}

export interface SoaringBird {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  centerX: number;
  centerZ: number;
  radius: number;
  altitude: number;
  speed: number;
  angle: number;
  flapPhase: number;
}

export interface BuiltVillage {
  hutGroups: Map<string, THREE.Group>;
  interactiveMeshes: THREE.Object3D[];
  eraContainers: Record<TownEra, THREE.Object3D[]>;
  rider: HorseRiderRig;
  manOnFoot: ManOnFootRig;
  stableAnchor: THREE.Group;
  campGroup: THREE.Group;
  benchGroup: THREE.Group;
  campfire: CampfireEffects;
  animals: RoamingAnimal[];
  fish: StreamFish[];
  birds: SoaringBird[];
  streamCurve: THREE.CatmullRomCurve3;
  ports: BuiltRiverPorts;
  townNpcs: AnimatedTownNpc[];
  carriages: AnimatedCarriage[];
  districtExclusions: ExclusionZone[];
  windmillBlades: THREE.Group[];
  waterwheels: THREE.Group[];
  selectionRing: THREE.Mesh;
  chimneyWorldPositions: [number, number, number][];
  disposables: THREE.BufferGeometry[];
}

function trackGeo<T extends THREE.BufferGeometry>(geo: T, disposables: THREE.BufferGeometry[]): T {
  disposables.push(geo);
  return geo;
}

function setShadow(obj: THREE.Object3D, cast: boolean, receive: boolean) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function tagStop(obj: THREE.Object3D, stopId: string) {
  obj.traverse((child) => {
    child.userData.stopId = stopId;
  });
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  parent.add(m);
  return m;
}

const STREAM_KNOTS: [number, number][] = [
  [-45, 19.6],
  [-22, 18.6],
  [-2.5, 17.8],
  [11.5, 15.8],
  [24.0, 11.4],
  [45, 4.5],
];

export function getStreamZ(x: number): number {
  if (x <= STREAM_KNOTS[0][0]) {
    return STREAM_KNOTS[0][1] - (x - STREAM_KNOTS[0][0]) * 0.04;
  }
  for (let i = 0; i < STREAM_KNOTS.length - 1; i++) {
    const [x0, z0] = STREAM_KNOTS[i];
    const [x1, z1] = STREAM_KNOTS[i + 1];
    if (x <= x1) {
      const t = (x - x0) / (x1 - x0);
      return z0 + (z1 - z0) * t;
    }
  }
  const last = STREAM_KNOTS[STREAM_KNOTS.length - 1];
  return last[1] - (x - last[0]) * 0.18;
}

export function getIslandDist(x: number, z: number): number {
  return Math.hypot((x - 0.8) / 21.8, (z - 27.8) / 7.2);
}

export function isDryLand(x: number, z: number): boolean {
  const mainlandSigned = z - (getStreamZ(x) - 2.35);
  const islandSigned = getIslandDist(x, z) - 0.92;
  return mainlandSigned < -0.35 || islandSigned < -0.02;
}

// Gentle rolling terrain outside the flat coastal town & southern island, sloping below sea level offshore
export function getTerrainHeight(x: number, z: number): number {
  const mainlandSigned = z - (getStreamZ(x) - 2.3);
  const islandDist = getIslandDist(x, z);
  const islandSigned = islandDist - 0.96;

  const seaMask = Math.min(
    THREE.MathUtils.smoothstep(mainlandSigned, -0.35, 1.85),
    THREE.MathUtils.smoothstep(islandSigned, -0.03, 0.16),
  );
  if (seaMask > 0.001) {
    return -1.65 * seaMask;
  }

  // Keep Southern Harbor Island & flat town center at y = 0
  if (islandDist < 1.02) return 0;
  const r = Math.hypot(x, z);
  if (r <= 31.0) return 0;

  const shoreFade = THREE.MathUtils.smoothstep(-mainlandSigned, 0.8, 4.5);
  const radialFade = THREE.MathUtils.smoothstep(r, 31.0, 48.0);

  const undulation =
    Math.sin(x * 0.14 + 0.6) * Math.cos(z * 0.16 - 0.4) * 0.92 +
    Math.sin(x * 0.28 - z * 0.22) * 0.38 +
    0.65;

  return Math.max(0, undulation * radialFade * shoreFade);
}

// ---------- HERO ARCHITECTURE BUILDERS ----------

function buildWell(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  const baseRing = trackGeo(new THREE.CylinderGeometry(0.86, 0.94, 0.62, 14), d);
  addPart(g, baseRing, mats.cobbleStone, [0, 0.31, 0]);

  const lip = trackGeo(new THREE.TorusGeometry(0.82, 0.11, 8, 16), d);
  addPart(g, lip, mats.darkStone, [0, 0.64, 0], [Math.PI / 2, 0, 0]);

  const wellWater = trackGeo(new THREE.CircleGeometry(0.7, 14), d);
  addPart(g, wellWater, mats.water, [0, 0.56, 0], [-Math.PI / 2, 0, 0]);

  const postGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.075, 1.35, 8), d);
  addPart(g, postGeo, mats.timberDark, [-0.68, 1.18, 0]);
  addPart(g, postGeo, mats.timberDark, [0.68, 1.18, 0]);

  const crossBeam = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 1.48, 8), d);
  addPart(g, crossBeam, mats.timberWarm, [0, 1.45, 0], [0, 0, Math.PI / 2]);

  const roofLeft = trackGeo(new THREE.BoxGeometry(1.75, 0.08, 0.95), d);
  addPart(g, roofLeft, mats.terracottaRoof, [0, 1.98, 0.36], [0.58, 0, 0]);
  addPart(g, roofLeft, mats.terracottaRoof, [0, 1.98, -0.36], [-0.58, 0, 0]);

  const ridge = trackGeo(new THREE.BoxGeometry(1.82, 0.1, 0.14), d);
  addPart(g, ridge, mats.timberDark, [0, 2.24, 0]);

  const rope = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.58, 6), d);
  addPart(g, rope, mats.thatchRoof, [0, 1.16, 0]);

  const bucket = trackGeo(new THREE.CylinderGeometry(0.14, 0.11, 0.22, 8), d);
  addPart(g, bucket, mats.timberWarm, [0, 0.85, 0]);

  const lantern = trackGeo(new THREE.OctahedronGeometry(0.11, 0), d);
  addPart(g, lantern, mats.windowGlow, [0.55, 1.56, 0.14]);

  return g;
}

function buildCottage(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  const stonePlinth = trackGeo(new THREE.CylinderGeometry(1.38, 1.48, 0.35, 14), d);
  addPart(g, stonePlinth, mats.darkStone, [0, 0.175, 0]);

  const wall = trackGeo(new THREE.CylinderGeometry(1.26, 1.32, 1.25, 14), d);
  addPart(g, wall, mats.plasterWall, [0, 0.92, 0]);

  const roof = trackGeo(new THREE.ConeGeometry(1.72, 1.45, 14), d);
  addPart(g, roof, mats.thatchRoof, [0, 2.15, 0]);

  const roofCap = trackGeo(new THREE.ConeGeometry(0.35, 0.3, 10), d);
  addPart(g, roofCap, mats.timberDark, [0, 2.86, 0]);

  const doorFrame = trackGeo(new THREE.BoxGeometry(0.62, 0.96, 0.22), d);
  addPart(g, doorFrame, mats.timberDark, [0, 0.65, 1.22]);

  const door = trackGeo(new THREE.BoxGeometry(0.46, 0.84, 0.24), d);
  addPart(g, door, mats.timberWarm, [0, 0.62, 1.24]);

  const winGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.36, 0.18), d);
  addPart(g, winGeo, mats.windowGlow, [0.98, 1.0, 0.78], [0, 0.88, 0]);
  addPart(g, winGeo, mats.windowGlow, [-0.98, 1.0, 0.78], [0, -0.88, 0]);

  const chimney = trackGeo(new THREE.BoxGeometry(0.34, 0.85, 0.34), d);
  addPart(g, chimney, mats.cobbleStone, [-0.65, 2.35, -0.45]);

  return g;
}

function buildWatchtower(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  const base = trackGeo(new THREE.CylinderGeometry(1.15, 1.32, 1.45, 8), d);
  addPart(g, base, mats.cobbleStone, [0, 0.725, 0]);

  const midBand = trackGeo(new THREE.CylinderGeometry(1.22, 1.22, 0.16, 8), d);
  addPart(g, midBand, mats.timberDark, [0, 1.5, 0]);

  const upperWall = trackGeo(new THREE.CylinderGeometry(1.06, 1.12, 1.15, 8), d);
  addPart(g, upperWall, mats.warmOchreWall, [0, 2.15, 0]);

  const gallery = trackGeo(new THREE.CylinderGeometry(1.32, 1.2, 0.22, 8), d);
  addPart(g, gallery, mats.timberWarm, [0, 2.75, 0]);

  const roof = trackGeo(new THREE.ConeGeometry(1.48, 1.45, 8), d);
  addPart(g, roof, mats.slateRoof, [0, 3.55, 0]);

  const spire = trackGeo(new THREE.CylinderGeometry(0.03, 0.05, 0.45, 6), d);
  addPart(g, spire, mats.brass, [0, 4.35, 0]);

  const door = trackGeo(new THREE.BoxGeometry(0.54, 0.92, 0.25), d);
  addPart(g, door, mats.timberDark, [0, 0.48, 1.14]);

  const winGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.46, 0.22), d);
  addPart(g, winGeo, mats.windowGlow, [0, 2.18, 1.05]);
  addPart(g, winGeo, mats.windowGlow, [0.94, 2.18, 0.45], [0, 1.1, 0]);
  addPart(g, winGeo, mats.windowGlow, [-0.94, 2.18, 0.45], [0, -1.1, 0]);

  return g;
}

function buildWorkshop(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  const plinth = trackGeo(new THREE.BoxGeometry(2.5, 0.28, 1.95), d);
  addPart(g, plinth, mats.darkStone, [0, 0.14, 0]);

  const body = trackGeo(new THREE.BoxGeometry(2.3, 1.32, 1.75), d);
  addPart(g, body, mats.plasterWall, [0, 0.92, 0]);

  const beamV = trackGeo(new THREE.BoxGeometry(0.12, 1.34, 1.82), d);
  addPart(g, beamV, mats.timberDark, [-1.1, 0.92, 0]);
  addPart(g, beamV, mats.timberDark, [1.1, 0.92, 0]);

  const roofHalf = trackGeo(new THREE.BoxGeometry(2.65, 0.14, 1.36), d);
  addPart(g, roofHalf, mats.terracottaRoof, [0, 2.02, 0.5], [0.64, 0, 0]);
  addPart(g, roofHalf, mats.terracottaRoof, [0, 2.02, -0.5], [-0.64, 0, 0]);

  const gable = trackGeo(new THREE.ConeGeometry(0.95, 0.9, 4), d);
  addPart(g, gable, mats.warmOchreWall, [0, 1.95, 0], [0, Math.PI / 4, 0], [1.65, 1, 1.25]);

  const door = trackGeo(new THREE.BoxGeometry(0.58, 0.95, 0.14), d);
  addPart(g, door, mats.timberWarm, [-0.35, 0.65, 0.88]);

  const win = trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.14), d);
  addPart(g, win, mats.windowGlow, [0.58, 0.95, 0.88]);
  addPart(g, win, mats.windowGlow, [1.15, 0.95, 0], [0, Math.PI / 2, 0]);

  const chimney = trackGeo(new THREE.BoxGeometry(0.36, 0.9, 0.36), d);
  addPart(g, chimney, mats.cobbleStone, [0.72, 2.42, -0.3]);

  const awning = trackGeo(new THREE.BoxGeometry(1.1, 0.08, 0.72), d);
  addPart(g, awning, mats.timberWarm, [-0.35, 1.26, 1.18], [0.28, 0, 0]);

  const crate = trackGeo(new THREE.BoxGeometry(0.36, 0.34, 0.36), d);
  addPart(g, crate, mats.timberWarm, [0.75, 0.3, 1.08], [0, 0.3, 0]);

  return g;
}

function buildWindmill(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { group: THREE.Group; blades: THREE.Group } {
  const g = new THREE.Group();
  const base = trackGeo(new THREE.CylinderGeometry(1.12, 1.42, 1.25, 10), d);
  addPart(g, base, mats.cobbleStone, [0, 0.625, 0]);

  const tower = trackGeo(new THREE.CylinderGeometry(0.86, 1.12, 1.75, 10), d);
  addPart(g, tower, mats.plasterWall, [0, 2.1, 0]);

  const dome = trackGeo(new THREE.ConeGeometry(1.12, 1.1, 10), d);
  addPart(g, dome, mats.terracottaRoof, [0, 3.45, 0]);

  const door = trackGeo(new THREE.BoxGeometry(0.55, 0.92, 0.25), d);
  addPart(g, door, mats.timberDark, [0, 0.48, 1.28]);

  const win = trackGeo(new THREE.BoxGeometry(0.34, 0.42, 0.2), d);
  addPart(g, win, mats.windowGlow, [0, 1.85, 0.98]);

  const hub = trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.55, 8), d);
  addPart(g, hub, mats.timberDark, [0, 2.65, 0.96], [Math.PI / 2, 0, 0]);

  const blades = new THREE.Group();
  blades.position.set(0, 2.65, 1.18);

  const sparGeo = trackGeo(new THREE.BoxGeometry(0.11, 1.75, 0.08), d);
  const canvasGeo = trackGeo(new THREE.BoxGeometry(0.46, 1.28, 0.03), d);

  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2 + 0.35;
    addPart(arm, sparGeo, mats.timberDark, [0, 0.88, 0]);
    addPart(arm, canvasGeo, mats.sailCanvas, [0.24, 1.05, 0.02]);
    blades.add(arm);
  }

  g.add(blades);
  return { group: g, blades };
}

function buildLodge(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  const base = trackGeo(new THREE.BoxGeometry(2.4, 0.95, 1.9), d);
  addPart(g, base, mats.cobbleStone, [0, 0.475, 0]);

  const upper = trackGeo(new THREE.BoxGeometry(2.62, 1.05, 2.1), d);
  addPart(g, upper, mats.timberWarm, [0, 1.45, 0]);

  const trim = trackGeo(new THREE.BoxGeometry(2.7, 0.14, 2.16), d);
  addPart(g, trim, mats.timberDark, [0, 0.96, 0]);

  const roofHalf = trackGeo(new THREE.BoxGeometry(2.92, 0.14, 1.54), d);
  addPart(g, roofHalf, mats.slateRoof, [0, 2.48, 0.56], [0.66, 0, 0]);
  addPart(g, roofHalf, mats.slateRoof, [0, 2.48, -0.56], [-0.66, 0, 0]);

  const ridge = trackGeo(new THREE.BoxGeometry(2.96, 0.14, 0.16), d);
  addPart(g, ridge, mats.timberDark, [0, 2.95, 0]);

  const door = trackGeo(new THREE.BoxGeometry(0.58, 0.88, 0.15), d);
  addPart(g, door, mats.timberDark, [0, 0.44, 0.96]);

  const win = trackGeo(new THREE.BoxGeometry(0.42, 0.44, 0.14), d);
  addPart(g, win, mats.windowGlow, [-0.66, 1.48, 1.05]);
  addPart(g, win, mats.windowGlow, [0.66, 1.48, 1.05]);
  addPart(g, win, mats.windowGlow, [0, 1.48, 1.05]);

  const chimney = trackGeo(new THREE.BoxGeometry(0.4, 1.15, 0.4), d);
  addPart(g, chimney, mats.darkStone, [-0.88, 2.7, -0.45]);

  return g;
}

function buildStudyHall(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  const steps = trackGeo(new THREE.BoxGeometry(1.15, 0.22, 0.55), d);
  addPart(g, steps, mats.cobbleStone, [0, 0.11, 1.12]);

  const base = trackGeo(new THREE.BoxGeometry(2.55, 0.35, 1.9), d);
  addPart(g, base, mats.darkStone, [0, 0.175, 0]);

  const body = trackGeo(new THREE.BoxGeometry(2.38, 1.38, 1.72), d);
  addPart(g, body, mats.warmOchreWall, [0, 1.02, 0]);

  const roofHalf = trackGeo(new THREE.BoxGeometry(2.7, 0.13, 1.34), d);
  addPart(g, roofHalf, mats.slateRoof, [0, 2.15, 0.48], [0.62, 0, 0]);
  addPart(g, roofHalf, mats.slateRoof, [0, 2.15, -0.48], [-0.62, 0, 0]);

  const cupolaBase = trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 0.48, 8), d);
  addPart(g, cupolaBase, mats.plasterWall, [0, 2.65, 0]);
  const cupolaRoof = trackGeo(new THREE.ConeGeometry(0.44, 0.45, 8), d);
  addPart(g, cupolaRoof, mats.terracottaRoof, [0, 3.05, 0]);

  const door = trackGeo(new THREE.BoxGeometry(0.62, 0.96, 0.14), d);
  addPart(g, door, mats.timberDark, [0, 0.65, 0.87]);

  const tallWin = trackGeo(new THREE.BoxGeometry(0.32, 0.66, 0.14), d);
  addPart(g, tallWin, mats.windowGlow, [-0.72, 1.05, 0.87]);
  addPart(g, tallWin, mats.windowGlow, [0.72, 1.05, 0.87]);

  return g;
}

function buildShireMound(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  const mound = trackGeo(
    new THREE.SphereGeometry(1.55, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    d,
  );
  addPart(g, mound, mats.mossRoof, [0, -0.05, 0], [0, 0, 0], [1.1, 0.92, 1.0]);

  const frontWall = trackGeo(
    new THREE.CylinderGeometry(1.22, 1.32, 1.05, 14, 1, false, -0.9, 1.8),
    d,
  );
  addPart(g, frontWall, mats.plasterWall, [0, 0.5, 0.16]);

  const archFrame = trackGeo(new THREE.TorusGeometry(0.48, 0.11, 8, 16), d);
  addPart(g, archFrame, mats.timberDark, [0, 0.58, 1.3]);

  const roundDoor = trackGeo(new THREE.CylinderGeometry(0.44, 0.44, 0.1, 16), d);
  addPart(g, roundDoor, mats.timberWarm, [0, 0.58, 1.28], [Math.PI / 2, 0, 0]);

  const knob = trackGeo(new THREE.SphereGeometry(0.06, 8, 8), d);
  addPart(g, knob, mats.brass, [0.22, 0.58, 1.35]);

  const porthole = trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12), d);
  addPart(g, porthole, mats.windowGlow, [0.75, 0.72, 1.1], [Math.PI / 2, 0, 0.45]);
  addPart(g, porthole, mats.windowGlow, [-0.75, 0.72, 1.1], [Math.PI / 2, 0, -0.45]);

  const chimney = trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 0.72, 8), d);
  addPart(g, chimney, mats.cobbleStone, [0.35, 1.55, -0.2], [0, 0, -0.08]);

  return g;
}

function buildWatermill(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { group: THREE.Group; wheel: THREE.Group } {
  const g = new THREE.Group();
  const base = trackGeo(new THREE.BoxGeometry(2.3, 0.4, 1.8), d);
  addPart(g, base, mats.darkStone, [0, 0.2, 0]);

  const body = trackGeo(new THREE.BoxGeometry(2.15, 1.35, 1.68), d);
  addPart(g, body, mats.timberWarm, [0, 1.05, 0]);

  const roofHalf = trackGeo(new THREE.BoxGeometry(2.45, 0.13, 1.32), d);
  addPart(g, roofHalf, mats.thatchRoof, [0, 2.15, 0.46], [0.64, 0, 0]);
  addPart(g, roofHalf, mats.thatchRoof, [0, 2.15, -0.46], [-0.64, 0, 0]);

  const door = trackGeo(new THREE.BoxGeometry(0.55, 0.92, 0.15), d);
  addPart(g, door, mats.timberDark, [-0.32, 0.72, 0.85]);

  const win = trackGeo(new THREE.BoxGeometry(0.4, 0.4, 0.14), d);
  addPart(g, win, mats.windowGlow, [0.55, 1.12, 0.85]);

  const chimney = trackGeo(new THREE.BoxGeometry(0.32, 0.85, 0.32), d);
  addPart(g, chimney, mats.cobbleStone, [-0.68, 2.45, -0.25]);

  const wheel = new THREE.Group();
  wheel.position.set(1.25, 0.88, 0);

  const rimGeo = trackGeo(new THREE.TorusGeometry(0.7, 0.08, 8, 16), d);
  addPart(wheel, rimGeo, mats.timberDark, [0, 0, 0], [0, Math.PI / 2, 0]);
  addPart(wheel, rimGeo, mats.timberDark, [0.22, 0, 0], [0, Math.PI / 2, 0]);

  const axleGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.65, 8), d);
  addPart(wheel, axleGeo, mats.timberDark, [0.05, 0, 0], [0, 0, Math.PI / 2]);

  const paddleGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.06, 0.24), d);
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    addPart(
      wheel,
      paddleGeo,
      mats.timberWarm,
      [0.11, Math.sin(angle) * 0.68, Math.cos(angle) * 0.68],
      [-angle, 0, 0],
    );
  }

  g.add(wheel);
  return { group: g, wheel };
}

function buildCastle(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();

  // Raised stone citadel foundation
  const plinth = trackGeo(new THREE.BoxGeometry(3.4, 0.38, 2.85), d);
  addPart(g, plinth, mats.darkStone, [0, 0.15, 0]);

  // Curtain courtyard walls
  const frontWallLeft = trackGeo(new THREE.BoxGeometry(1.05, 1.55, 0.32), d);
  addPart(g, frontWallLeft, mats.cobbleStone, [-1.02, 1.05, 1.15]);
  addPart(g, frontWallLeft, mats.cobbleStone, [1.02, 1.05, 1.15]);

  const backWall = trackGeo(new THREE.BoxGeometry(3.0, 1.65, 0.32), d);
  addPart(g, backWall, mats.cobbleStone, [0, 1.1, -1.15]);

  const sideWall = trackGeo(new THREE.BoxGeometry(0.32, 1.55, 2.3), d);
  addPart(g, sideWall, mats.cobbleStone, [-1.42, 1.05, 0]);
  addPart(g, sideWall, mats.cobbleStone, [1.42, 1.05, 0]);

  // Crenellated merlons along front, side & rear walls
  const merlonGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.24, 0.24), d);
  for (const mx of [-1.05, -0.65, 0.65, 1.05]) {
    addPart(g, merlonGeo, mats.darkStone, [mx, 1.94, 1.15]);
  }
  for (const mx of [-1.05, -0.55, 0, 0.55, 1.05]) {
    addPart(g, merlonGeo, mats.darkStone, [mx, 2.02, -1.15]);
  }
  for (const mz of [-0.65, 0, 0.65]) {
    addPart(g, merlonGeo, mats.darkStone, [-1.42, 1.94, mz]);
    addPart(g, merlonGeo, mats.darkStone, [1.42, 1.94, mz]);
  }

  // Four corner round bastion turrets with conical slate roofs
  const turretBodyGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 2.35, 10), d);
  const turretRimGeo = trackGeo(new THREE.CylinderGeometry(0.49, 0.45, 0.22, 10), d);
  const turretRoofGeo = trackGeo(new THREE.ConeGeometry(0.58, 0.95, 10), d);
  const corners: [number, number][] = [
    [-1.44, 1.16],
    [1.44, 1.16],
    [-1.44, -1.16],
    [1.44, -1.16],
  ];
  for (const [cx, cz] of corners) {
    addPart(g, turretBodyGeo, mats.cobbleStone, [cx, 1.45, cz]);
    addPart(g, turretRimGeo, mats.darkStone, [cx, 2.66, cz]);
    addPart(g, turretRoofGeo, mats.slateRoof, [cx, 3.22, cz]);
  }

  // Grand central Keep tower rising above the castle walls
  const keepBody = trackGeo(new THREE.BoxGeometry(1.48, 2.75, 1.38), d);
  addPart(g, keepBody, mats.plasterWall, [0, 1.65, -0.18]);

  const keepTrim = trackGeo(new THREE.BoxGeometry(1.62, 0.2, 1.52), d);
  addPart(g, keepTrim, mats.darkStone, [0, 3.05, -0.18]);

  const keepRoof = trackGeo(new THREE.ConeGeometry(1.18, 1.38, 4), d);
  addPart(g, keepRoof, mats.terracottaRoof, [0, 3.82, -0.18], [0, Math.PI / 4, 0]);

  // Royal spire & banner flag
  const spirePole = trackGeo(new THREE.CylinderGeometry(0.03, 0.04, 0.65, 6), d);
  addPart(g, spirePole, mats.brass, [0, 4.65, -0.18]);

  const bannerFlag = trackGeo(new THREE.BoxGeometry(0.46, 0.22, 0.04), d);
  addPart(g, bannerFlag, mats.terracottaRoof, [0.24, 4.78, -0.18]);

  // Gatehouse arch, timber double doors & drawbridge ramp (+Z front)
  const gateTower = trackGeo(new THREE.BoxGeometry(1.06, 2.05, 0.56), d);
  addPart(g, gateTower, mats.darkStone, [0, 1.32, 1.16]);

  const gateDoor = trackGeo(new THREE.BoxGeometry(0.68, 1.02, 0.14), d);
  addPart(g, gateDoor, mats.timberDark, [0, 0.84, 1.42]);

  const gateBridge = trackGeo(new THREE.BoxGeometry(0.84, 0.1, 0.68), d);
  addPart(g, gateBridge, mats.timberWarm, [0, 0.22, 1.68], [0.14, 0, 0]);

  // Glowing keep & gatehouse windows
  const winGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.44, 0.14), d);
  addPart(g, winGeo, mats.windowGlow, [-0.36, 2.45, 0.5]);
  addPart(g, winGeo, mats.windowGlow, [0.36, 2.45, 0.5]);
  addPart(g, winGeo, mats.windowGlow, [0, 1.78, 1.42]);

  const lanternGeo = trackGeo(new THREE.OctahedronGeometry(0.09, 0), d);
  addPart(g, lanternGeo, mats.windowGlow, [-0.52, 1.15, 1.48]);
  addPart(g, lanternGeo, mats.windowGlow, [0.52, 1.15, 1.48]);

  return g;
}

function buildHutByArchitecture(
  arch: HutArchitecture,
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { group: THREE.Group; windmillBlades?: THREE.Group; waterwheel?: THREE.Group } {
  switch (arch) {
    case 'well':
      return { group: buildWell(mats, d) };
    case 'cottage':
      return { group: buildCottage(mats, d) };
    case 'watchtower':
      return { group: buildWatchtower(mats, d) };
    case 'workshop':
      return { group: buildWorkshop(mats, d) };
    case 'windmill': {
      const { group, blades } = buildWindmill(mats, d);
      return { group, windmillBlades: blades };
    }
    case 'lodge':
      return { group: buildLodge(mats, d) };
    case 'studyhall':
      return { group: buildStudyHall(mats, d) };
    case 'shiremound':
      return { group: buildShireMound(mats, d) };
    case 'watermill': {
      const { group, wheel } = buildWatermill(mats, d);
      return { group, waterwheel: wheel };
    }
    case 'castle':
      return { group: buildCastle(mats, d) };
    case 'gallery':
      return { group: buildGallery(mats, d) };
    case 'observatory':
      return { group: buildObservatory(mats, d) };
  }
}

function buildGallery(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();

  // Raised limestone exhibition terrace
  const plinth = trackGeo(new THREE.BoxGeometry(3.2, 0.26, 2.5), d);
  addPart(g, plinth, mats.cobbleStone, [0, 0.13, 0]);

  const frontSteps = trackGeo(new THREE.BoxGeometry(1.15, 0.16, 0.45), d);
  addPart(g, frontSteps, mats.darkStone, [0, 0.08, 1.38]);

  // Main gallery hall + upper clerestory pavilion
  const mainHall = trackGeo(new THREE.BoxGeometry(2.65, 1.48, 1.85), d);
  addPart(g, mainHall, mats.plasterWall, [0, 1.0, -0.05]);

  const upperClerestory = trackGeo(new THREE.BoxGeometry(1.55, 0.62, 1.08), d);
  addPart(g, upperClerestory, mats.warmOchreWall, [0, 2.04, -0.05]);

  // Timber frame pillars
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.54, 0.14), d);
  for (const [px, pz] of [
    [-1.28, 0.85],
    [1.28, 0.85],
    [-1.28, -0.95],
    [1.28, -0.95],
  ]) {
    addPart(g, pillarGeo, mats.timberDark, [px, 1.02, pz]);
  }

  // Main pitched slate roofs + brass finial spire
  const mainRoof = trackGeo(new THREE.ConeGeometry(2.12, 0.72, 4), d);
  addPart(g, mainRoof, mats.slateRoof, [0, 2.08, -0.05], [0, Math.PI / 4, 0]);

  const topRoof = trackGeo(new THREE.ConeGeometry(1.16, 0.72, 4), d);
  addPart(g, topRoof, mats.terracottaRoof, [0, 2.71, -0.05], [0, Math.PI / 4, 0]);

  const finial = trackGeo(new THREE.CylinderGeometry(0.03, 0.045, 0.48, 8), d);
  addPart(g, finial, mats.brass, [0, 3.24, -0.05]);

  // Entrance portico + warm double doors + glowing gallery display windows
  const door = trackGeo(new THREE.BoxGeometry(0.68, 1.05, 0.12), d);
  addPart(g, door, mats.timberDark, [0, 0.78, 0.9]);

  const winGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.65, 0.12), d);
  addPart(g, winGeo, mats.windowGlow, [-0.82, 1.04, 0.88]);
  addPart(g, winGeo, mats.windowGlow, [0.82, 1.04, 0.88]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.92, 0.28, 0.12), d), mats.windowGlow, [0, 2.04, 0.51]);

  // Outdoor courtyard data chart easels flanking entrance
  const easelStand = trackGeo(new THREE.BoxGeometry(0.08, 0.82, 0.08), d);
  const easelBoard = trackGeo(new THREE.BoxGeometry(0.56, 0.42, 0.06), d);
  const barGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.18, 0.03), d);
  for (const ex of [-1.05, 1.05]) {
    addPart(g, easelStand, mats.timberDark, [ex, 0.64, 1.18]);
    addPart(g, easelBoard, mats.plasterWall, [ex, 0.92, 1.2], [-0.22, 0, 0]);
    addPart(g, barGeo, mats.modernPoleGreen, [ex - 0.12, 0.88, 1.23], [-0.22, 0, 0], [1, 0.8, 1]);
    addPart(g, barGeo, mats.terracottaRoof, [ex, 0.93, 1.23], [-0.22, 0, 0], [1, 1.3, 1]);
    addPart(g, barGeo, mats.brass, [ex + 0.12, 0.9, 1.23], [-0.22, 0, 0], [1, 1.0, 1]);
  }

  return g;
}

function buildObservatory(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();

  // Raised stone courtyard foundation & front steps
  addPart(g, trackGeo(new THREE.BoxGeometry(3.15, 0.24, 2.45), d), mats.darkStone, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.08, 0.14, 0.42), d), mats.cobbleStone, [0, 0.07, 1.35]);

  // West scholarly wing (lab hall)
  addPart(g, trackGeo(new THREE.BoxGeometry(1.72, 1.38, 1.75), d), mats.plasterWall, [-0.52, 0.93, -0.06]);
  addPart(
    g,
    trackGeo(new THREE.ConeGeometry(1.42, 0.85, 4), d),
    mats.slateRoof,
    [-0.52, 2.02, -0.06],
    [0, Math.PI / 4, 0],
  );

  // East domed observatory turret
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.76, 0.84, 2.05, 12), d), mats.warmOchreWall, [0.76, 1.26, -0.08]);
  addPart(
    g,
    trackGeo(new THREE.SphereGeometry(0.78, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), d),
    mats.brass,
    [0.76, 2.28, -0.08],
  );
  // Brass telescope tube angled out of observatory dome
  addPart(
    g,
    trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 0.92, 8), d),
    mats.castIron,
    [0.76, 2.74, 0.42],
    [0.95, 0, 0],
  );
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.025, 0.04, 0.42, 8), d), mats.brass, [0.76, 3.22, -0.08]);

  // Timber door & warm glowing windows
  addPart(g, trackGeo(new THREE.BoxGeometry(0.56, 0.96, 0.12), d), mats.timberDark, [-0.52, 0.72, 0.84]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.4, 0.48, 0.12), d), mats.windowGlow, [-1.04, 1.0, 0.84]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.32, 0.42, 0.12), d), mats.windowGlow, [0.76, 1.48, 0.68]);

  // Flanking experiment chalkboards out front (model curve & A/B bars)
  const postGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.76, 0.08), d);
  const boardGeo = trackGeo(new THREE.BoxGeometry(0.52, 0.38, 0.06), d);
  for (const bx of [-1.15, 0.22]) {
    addPart(g, postGeo, mats.timberDark, [bx, 0.58, 1.08]);
    addPart(g, boardGeo, mats.brutalistSlate, [bx, 0.84, 1.1], [-0.18, 0, 0]);
  }
  addPart(g, trackGeo(new THREE.BoxGeometry(0.1, 0.2, 0.03), d), mats.modernPoleGreen, [0.12, 0.82, 1.13], [-0.18, 0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.1, 0.28, 0.03), d), mats.amberLedStrip, [0.28, 0.85, 1.13], [-0.18, 0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.34, 0.04, 0.03), d), mats.brass, [-1.15, 0.85, 1.13], [-0.18, 0, 0.45]);

  return g;
}

// ---------- MAN ON HORSE BUILDER ----------

function buildHorseRider(mats: VillageMaterials, d: THREE.BufferGeometry[]): HorseRiderRig {
  const root = new THREE.Group();
  const horseBody = new THREE.Group();
  root.add(horseBody);

  // Muscular equine ribcage barrel, chest, withers & croup (centered around y = 0.78)
  const barrelGeo = trackGeo(new THREE.CapsuleGeometry(0.22, 0.56, 6, 14), d);
  addPart(horseBody, barrelGeo, mats.horseCoat, [0, 0.78, -0.02], [Math.PI / 2, 0, 0], [0.96, 1.0, 1.02]);

  const chestGeo = trackGeo(new THREE.SphereGeometry(0.235, 12, 10), d);
  addPart(horseBody, chestGeo, mats.horseCoat, [0, 0.8, 0.34], [0, 0, 0], [0.95, 1.05, 1.06]);

  const withersGeo = trackGeo(new THREE.SphereGeometry(0.155, 10, 8), d);
  addPart(horseBody, withersGeo, mats.horseCoat, [0, 0.94, 0.25], [0, 0, 0], [0.9, 0.9, 1.15]);

  const croupGeo = trackGeo(new THREE.SphereGeometry(0.23, 12, 10), d);
  addPart(horseBody, croupGeo, mats.horseCoat, [0, 0.81, -0.35], [0, 0, 0], [0.96, 1.04, 1.1]);

  // Quilted saddle cloth, contoured leather saddle, pommel/cantle, girth & iron stirrups
  const blanketGeo = trackGeo(new THREE.CylinderGeometry(0.245, 0.25, 0.48, 12, 1, false, -Math.PI * 0.65, Math.PI * 1.3), d);
  addPart(horseBody, blanketGeo, mats.sailCanvas, [0, 0.8, -0.03], [Math.PI / 2, 0, 0], [0.98, 1.0, 1.0]);

  const saddleSeatGeo = trackGeo(new THREE.SphereGeometry(0.235, 12, 10), d);
  addPart(horseBody, saddleSeatGeo, mats.horseSaddle, [0, 0.96, -0.03], [0, 0, 0], [0.96, 0.45, 1.08]);

  const archGeo = trackGeo(new THREE.TorusGeometry(0.14, 0.028, 6, 12, Math.PI), d);
  addPart(horseBody, archGeo, mats.horseSaddle, [0, 0.99, 0.14], [-0.25, 0, 0]);
  addPart(horseBody, archGeo, mats.horseSaddle, [0, 1.01, -0.2], [0.35, 0, 0]);

  const girthGeo = trackGeo(new THREE.TorusGeometry(0.228, 0.022, 6, 16), d);
  addPart(horseBody, girthGeo, mats.horseSaddle, [0, 0.79, 0.05], [0, 0, 0], [0.98, 1.02, 1.0]);

  const stirrupStrapGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 6), d);
  const stirrupIronGeo = trackGeo(new THREE.TorusGeometry(0.044, 0.009, 5, 10), d);
  addPart(horseBody, stirrupStrapGeo, mats.horseSaddle, [-0.26, 0.88, 0.03], [0, 0, -0.18]);
  addPart(horseBody, stirrupIronGeo, mats.castIron, [-0.3, 0.7, 0.04], [0, Math.PI / 2, 0]);
  addPart(horseBody, stirrupStrapGeo, mats.horseSaddle, [0.26, 0.88, 0.03], [0, 0, 0.18]);
  addPart(horseBody, stirrupIronGeo, mats.castIron, [0.3, 0.7, 0.04], [0, Math.PI / 2, 0]);

  // 4 articulated 2-segment equine legs (shoulder/thigh, knee/hock, cannon bone, fetlock, flared hoof)
  const upperLegGeo = trackGeo(new THREE.CylinderGeometry(0.078, 0.054, 0.27, 10), d);
  const kneeGeo = trackGeo(new THREE.SphereGeometry(0.056, 8, 8), d);
  const cannonGeo = trackGeo(new THREE.CylinderGeometry(0.046, 0.036, 0.24, 10), d);
  const fetlockGeo = trackGeo(new THREE.SphereGeometry(0.042, 8, 8), d);
  const hoofGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.062, 0.08, 10), d);

  const makeLeg = (x: number, z: number, isBack: boolean) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.6, z);
    addPart(leg, upperLegGeo, mats.horseCoat, [0, -0.13, isBack ? -0.01 : 0.01], [isBack ? 0.1 : -0.04, 0, 0]);
    addPart(leg, kneeGeo, mats.horseCoat, [0, -0.265, isBack ? -0.025 : 0.015]);
    addPart(leg, cannonGeo, mats.horseCoat, [0, -0.39, isBack ? -0.01 : 0.005], [isBack ? -0.08 : 0.02, 0, 0]);
    addPart(leg, fetlockGeo, mats.horseMane, [0, -0.515, 0.01]);
    addPart(leg, hoofGeo, mats.horseMane, [0, -0.56, 0.02]);
    horseBody.add(leg);
    return leg;
  };

  const frontLeftLeg = makeLeg(-0.155, 0.39, false);
  const frontRightLeg = makeLeg(0.155, 0.39, false);
  const backLeftLeg = makeLeg(-0.155, -0.38, true);
  const backRightLeg = makeLeg(0.155, -0.38, true);

  // Tapered muscular equine neck, layered crest mane, sculpted head, muzzle, eyes, ears & bridle
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.89, 0.42);
  horseBody.add(neckPivot);

  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.178, 0.56, 12), d);
  addPart(neckPivot, neckGeo, mats.horseCoat, [0, 0.22, 0.13], [0.54, 0, 0]);

  const maneTuftGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.18, 6), d);
  for (let m = 0; m < 5; m++) {
    const frac = m / 4;
    addPart(
      neckPivot,
      maneTuftGeo,
      mats.horseMane,
      [0.018 * (m % 2 === 0 ? 1 : -1), 0.14 + frac * 0.33, -0.01 + frac * 0.2],
      [-0.85, 0, (m % 2 === 0 ? 0.18 : -0.18)],
    );
  }

  // Sculpted equine skull & tapered muzzle
  const headGeo = trackGeo(new THREE.CapsuleGeometry(0.105, 0.19, 6, 12), d);
  addPart(neckPivot, headGeo, mats.horseCoat, [0, 0.45, 0.33], [Math.PI / 2 + 0.42, 0, 0], [0.92, 1.0, 1.05]);

  const muzzleGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.095, 0.2, 10), d);
  addPart(neckPivot, muzzleGeo, mats.horseCoat, [0, 0.34, 0.47], [Math.PI / 2 + 0.44, 0, 0]);

  const noseTipGeo = trackGeo(new THREE.SphereGeometry(0.066, 10, 8), d);
  addPart(neckPivot, noseTipGeo, mats.horseMane, [0, 0.29, 0.56], [0, 0, 0], [0.96, 0.86, 1.0]);

  // Equine eyes & forelock
  const horseEyeGeo = trackGeo(new THREE.SphereGeometry(0.022, 8, 8), d);
  addPart(neckPivot, horseEyeGeo, mats.castIron, [-0.092, 0.49, 0.36]);
  addPart(neckPivot, horseEyeGeo, mats.castIron, [0.092, 0.49, 0.36]);
  addPart(neckPivot, trackGeo(new THREE.ConeGeometry(0.042, 0.14, 6), d), mats.horseMane, [0, 0.55, 0.32], [1.25, 0, 0]);

  // Alert curved equine ears
  const earGeo = trackGeo(new THREE.ConeGeometry(0.036, 0.135, 7), d);
  addPart(neckPivot, earGeo, mats.horseCoat, [-0.072, 0.59, 0.25], [0.18, 0, 0.16]);
  addPart(neckPivot, earGeo, mats.horseCoat, [0.072, 0.59, 0.25], [0.18, 0, -0.16]);

  // Leather bridle (noseband, headstall, brass bit rings & rein straps)
  const nosebandGeo = trackGeo(new THREE.TorusGeometry(0.075, 0.011, 5, 12), d);
  addPart(neckPivot, nosebandGeo, mats.horseSaddle, [0, 0.34, 0.48], [0.44, 0, 0]);
  const browbandGeo = trackGeo(new THREE.TorusGeometry(0.095, 0.011, 5, 12), d);
  addPart(neckPivot, browbandGeo, mats.horseSaddle, [0, 0.51, 0.31], [0.42, 0, 0]);
  const bitRingGeo = trackGeo(new THREE.TorusGeometry(0.024, 0.006, 5, 10), d);
  addPart(neckPivot, bitRingGeo, mats.brass, [-0.076, 0.3, 0.52], [0, Math.PI / 2, 0]);
  addPart(neckPivot, bitRingGeo, mats.brass, [0.076, 0.3, 0.52], [0, Math.PI / 2, 0]);
  const reinGeo = trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.5, 5), d);
  addPart(neckPivot, reinGeo, mats.horseSaddle, [-0.1, 0.32, 0.28], [1.48, 0, -0.09]);
  addPart(neckPivot, reinGeo, mats.horseSaddle, [0.1, 0.32, 0.28], [1.48, 0, 0.09]);

  // Multi-strand flowing tail pivoted at croup
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.91, -0.54);
  const tailMainGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.018, 0.52, 8), d);
  const tailSideGeo = trackGeo(new THREE.ConeGeometry(0.044, 0.44, 7), d);
  addPart(tailPivot, tailMainGeo, mats.horseMane, [0, -0.22, -0.09], [0.44, 0, 0]);
  addPart(tailPivot, tailSideGeo, mats.horseMane, [-0.03, -0.18, -0.07], [2.75, 0, -0.12]);
  addPart(tailPivot, tailSideGeo, mats.horseMane, [0.03, -0.18, -0.07], [2.75, 0, 0.12]);
  horseBody.add(tailPivot);

  // Sculpted Explorer Rider seated astride the saddle
  const riderMounted = new THREE.Group();
  riderMounted.position.set(0, 1.03, -0.03);
  horseBody.add(riderMounted);

  // Pelvis & straddling thighs, knees, shins & heeled riding boots resting in stirrups
  addPart(riderMounted, trackGeo(new THREE.SphereGeometry(0.145, 10, 8), d), mats.walkerPants, [0, 0.03, 0], [0, 0, 0], [1.14, 0.68, 0.88]);
  const rThighGeo = trackGeo(new THREE.CapsuleGeometry(0.064, 0.2, 4, 8), d);
  const rShinGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.044, 0.22, 8), d);
  const rBootFootGeo = trackGeo(new THREE.CapsuleGeometry(0.046, 0.11, 4, 8), d);
  for (const side of [-1, 1] as const) {
    addPart(riderMounted, rThighGeo, mats.walkerPants, [side * 0.22, -0.04, 0.05], [0.35, 0, -side * 0.42]);
    addPart(riderMounted, rShinGeo, mats.walkerBoots, [side * 0.29, -0.21, 0.07], [-0.15, 0, -side * 0.06]);
    addPart(riderMounted, rBootFootGeo, mats.walkerBoots, [side * 0.3, -0.32, 0.11], [Math.PI / 2, 0, 0]);
  }

  // Tailored tapered jacket torso, waist belt, brass buckle, collar & expedition pack
  const rTorsoGeo = trackGeo(new THREE.CylinderGeometry(0.165, 0.135, 0.4, 12), d);
  addPart(riderMounted, rTorsoGeo, mats.walkerJacket, [0, 0.24, 0], [0, 0, 0], [1.08, 1.0, 0.76]);
  addPart(riderMounted, trackGeo(new THREE.CylinderGeometry(0.142, 0.144, 0.055, 12), d), mats.walkerBoots, [0, 0.08, 0], [0, 0, 0], [1.08, 1.0, 0.78]);
  addPart(riderMounted, trackGeo(new THREE.BoxGeometry(0.055, 0.048, 0.025), d), mats.brass, [0, 0.08, 0.11]);
  addPart(riderMounted, trackGeo(new THREE.TorusGeometry(0.095, 0.028, 6, 12), d), mats.timberWarm, [0, 0.44, 0.01], [Math.PI / 2, 0, 0]);

  // Field pack + rolled canvas bedroll
  addPart(riderMounted, trackGeo(new THREE.CapsuleGeometry(0.09, 0.15, 4, 8), d), mats.timberWarm, [0, 0.26, -0.16], [0, 0, 0], [1.25, 1.0, 0.65]);
  addPart(riderMounted, trackGeo(new THREE.CylinderGeometry(0.046, 0.046, 0.26, 8), d), mats.sailCanvas, [0, 0.4, -0.16], [0, 0, Math.PI / 2]);

  // Shoulders, tapered sleeves, forearms & hands gripping forward toward reins
  const rShoulderGeo = trackGeo(new THREE.SphereGeometry(0.068, 8, 8), d);
  const rArmGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.042, 0.3, 8), d);
  const rHandGeo = trackGeo(new THREE.SphereGeometry(0.046, 8, 8), d);
  for (const side of [-1, 1] as const) {
    addPart(riderMounted, rShoulderGeo, mats.walkerJacket, [side * 0.19, 0.39, 0.01]);
    addPart(riderMounted, rArmGeo, mats.walkerJacket, [side * 0.2, 0.29, 0.13], [-0.95, 0, -side * 0.16]);
    addPart(riderMounted, rHandGeo, mats.skin, [side * 0.14, 0.19, 0.26]);
  }

  // Sculpted neck, oval head, nose, eyes, hair & explorer cap
  addPart(riderMounted, trackGeo(new THREE.CylinderGeometry(0.056, 0.068, 0.1, 8), d), mats.skin, [0, 0.48, 0.01]);
  addPart(riderMounted, trackGeo(new THREE.SphereGeometry(0.142, 14, 12), d), mats.skin, [0, 0.6, 0.02], [0, 0, 0], [0.92, 1.08, 0.96]);
  addPart(riderMounted, trackGeo(new THREE.ConeGeometry(0.02, 0.05, 6), d), mats.skin, [0, 0.595, 0.15], [Math.PI / 2.2, 0, 0]);
  const rEyeGeo = trackGeo(new THREE.SphereGeometry(0.015, 6, 6), d);
  addPart(riderMounted, rEyeGeo, mats.castIron, [-0.046, 0.625, 0.135]);
  addPart(riderMounted, rEyeGeo, mats.castIron, [0.046, 0.625, 0.135]);

  const hairGeo = trackGeo(new THREE.SphereGeometry(0.152, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), d);
  addPart(riderMounted, hairGeo, mats.walkerHair, [0, 0.615, 0.01], [-0.08, 0, 0], [0.94, 1.05, 0.98]);
  addPart(riderMounted, trackGeo(new THREE.CylinderGeometry(0.14, 0.15, 0.065, 12), d), mats.timberDark, [0, 0.68, 0.015], [-0.08, 0, 0], [0.95, 1.0, 1.02]);
  const capBrim = trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.025, 12, 1, false, -Math.PI * 0.45, Math.PI * 0.9), d);
  addPart(riderMounted, capBrim, mats.timberDark, [0, 0.655, 0.1], [0.08, 0, 0]);

  for (const leg of [frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg]) {
    mergeStaticGroupByMaterial(leg, d);
  }
  mergeStaticGroupByMaterial(neckPivot, d);
  mergeStaticGroupByMaterial(tailPivot, d);
  mergeStaticGroupByMaterial(riderMounted, d);
  mergeStaticGroupByMaterial(horseBody, d, {
    skipObjects: new Set([
      frontLeftLeg,
      frontRightLeg,
      backLeftLeg,
      backRightLeg,
      neckPivot,
      tailPivot,
      riderMounted,
    ]),
  });

  return {
    root,
    horseBody,
    frontLeftLeg,
    frontRightLeg,
    backLeftLeg,
    backRightLeg,
    neckPivot,
    tailPivot,
    riderMounted,
  };
}

// ---------- DISMOUNTED MAN ON FOOT / COOKING RIG ----------

function buildManOnFoot(mats: VillageMaterials, d: THREE.BufferGeometry[]): ManOnFootRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const thighGeo = trackGeo(new THREE.CylinderGeometry(0.064, 0.05, 0.22, 8), d);
  const shinGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.042, 0.15, 8), d);
  const bootFootGeo = trackGeo(new THREE.CapsuleGeometry(0.046, 0.1, 4, 8), d);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.095, 0.42, 0);
  addPart(leftLeg, thighGeo, mats.walkerPants, [0, -0.1, 0]);
  addPart(leftLeg, shinGeo, mats.walkerBoots, [0, -0.28, 0]);
  addPart(leftLeg, bootFootGeo, mats.walkerBoots, [0, -0.37, 0.04], [Math.PI / 2, 0, 0]);
  body.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.095, 0.42, 0);
  addPart(rightLeg, thighGeo, mats.walkerPants, [0, -0.1, 0]);
  addPart(rightLeg, shinGeo, mats.walkerBoots, [0, -0.28, 0]);
  addPart(rightLeg, bootFootGeo, mats.walkerBoots, [0, -0.37, 0.04], [Math.PI / 2, 0, 0]);
  body.add(rightLeg);

  // Tailored torso, belt with brass buckle, collar & field backpack
  addPart(body, trackGeo(new THREE.SphereGeometry(0.14, 10, 8), d), mats.walkerPants, [0, 0.43, 0], [0, 0, 0], [1.1, 0.65, 0.82]);
  const torsoGeo = trackGeo(new THREE.CylinderGeometry(0.168, 0.138, 0.42, 12), d);
  addPart(body, torsoGeo, mats.walkerJacket, [0, 0.64, 0], [0, 0, 0], [1.08, 1.0, 0.78]);

  const beltGeo = trackGeo(new THREE.CylinderGeometry(0.146, 0.148, 0.058, 12), d);
  addPart(body, beltGeo, mats.walkerBoots, [0, 0.47, 0], [0, 0, 0], [1.08, 1.0, 0.8]);
  addPart(body, trackGeo(new THREE.BoxGeometry(0.055, 0.048, 0.025), d), mats.brass, [0, 0.47, 0.115]);
  addPart(body, trackGeo(new THREE.TorusGeometry(0.095, 0.026, 6, 12), d), mats.timberWarm, [0, 0.85, 0.01], [Math.PI / 2, 0, 0]);

  addPart(body, trackGeo(new THREE.CapsuleGeometry(0.09, 0.15, 4, 8), d), mats.timberWarm, [0, 0.66, -0.16], [0, 0, 0], [1.25, 1.0, 0.65]);
  addPart(body, trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.25, 8), d), mats.sailCanvas, [0, 0.8, -0.16], [0, 0, Math.PI / 2]);

  const shoulderGeo = trackGeo(new THREE.SphereGeometry(0.064, 8, 8), d);
  const armGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.04, 0.3, 8), d);
  const handGeo = trackGeo(new THREE.SphereGeometry(0.046, 8, 8), d);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.21, 0.82, 0);
  addPart(leftArm, shoulderGeo, mats.walkerJacket, [0.02, -0.01, 0]);
  addPart(leftArm, armGeo, mats.walkerJacket, [0, -0.15, 0]);
  addPart(leftArm, handGeo, mats.skin, [0, -0.32, 0]);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.21, 0.82, 0);
  addPart(rightArm, shoulderGeo, mats.walkerJacket, [-0.02, -0.01, 0]);
  addPart(rightArm, armGeo, mats.walkerJacket, [0, -0.15, 0]);
  addPart(rightArm, handGeo, mats.skin, [0, -0.32, 0]);

  // Wooden cooking spoon held in right hand (shown when cooking by fire)
  const spoonGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.022, 0.46, 6), d);
  const spoon = addPart(rightArm, spoonGeo, mats.timberWarm, [0, -0.33, 0.2], [Math.PI / 2.2, 0, 0]);
  body.add(rightArm);

  const head = new THREE.Group();
  head.position.set(0, 0.88, 0);
  addPart(head, trackGeo(new THREE.CylinderGeometry(0.054, 0.066, 0.08, 8), d), mats.skin, [0, 0.02, 0]);
  addPart(head, trackGeo(new THREE.SphereGeometry(0.142, 14, 12), d), mats.skin, [0, 0.14, 0], [0, 0, 0], [0.92, 1.08, 0.96]);
  addPart(head, trackGeo(new THREE.ConeGeometry(0.02, 0.05, 6), d), mats.skin, [0, 0.135, 0.135], [Math.PI / 2.2, 0, 0]);
  const fEyeGeo = trackGeo(new THREE.SphereGeometry(0.015, 6, 6), d);
  addPart(head, fEyeGeo, mats.castIron, [-0.046, 0.165, 0.12]);
  addPart(head, fEyeGeo, mats.castIron, [0.046, 0.165, 0.12]);

  const hairGeo = trackGeo(new THREE.SphereGeometry(0.152, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), d);
  addPart(head, hairGeo, mats.walkerHair, [0, 0.155, -0.01], [-0.08, 0, 0], [0.94, 1.05, 0.98]);
  addPart(head, trackGeo(new THREE.CylinderGeometry(0.14, 0.15, 0.065, 12), d), mats.timberDark, [0, 0.22, -0.005], [-0.08, 0, 0], [0.95, 1.0, 1.02]);
  const capBrim = trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.025, 12, 1, false, -Math.PI * 0.45, Math.PI * 0.9), d);
  addPart(head, capBrim, mats.timberDark, [0, 0.195, 0.085], [0.08, 0, 0]);
  body.add(head);

  mergeStaticGroupByMaterial(leftLeg, d);
  mergeStaticGroupByMaterial(rightLeg, d);
  mergeStaticGroupByMaterial(leftArm, d);
  mergeStaticGroupByMaterial(rightArm, d, { skipObjects: new Set([spoon]) });
  mergeStaticGroupByMaterial(head, d);
  mergeStaticGroupByMaterial(body, d, {
    skipObjects: new Set([leftLeg, rightLeg, leftArm, rightArm, head]),
  });

  return { root, body, leftLeg, rightLeg, leftArm, rightArm, head, spoon };
}

// ---------- HORSE STABLE & CAMPFIRE COOKING HEARTH ----------

function buildStableAndCampfire(
  scene: THREE.Scene,
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  useShadows: boolean,
  eraContainers: Record<TownEra, THREE.Object3D[]>,
): {
  campfire: CampfireEffects;
  stableAnchor: THREE.Group;
  campGroup: THREE.Group;
  benchGroup: THREE.Group;
} {
  // 1. Era-aware Stable / Carports (Rustic Timber / Modern Carport / Evening Brick Garage)
  const stableAnchor = new THREE.Group();
  stableAnchor.position.set(STABLE_CAMP.stableCenter[0], 0, STABLE_CAMP.stableCenter[1]);
  stableAnchor.rotation.y = STABLE_CAMP.stallYaw;

  const stable = new THREE.Group();
  const dirtFloor = trackGeo(new THREE.BoxGeometry(1.9, 0.04, 1.55), d);
  addPart(stable, dirtFloor, mats.dirtPath, [0, 0.02, 0]);

  const hayBed = trackGeo(new THREE.BoxGeometry(1.45, 0.07, 1.1), d);
  addPart(stable, hayBed, mats.thatchRoof, [0, 0.055, -0.06]);

  const postGeo = trackGeo(new THREE.BoxGeometry(0.13, 1.55, 0.13), d);
  addPart(stable, postGeo, mats.timberDark, [-0.88, 0.77, -0.68]);
  addPart(stable, postGeo, mats.timberDark, [0.88, 0.77, -0.68]);
  addPart(stable, postGeo, mats.timberDark, [-0.88, 0.77, 0.68]);
  addPart(stable, postGeo, mats.timberDark, [0.88, 0.77, 0.68]);

  const backWall = trackGeo(new THREE.BoxGeometry(1.82, 1.32, 0.1), d);
  addPart(stable, backWall, mats.timberWarm, [0, 0.68, -0.7]);

  const sideWall = trackGeo(new THREE.BoxGeometry(0.1, 1.24, 1.4), d);
  addPart(stable, sideWall, mats.timberWarm, [-0.9, 0.64, 0]);
  addPart(stable, sideWall, mats.timberWarm, [0.9, 0.64, 0]);

  const stableRoof = trackGeo(new THREE.BoxGeometry(2.2, 0.12, 1.85), d);
  addPart(stable, stableRoof, mats.terracottaRoof, [0, 1.62, 0], [0.18, 0, 0]);

  // Hitching post right beside stable entrance
  const hitchPost = trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 0.85, 6), d);
  addPart(stable, hitchPost, mats.timberDark, [1.18, 0.42, 0.58]);
  const lantern = trackGeo(new THREE.OctahedronGeometry(0.09, 0), d);
  addPart(stable, lantern, mats.windowGlow, [0.88, 1.35, 0.76]);

  mergeStaticGroupByMaterial(stable, d);
  setShadow(stable, useShadows, useShadows);
  stableAnchor.add(stable);
  eraContainers.day.push(stable);

  scene.add(stableAnchor);

  // 2. Campfire Ring + Tripod + Hanging Cooking Pot
  const camp = new THREE.Group();
  camp.position.set(STABLE_CAMP.firePos[0], 0, STABLE_CAMP.firePos[1]);

  const stoneGeo = trackGeo(new THREE.DodecahedronGeometry(0.12, 0), d);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    addPart(camp, stoneGeo, mats.darkStone, [Math.cos(a) * 0.42, 0.07, Math.sin(a) * 0.42], [0, a, 0]);
  }

  const woodLogGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.58, 6), d);
  addPart(camp, woodLogGeo, mats.timberDark, [0, 0.07, 0], [Math.PI / 2, 0, 0.45]);
  addPart(camp, woodLogGeo, mats.timberDark, [0, 0.07, 0], [Math.PI / 2, 0, -0.55]);
  addPart(camp, woodLogGeo, mats.timberDark, [0, 0.09, 0], [Math.PI / 2, 0, 1.45]);

  const flameOuterGeo = trackGeo(new THREE.ConeGeometry(0.19, 0.44, 7), d);
  const flameOuter = addPart(camp, flameOuterGeo, mats.fireFlame, [0, 0.27, 0]);

  const flameInnerGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.3, 6), d);
  const flameInner = addPart(camp, flameInnerGeo, mats.windowGlow, [0.02, 0.22, -0.02]);

  // Tripod poles over campfire
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.032, 1.28, 6), d);
  addPart(camp, poleGeo, mats.timberWarm, [-0.36, 0.56, -0.22], [0.2, 0, -0.34]);
  addPart(camp, poleGeo, mats.timberWarm, [0.36, 0.56, -0.22], [0.2, 0, 0.34]);
  addPart(camp, poleGeo, mats.timberWarm, [0, 0.56, 0.4], [-0.36, 0, 0]);

  // Hanging chain + cast-iron cooking cauldron
  const chainGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 5), d);
  addPart(camp, chainGeo, mats.castIron, [0, 0.88, 0]);

  const potGeo = trackGeo(new THREE.CylinderGeometry(0.21, 0.16, 0.25, 12), d);
  addPart(camp, potGeo, mats.castIron, [0, 0.58, 0]);

  const stewGeo = trackGeo(new THREE.CircleGeometry(0.185, 12), d);
  const stewSurface = addPart(camp, stewGeo, mats.terracottaRoof, [0, 0.71, 0], [-Math.PI / 2, 0, 0]);

  mergeStaticGroupByMaterial(camp, d, {
    skipObjects: new Set([flameOuter, flameInner, stewSurface]),
  });

  let fireLight: THREE.PointLight | null = null;
  if (useShadows) {
    fireLight = new THREE.PointLight(0xff8433, 2.4, 5.5, 1.8);
    fireLight.position.set(0, 0.55, 0);
    camp.add(fireLight);
  }

  scene.add(camp);

  // 3. Wooden Log Seat beside the Campfire
  const bench = new THREE.Group();
  bench.position.set(STABLE_CAMP.seatPos[0], 0, STABLE_CAMP.seatPos[1]);
  bench.rotation.y = Math.atan2(
    STABLE_CAMP.firePos[0] - STABLE_CAMP.seatPos[0],
    STABLE_CAMP.firePos[1] - STABLE_CAMP.seatPos[1],
  );
  const benchLogGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.17, 0.72, 8), d);
  addPart(bench, benchLogGeo, mats.timberWarm, [0, 0.18, 0], [0, 0, Math.PI / 2]);
  const chockGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.14, 0.22), d);
  addPart(bench, chockGeo, mats.timberDark, [-0.24, 0.07, 0]);
  addPart(bench, chockGeo, mats.timberDark, [0.24, 0.07, 0]);
  mergeStaticGroupByMaterial(bench, d);
  setShadow(bench, useShadows, useShadows);
  scene.add(bench);

  return {
    campfire: { flameOuter, flameInner, fireLight, stewSurface },
    stableAnchor,
    campGroup: camp,
    benchGroup: bench,
  };
}

// ---------- ROAMING ANIMALS & STREAM FISH BUILDERS ----------

function buildSheepMesh(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { root: THREE.Group; body: THREE.Group; headPivot: THREE.Group; legs: THREE.Group[] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Fluffy layered fleece torso (overlapping soft wool spheres + stubby wool tail)
  const coreWoolGeo = trackGeo(new THREE.CapsuleGeometry(0.2, 0.24, 5, 10), d);
  addPart(body, coreWoolGeo, mats.sheepWool, [0, 0.34, 0], [Math.PI / 2, 0, 0], [1.05, 1.0, 0.96]);
  const puffGeo = trackGeo(new THREE.SphereGeometry(0.17, 10, 8), d);
  addPart(body, puffGeo, mats.sheepWool, [-0.08, 0.36, 0.08]);
  addPart(body, puffGeo, mats.sheepWool, [0.08, 0.36, 0.08]);
  addPart(body, puffGeo, mats.sheepWool, [-0.07, 0.37, -0.1]);
  addPart(body, puffGeo, mats.sheepWool, [0.07, 0.37, -0.1]);
  addPart(body, trackGeo(new THREE.SphereGeometry(0.085, 8, 6), d), mats.sheepWool, [0, 0.36, -0.28]);

  // Slender tapered legs + tiny cloven hooves
  const legGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.026, 0.21, 8), d);
  const hoofGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.034, 0.035, 8), d);
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [
    [-0.1, 0.14],
    [0.1, 0.14],
    [-0.1, -0.14],
    [0.1, -0.14],
  ]) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.22, lz);
    addPart(leg, legGeo, mats.horseMane, [0, -0.1, 0]);
    addPart(leg, hoofGeo, mats.castIron, [0, -0.205, 0.005]);
    body.add(leg);
    legs.push(leg);
  }

  // Sculpted ovine head, tapered dark muzzle, fluffy wool crown, eyes & drooping ears
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.4, 0.24);
  addPart(headPivot, trackGeo(new THREE.SphereGeometry(0.095, 10, 8), d), mats.horseMane, [0, 0.01, 0.05], [0.22, 0, 0], [0.85, 0.9, 1.25]);
  addPart(headPivot, trackGeo(new THREE.SphereGeometry(0.06, 8, 8), d), mats.horseMane, [0, -0.02, 0.14], [0, 0, 0], [0.85, 0.78, 1.0]);
  addPart(headPivot, trackGeo(new THREE.SphereGeometry(0.075, 8, 6), d), mats.sheepWool, [0, 0.08, 0.02], [0, 0, 0], [1.0, 0.7, 0.9]);
  const sEyeGeo = trackGeo(new THREE.SphereGeometry(0.015, 6, 6), d);
  addPart(headPivot, sEyeGeo, mats.sailCanvas, [-0.058, 0.03, 0.1]);
  addPart(headPivot, sEyeGeo, mats.sailCanvas, [0.058, 0.03, 0.1]);
  const earGeo = trackGeo(new THREE.CapsuleGeometry(0.02, 0.06, 4, 6), d);
  addPart(headPivot, earGeo, mats.horseMane, [-0.095, 0.02, 0.02], [0, 0, 0.72]);
  addPart(headPivot, earGeo, mats.horseMane, [0.095, 0.02, 0.02], [0, 0, -0.72]);
  body.add(headPivot);

  for (const leg of legs) mergeStaticGroupByMaterial(leg, d);
  mergeStaticGroupByMaterial(headPivot, d);
  mergeStaticGroupByMaterial(body, d, { skipObjects: new Set([...legs, headPivot]) });

  return { root, body, headPivot, legs };
}

function buildDeerMesh(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  hasAntlers: boolean,
): { root: THREE.Group; body: THREE.Group; headPivot: THREE.Group; legs: THREE.Group[] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Graceful streamlined cervid body, chest curve, rump & white underbelly/tail
  addPart(body, trackGeo(new THREE.CapsuleGeometry(0.145, 0.42, 6, 12), d), mats.deerCoat, [0, 0.56, 0], [Math.PI / 2, 0, 0], [0.92, 1.0, 1.04]);
  addPart(body, trackGeo(new THREE.SphereGeometry(0.145, 10, 8), d), mats.deerCoat, [0, 0.57, 0.22], [0, 0, 0], [0.9, 1.04, 1.0]);
  addPart(body, trackGeo(new THREE.SphereGeometry(0.145, 10, 8), d), mats.deerCoat, [0, 0.58, -0.22], [0, 0, 0], [0.92, 1.05, 1.04]);
  addPart(body, trackGeo(new THREE.CapsuleGeometry(0.105, 0.34, 4, 8), d), mats.sailCanvas, [0, 0.49, 0], [Math.PI / 2, 0, 0], [0.82, 1.0, 0.78]);
  addPart(body, trackGeo(new THREE.ConeGeometry(0.055, 0.14, 6), d), mats.sheepWool, [0, 0.64, -0.36], [-0.95, 0, 0]);

  // Slender 2-segment cervid legs with knee joint & dark hooves
  const upperGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.03, 0.22, 8), d);
  const jointGeo = trackGeo(new THREE.SphereGeometry(0.032, 6, 6), d);
  const lowerGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.02, 0.2, 8), d);
  const hoofGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.03, 0.04, 8), d);
  const legs: THREE.Group[] = [];
  for (const [lx, lz, isBack] of [
    [-0.088, 0.22, false],
    [0.088, 0.22, false],
    [-0.088, -0.22, true],
    [0.088, -0.22, true],
  ] as const) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.44, lz);
    addPart(leg, upperGeo, mats.deerCoat, [0, -0.1, isBack ? -0.01 : 0], [isBack ? 0.12 : -0.03, 0, 0]);
    addPart(leg, jointGeo, mats.deerCoat, [0, -0.21, isBack ? -0.02 : 0.005]);
    addPart(leg, lowerGeo, mats.deerCoat, [0, -0.315, 0]);
    addPart(leg, hoofGeo, mats.horseMane, [0, -0.42, 0.005]);
    body.add(leg);
    legs.push(leg);
  }

  // Graceful tapered neck, sculpted head, dark nose, eyes, alert ears & branched stag antlers
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.63, 0.27);
  addPart(headPivot, trackGeo(new THREE.CylinderGeometry(0.056, 0.095, 0.34, 10), d), mats.deerCoat, [0, 0.16, 0.06], [0.38, 0, 0]);
  addPart(headPivot, trackGeo(new THREE.SphereGeometry(0.078, 10, 8), d), mats.deerCoat, [0, 0.32, 0.16], [0.15, 0, 0], [0.88, 0.9, 1.3]);
  addPart(headPivot, trackGeo(new THREE.CylinderGeometry(0.03, 0.055, 0.14, 8), d), mats.deerCoat, [0, 0.28, 0.26], [Math.PI / 2 + 0.18, 0, 0]);
  addPart(headPivot, trackGeo(new THREE.SphereGeometry(0.026, 6, 6), d), mats.castIron, [0, 0.268, 0.33]);
  const dEyeGeo = trackGeo(new THREE.SphereGeometry(0.015, 6, 6), d);
  addPart(headPivot, dEyeGeo, mats.castIron, [-0.058, 0.34, 0.19]);
  addPart(headPivot, dEyeGeo, mats.castIron, [0.058, 0.34, 0.19]);

  const earGeo = trackGeo(new THREE.ConeGeometry(0.034, 0.125, 6), d);
  addPart(headPivot, earGeo, mats.deerCoat, [-0.072, 0.4, 0.1], [0.1, 0, 0.48], [0.7, 1.0, 1.1]);
  addPart(headPivot, earGeo, mats.deerCoat, [0.072, 0.4, 0.1], [0.1, 0, -0.48], [0.7, 1.0, 1.1]);

  if (hasAntlers) {
    const beamGeo = trackGeo(new THREE.CylinderGeometry(0.01, 0.016, 0.26, 6), d);
    const tineGeo = trackGeo(new THREE.ConeGeometry(0.01, 0.11, 5), d);
    for (const side of [-1, 1] as const) {
      addPart(headPivot, beamGeo, mats.timberWarm, [side * 0.065, 0.47, 0.11], [-0.22, 0, -side * 0.36]);
      addPart(headPivot, tineGeo, mats.timberWarm, [side * 0.08, 0.46, 0.18], [0.55, 0, -side * 0.2]);
      addPart(headPivot, tineGeo, mats.timberWarm, [side * 0.12, 0.57, 0.08], [-0.15, 0, -side * 0.55]);
      addPart(headPivot, tineGeo, mats.timberWarm, [side * 0.095, 0.59, 0.13], [0.15, 0, -side * 0.18]);
    }
  }

  body.add(headPivot);
  for (const leg of legs) mergeStaticGroupByMaterial(leg, d);
  mergeStaticGroupByMaterial(headPivot, d);
  mergeStaticGroupByMaterial(body, d, { skipObjects: new Set([...legs, headPivot]) });

  return { root, body, headPivot, legs };
}

function buildWolfMesh(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  isFox = false,
): {
  root: THREE.Group;
  body: THREE.Group;
  headPivot: THREE.Group;
  legs: THREE.Group[];
  tailPivot: THREE.Group;
} {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const s = isFox ? 0.78 : 1.0;
  const furMat = isFox ? mats.terracottaRoof : mats.brutalistSlate;
  const accentMat = isFox ? mats.sheepWool : mats.darkStone;

  // Athletic canine/vulpine ribcage, deep ruffed chest, lean waist & hindquarters
  addPart(body, trackGeo(new THREE.CapsuleGeometry(0.135 * s, 0.36 * s, 6, 12), d), furMat, [0, 0.43 * s, -0.02 * s], [Math.PI / 2, 0, 0], [0.92, 1.0, 0.96]);
  addPart(body, trackGeo(new THREE.SphereGeometry(0.155 * s, 10, 8), d), accentMat, [0, 0.45 * s, 0.18 * s], [0, 0, 0], [0.95, 1.02, 1.0]);
  addPart(body, trackGeo(new THREE.SphereGeometry(0.135 * s, 10, 8), d), furMat, [0, 0.44 * s, -0.22 * s], [0, 0, 0], [0.9, 1.0, 1.04]);

  // Lush multi-segment bushy tail (white-tipped for foxes)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.48 * s, -0.34 * s);
  addPart(
    tailPivot,
    trackGeo(new THREE.CapsuleGeometry(0.062 * s, 0.26 * s, 5, 8), d),
    furMat,
    [0, -0.04 * s, -0.15 * s],
    [1.18, 0, 0],
  );
  addPart(
    tailPivot,
    trackGeo(new THREE.ConeGeometry(0.06 * s, 0.18 * s, 7), d),
    isFox ? mats.sheepWool : accentMat,
    [0, -0.1 * s, -0.32 * s],
    [-1.25, 0, 0],
  );
  body.add(tailPivot);

  // Tapered athletic legs with paws
  const upperLegGeo = trackGeo(new THREE.CylinderGeometry(0.046 * s, 0.032 * s, 0.19 * s, 8), d);
  const lowerLegGeo = trackGeo(new THREE.CylinderGeometry(0.032 * s, 0.026 * s, 0.15 * s, 8), d);
  const pawGeo = trackGeo(new THREE.SphereGeometry(0.034 * s, 6, 6), d);
  const legs: THREE.Group[] = [];
  for (const [lx, lz, isBack] of [
    [-0.095 * s, 0.21 * s, false],
    [0.095 * s, 0.21 * s, false],
    [-0.095 * s, -0.22 * s, true],
    [0.095 * s, -0.22 * s, true],
  ] as const) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.35 * s, lz);
    addPart(leg, upperLegGeo, furMat, [0, -0.09 * s, isBack ? -0.01 * s : 0], [isBack ? 0.15 : -0.05, 0, 0]);
    addPart(leg, lowerLegGeo, isFox ? mats.horseMane : accentMat, [0, -0.24 * s, 0]);
    addPart(leg, pawGeo, isFox ? mats.horseMane : accentMat, [0, -0.325 * s, 0.015 * s], [0, 0, 0], [0.95, 0.7, 1.3]);
    body.add(leg);
    legs.push(leg);
  }

  // Sculpted lupine/vulpine skull, tapered snout, dark nose, pointed ears & amber predator eyes
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.51 * s, 0.29 * s);
  addPart(headPivot, trackGeo(new THREE.SphereGeometry(0.115 * s, 10, 8), d), furMat, [0, 0.04 * s, 0.09 * s], [0, 0, 0], [0.95, 0.88, 1.15]);
  addPart(headPivot, trackGeo(new THREE.CylinderGeometry(0.032 * s, 0.062 * s, 0.16 * s, 8), d), accentMat, [0, 0.0 * s, 0.22 * s], [Math.PI / 2 + 0.08, 0, 0]);
  addPart(headPivot, trackGeo(new THREE.SphereGeometry(0.025 * s, 6, 6), d), mats.castIron, [0, -0.005 * s, 0.3 * s]);
  addPart(headPivot, trackGeo(new THREE.ConeGeometry(0.042 * s, 0.125 * s, 6), d), furMat, [-0.065 * s, 0.165 * s, 0.06 * s], [0.1, 0, 0.14]);
  addPart(headPivot, trackGeo(new THREE.ConeGeometry(0.042 * s, 0.125 * s, 6), d), furMat, [0.065 * s, 0.165 * s, 0.06 * s], [0.1, 0, -0.14]);
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.018 * s, 6, 6), d);
  addPart(headPivot, eyeGeo, mats.windowGlow, [-0.062 * s, 0.065 * s, 0.17 * s]);
  addPart(headPivot, eyeGeo, mats.windowGlow, [0.062 * s, 0.065 * s, 0.17 * s]);

  body.add(headPivot);
  for (const leg of legs) mergeStaticGroupByMaterial(leg, d);
  mergeStaticGroupByMaterial(tailPivot, d);
  mergeStaticGroupByMaterial(headPivot, d);
  mergeStaticGroupByMaterial(body, d, { skipObjects: new Set([...legs, tailPivot, headPivot]) });

  return { root, body, headPivot, legs, tailPivot };
}

function buildFishMesh(
  mat: THREE.Material,
  d: THREE.BufferGeometry[],
): { root: THREE.Group; tailPivot: THREE.Group } {
  const root = new THREE.Group();

  const bodyGeo = trackGeo(new THREE.SphereGeometry(0.11, 10, 8), d);
  addPart(root, bodyGeo, mat, [0, 0, 0], [0, 0, 0], [0.75, 0.85, 2.05]);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.2);
  const tailGeo = trackGeo(new THREE.ConeGeometry(0.1, 0.18, 4), d);
  addPart(tailPivot, tailGeo, mat, [0, 0, -0.07], [Math.PI / 2, 0, 0], [0.22, 1.0, 1.15]);
  root.add(tailPivot);

  return { root, tailPivot };
}

// ---------- STREAM & BRIDGE ----------

function buildStreamAndBridge(
  scene: THREE.Scene,
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  useShadows: boolean,
  eraContainers: Record<TownEra, THREE.Object3D[]>,
): THREE.CatmullRomCurve3 {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-42, 0.02, 19.5),
    new THREE.Vector3(-22, 0.02, 18.6),
    new THREE.Vector3(-2.5, 0.02, 17.8),
    new THREE.Vector3(11.5, 0.02, 15.8),
    new THREE.Vector3(24.0, 0.02, 11.4),
    new THREE.Vector3(42, 0.02, 5.2),
  ]);

  // 1. Coastal sandy shoreline & stone seawall promenade along mainland edge
  const makeCoastRibbon = (offsetStart: number, offsetEnd: number, yOffset: number, segments = 80) => {
    const pts = curve.getSpacedPoints(segments);
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const next = pts[Math.min(i + 1, pts.length - 1)];
      const prev = pts[Math.max(i - 1, 0)];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len; // points toward sea (+z) when moving +x
      const nz = tx / len;

      positions.push(p.x + nx * offsetStart, yOffset, p.z + nz * offsetStart);
      positions.push(p.x + nx * offsetEnd, yOffset, p.z + nz * offsetEnd);
      uvs.push(i / segments, 0, i / segments, 1);

      if (i < pts.length - 1) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }

    const geo = trackGeo(new THREE.BufferGeometry(), d);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const bankMesh = new THREE.Mesh(makeCoastRibbon(-2.95, -0.35, 0.012), mats.streamBank);
  bankMesh.receiveShadow = useShadows;
  scene.add(bankMesh);

  const stoneEmbankMesh = new THREE.Mesh(makeCoastRibbon(-2.85, -2.05, 0.025), mats.cobbleStone);
  stoneEmbankMesh.receiveShadow = useShadows;
  scene.add(stoneEmbankMesh);

  // Sandy beach rim surrounding the Southern Harbor Island
  const islandSandGeo = trackGeo(new THREE.RingGeometry(0.91, 1.04, 64), d);
  islandSandGeo.rotateX(-Math.PI / 2);
  const islandSand = new THREE.Mesh(islandSandGeo, mats.streamBank);
  islandSand.position.set(0.8, 0.014, 27.8);
  islandSand.scale.set(21.8, 1, 7.2);
  islandSand.receiveShadow = useShadows;
  scene.add(islandSand);

  // 2. Sea surface is mounted by `createPlanarFlowWater` (Planar Reflection + RG Flow Map + Gerstner waves)
  // in VillageScene.tsx so it integrates seamlessly with oblique clipping & GTAO pass skipping.

  // 3. Grand Stone & Timber Sea-Channel Bridge (-2.5, 17.8) spanning 6.8m across the harbor channel
  const bridge = new THREE.Group();
  bridge.position.set(-2.5, 0.0, 17.8);
  bridge.rotation.y = 0.04;

  const abutmentGeo = trackGeo(new THREE.BoxGeometry(2.55, 0.42, 0.92), d);
  addPart(bridge, abutmentGeo, mats.darkStone, [0, 0.21, -3.25]);
  addPart(bridge, abutmentGeo, mats.darkStone, [0, 0.21, 3.25]);
  const pierGeo = trackGeo(new THREE.BoxGeometry(2.35, 0.85, 0.56), d);
  addPart(bridge, pierGeo, mats.cobbleStone, [0, 0.34, -1.75]);
  addPart(bridge, pierGeo, mats.cobbleStone, [0, 0.34, 0]);
  addPart(bridge, pierGeo, mats.cobbleStone, [0, 0.34, 1.75]);

  const plankGeo = trackGeo(new THREE.BoxGeometry(1.96, 0.11, 0.33), d);
  for (let i = -11; i <= 11; i++) {
    const t = i / 11;
    const archY = 0.24 + (1 - t * t) * 0.72;
    addPart(bridge, plankGeo, mats.timberWarm, [0, archY, i * 0.29], [-t * 0.22, 0, 0]);
  }

  const postGeo = trackGeo(new THREE.BoxGeometry(0.18, 1.0, 0.18), d);
  const railGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.11, 6.7), d);
  const lanternHeadGeo = trackGeo(new THREE.OctahedronGeometry(0.12, 0), d);
  for (const sx of [-0.96, 0.96]) {
    for (const [pz, py] of [
      [-3.15, 0.54],
      [-1.65, 0.96],
      [0, 1.2],
      [1.65, 0.96],
      [3.15, 0.54],
    ] as [number, number][]) {
      addPart(bridge, postGeo, mats.darkStone, [sx, py, pz]);
    }
    addPart(bridge, railGeo, mats.timberDark, [sx, 1.32, 0]);
    addPart(bridge, lanternHeadGeo, mats.windowGlow, [sx, 1.12, -3.15]);
    addPart(bridge, lanternHeadGeo, mats.windowGlow, [sx, 1.54, 0]);
    addPart(bridge, lanternHeadGeo, mats.windowGlow, [sx, 1.12, 3.15]);
  }

  mergeStaticGroupByMaterial(bridge, d);
  setShadow(bridge, useShadows, useShadows);
  scene.add(bridge);
  eraContainers.day.push(bridge);

  return curve;
}

// ---------- PATHS & REALISTIC BOTANICAL GEOMETRIES ----------

function distToSegmentSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const c1 = vx * wx + vz * wz;
  if (c1 <= 0) return wx * wx + wz * wz;
  const c2 = vx * vx + vz * vz;
  if (c2 <= c1) {
    const dx = px - bx;
    const dz = pz - bz;
    return dx * dx + dz * dz;
  }
  const b = c1 / c2;
  const projX = ax + b * vx;
  const projZ = az + b * vz;
  const dx = px - projX;
  const dz = pz - projZ;
  return dx * dx + dz * dz;
}

function buildPaths(
  scene: THREE.Scene,
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  useShadows: boolean,
  eraContainers: Record<TownEra, THREE.Object3D[]>,
): [number, number, number, number][] {
  // 1. DAY RUSTIC VILLAGE DIRT & COBBLESTONE STREETS
  const dayStreets = ERA_ROAD_EDGES.day;

  const dayRoadGroup = new THREE.Group();
  for (const [ax, az, bx, bz] of dayStreets) {
    const len = Math.hypot(bx - ax, bz - az);
    const angle = Math.atan2(bx - ax, bz - az);
    const stripGeo = trackGeo(new THREE.PlaneGeometry(0.98, len), d);
    const strip = new THREE.Mesh(stripGeo, mats.dirtPath);
    strip.position.set((ax + bx) * 0.5, 0.012, (az + bz) * 0.5);
    strip.rotation.order = 'YXZ';
    strip.rotation.y = angle;
    strip.rotation.x = -Math.PI / 2;
    strip.receiveShadow = useShadows;
    dayRoadGroup.add(strip);
  }
  const hubDirt = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(2.35, 24), d), mats.dirtPath);
  hubDirt.position.set(0, 0.013, 0);
  hubDirt.rotation.x = -Math.PI / 2;
  hubDirt.receiveShadow = useShadows;
  dayRoadGroup.add(hubDirt);

  const lampPostGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.06, 1.35, 6), d);
  const lampHeadGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0), d);
  const dayLanternCoords: [number, number][] = [
    [-2.0, -1.8],
    [2.0, 1.8],
    [-6.6, -3.2],
    [1.1, -9.8],
    [-14.2, -10.5],
    [10.2, -9.8],
    [10.4, 3.2],
    [-3.6, 13.4],
    [-1.4, 22.8],
  ];
  for (const [lx, lz] of dayLanternCoords) {
    const dayLamp = new THREE.Group();
    dayLamp.position.set(lx, 0, lz);
    addPart(dayLamp, lampPostGeo, mats.timberDark, [0, 0.675, 0]);
    addPart(dayLamp, lampHeadGeo, mats.windowGlow, [0, 1.42, 0]);
    setShadow(dayLamp, useShadows, false);
    dayRoadGroup.add(dayLamp);
  }

  const stonePositions: { x: number; z: number; scale: number; rot: number }[] = [];
  let seed = 10937;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (const [ax, az, bx, bz] of dayStreets) {
    const len = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(5, Math.floor(len * 2.2));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = ax + (bx - ax) * t + (rand() - 0.5) * 0.45;
      const pz = az + (bz - az) * t + (rand() - 0.5) * 0.45;
      if (Math.hypot(px, pz) < 1.35) continue;
      stonePositions.push({
        x: px,
        z: pz,
        scale: 0.68 + rand() * 0.52,
        rot: rand() * Math.PI,
      });
    }
  }
  const cobbleGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.21, 0.045, 7), d);
  const cobbleInst = new THREE.InstancedMesh(cobbleGeo, mats.cobbleStone, stonePositions.length);
  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  stonePositions.forEach((s, i) => {
    dummy.position.set(s.x, 0.02, s.z);
    dummy.rotation.set(0, s.rot, 0);
    dummy.scale.set(s.scale, 1, s.scale * 0.82);
    dummy.updateMatrix();
    cobbleInst.setMatrixAt(i, dummy.matrix);
    const v = 0.85 + (i % 5) * 0.04;
    cColor.setRGB(v, v * 0.98, v * 0.93);
    cobbleInst.setColorAt(i, cColor);
  });
  cobbleInst.instanceMatrix.needsUpdate = true;
  if (cobbleInst.instanceColor) cobbleInst.instanceColor.needsUpdate = true;
  cobbleInst.receiveShadow = useShadows;
  cobbleInst.computeBoundingSphere();
  dayRoadGroup.add(cobbleInst);

  mergeStaticGroupByMaterial(dayRoadGroup, d, {
    skipObjects: new Set([cobbleInst]),
  });

  scene.add(dayRoadGroup);
  eraContainers.day.push(dayRoadGroup);

  return dayStreets;
}

function addVertexAoColors(
  geo: THREE.BufferGeometry,
  bottomColor: THREE.Color,
  topColor: THREE.Color,
  minY: number,
  maxY: number,
  radialWeight = 0.18,
) {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const span = Math.max(0.001, maxY - minY);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const hT = THREE.MathUtils.clamp((y - minY) / span, 0, 1);
    const rFactor = THREE.MathUtils.clamp(Math.hypot(x, z) * radialWeight, 0, 0.22);
    const blend = THREE.MathUtils.clamp(hT * 0.85 + rFactor, 0, 1);
    c.copy(bottomColor).lerp(topColor, blend);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// Organic 5-tier drooping pine bough canopy (merged into 1 geometry)
function buildRealisticPineCanopyGeo(): THREE.BufferGeometry {
  const tiers = [
    { y: 1.38, r: 1.18, h: 1.48, phase: 0.2, lobes: 7 },
    { y: 2.04, r: 0.98, h: 1.32, phase: 1.1, lobes: 7 },
    { y: 2.66, r: 0.78, h: 1.14, phase: 2.0, lobes: 6 },
    { y: 3.22, r: 0.56, h: 0.95, phase: 2.9, lobes: 6 },
    { y: 3.72, r: 0.34, h: 0.74, phase: 3.8, lobes: 5 },
  ];

  const parts: THREE.BufferGeometry[] = [];
  const darkInner = new THREE.Color(0x5b6b52);
  const brightOuter = new THREE.Color(0xffffff);

  for (const t of tiers) {
    const raw = new THREE.ConeGeometry(t.r, t.h, 16, 3, false).toNonIndexed();
    const pos = raw.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);

      const radial = Math.hypot(vx, vz);
      if (radial > 0.02) {
        const ang = Math.atan2(vz, vx);
        const scallop =
          1 +
          0.22 * Math.sin(ang * t.lobes + t.phase) +
          0.11 * Math.cos(ang * (t.lobes * 2 - 1) - t.phase);
        vx *= scallop;
        vz *= scallop;
        // Branch bough droop toward outer tips
        const radialNorm = THREE.MathUtils.clamp(radial / t.r, 0, 1);
        vy -= radialNorm * radialNorm * 0.22;
      }
      pos.setXYZ(i, vx, vy, vz);
    }

    raw.computeVertexNormals();
    addVertexAoColors(raw, darkInner, brightOuter, -t.h * 0.55, t.h * 0.5, 0.28);
    raw.translate(0, t.y, 0);
    parts.push(raw);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

// Flared root pine trunk
function buildRealisticPineTrunkGeo(): THREE.BufferGeometry {
  const lower = new THREE.CylinderGeometry(0.14, 0.27, 1.05, 8).toNonIndexed();
  lower.translate(0, 0.52, 0);
  const upper = new THREE.CylinderGeometry(0.035, 0.14, 2.35, 7).toNonIndexed();
  upper.translate(0, 2.15, 0);

  const merged = mergeGeometries([lower, upper], false);
  lower.dispose();
  upper.dispose();
  return merged;
}

// Gnarled forked oak/broadleaf trunk with angled main limbs
function buildRealisticOakTrunkGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const main = new THREE.CylinderGeometry(0.14, 0.28, 1.45, 8).toNonIndexed();
  main.translate(0, 0.72, 0);
  parts.push(main);

  const limb1 = new THREE.CylinderGeometry(0.065, 0.115, 0.95, 6).toNonIndexed();
  limb1.rotateZ(-0.56);
  limb1.rotateY(0.4);
  limb1.translate(0.24, 1.48, 0.1);
  parts.push(limb1);

  const limb2 = new THREE.CylinderGeometry(0.06, 0.11, 0.9, 6).toNonIndexed();
  limb2.rotateZ(0.52);
  limb2.rotateY(-0.65);
  limb2.translate(-0.22, 1.44, -0.12);
  parts.push(limb2);

  const limb3 = new THREE.CylinderGeometry(0.055, 0.095, 0.78, 6).toNonIndexed();
  limb3.rotateX(0.48);
  limb3.translate(0.02, 1.5, 0.2);
  parts.push(limb3);

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

// Organic 7-lobe irregular broadleaf crown with vertex AO shading
function buildRealisticOakCanopyGeo(): THREE.BufferGeometry {
  const lobes = [
    { x: 0.0, y: 2.38, z: 0.0, r: 0.86, sx: 1.1, sy: 0.86, sz: 1.05, seed: 1.1 },
    { x: 0.62, y: 1.98, z: 0.22, r: 0.64, sx: 1.05, sy: 0.88, sz: 1.0, seed: 2.3 },
    { x: -0.58, y: 1.94, z: -0.24, r: 0.62, sx: 1.0, sy: 0.9, sz: 1.06, seed: 3.7 },
    { x: 0.12, y: 1.96, z: 0.56, r: 0.58, sx: 1.04, sy: 0.86, sz: 0.98, seed: 4.5 },
    { x: -0.18, y: 2.02, z: -0.54, r: 0.56, sx: 1.0, sy: 0.88, sz: 1.02, seed: 5.2 },
    { x: 0.34, y: 2.66, z: -0.14, r: 0.5, sx: 1.05, sy: 0.82, sz: 1.0, seed: 6.1 },
    { x: -0.28, y: 2.62, z: 0.18, r: 0.48, sx: 1.02, sy: 0.84, sz: 1.0, seed: 7.4 },
  ];

  const parts: THREE.BufferGeometry[] = [];
  const darkUnder = new THREE.Color(0x52644a);
  const brightCrown = new THREE.Color(0xffffff);

  for (const l of lobes) {
    const raw = new THREE.IcosahedronGeometry(l.r, 1); // already non-indexed
    const pos = raw.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n =
        1 +
        0.15 * Math.sin(vx * 5.2 + l.seed) * Math.cos(vz * 4.7 - l.seed) +
        0.08 * Math.sin(vy * 6.1 + l.seed * 1.4);
      pos.setXYZ(i, vx * l.sx * n, vy * l.sy * n, vz * l.sz * n);
    }
    raw.computeVertexNormals();
    raw.translate(l.x, l.y, l.z);
    addVertexAoColors(raw, darkUnder, brightCrown, 1.4, 3.05, 0.14);
    parts.push(raw);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

// 5-blade curved tapered grass tuft with root-to-tip vertex color gradient
function buildGrassTuftGeo(): THREE.BufferGeometry {
  const blades = [
    { angle: 0.1, offsetR: 0.04, h: 0.36, w: 0.045, lean: 0.11 },
    { angle: 1.35, offsetR: 0.06, h: 0.42, w: 0.048, lean: 0.14 },
    { angle: 2.55, offsetR: 0.05, h: 0.32, w: 0.042, lean: 0.1 },
    { angle: 3.85, offsetR: 0.06, h: 0.39, w: 0.046, lean: 0.13 },
    { angle: 5.1, offsetR: 0.04, h: 0.3, w: 0.04, lean: 0.09 },
  ];

  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const rootCol = new THREE.Color(0x3a611c);
  const midCol = new THREE.Color(0x6fa12f);
  const tipCol = new THREE.Color(0xaed84e);

  let vOffset = 0;

  for (const b of blades) {
    const cx = Math.cos(b.angle) * b.offsetR;
    const cz = Math.sin(b.angle) * b.offsetR;
    const dirX = Math.cos(b.angle);
    const dirZ = Math.sin(b.angle);
    // Tangent perpendicular to outward direction
    const perpX = -dirZ;
    const perpZ = dirX;

    // 5 vertices per blade: 2 base, 2 mid, 1 tip
    const w0 = b.w * 0.5;
    const w1 = b.w * 0.28;
    const h1 = b.h * 0.52;
    const lean1 = b.lean * 0.36;

    // 0: base left
    positions.push(cx - perpX * w0, 0, cz - perpZ * w0);
    // 1: base right
    positions.push(cx + perpX * w0, 0, cz + perpZ * w0);
    // 2: mid left
    positions.push(cx + dirX * lean1 - perpX * w1, h1, cz + dirZ * lean1 - perpZ * w1);
    // 3: mid right
    positions.push(cx + dirX * lean1 + perpX * w1, h1, cz + dirZ * lean1 + perpZ * w1);
    // 4: tip
    positions.push(cx + dirX * b.lean, b.h, cz + dirZ * b.lean);

    // Slightly upward normals for lush sunlit turf shading
    for (let k = 0; k < 5; k++) {
      normals.push(dirX * 0.25, 0.94, dirZ * 0.25);
    }

    colors.push(rootCol.r, rootCol.g, rootCol.b);
    colors.push(rootCol.r, rootCol.g, rootCol.b);
    colors.push(midCol.r, midCol.g, midCol.b);
    colors.push(midCol.r, midCol.g, midCol.b);
    colors.push(tipCol.r, tipCol.g, tipCol.b);

    indices.push(
      vOffset + 0,
      vOffset + 1,
      vOffset + 2,
      vOffset + 1,
      vOffset + 3,
      vOffset + 2,
      vOffset + 2,
      vOffset + 3,
      vOffset + 4,
    );

    vOffset += 5;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

// Multi-lobe leafy wild shrub geometry
function buildRealisticShrubGeo(): THREE.BufferGeometry {
  const puffs = [
    { x: 0, y: 0.24, z: 0, r: 0.32, s: 1.0 },
    { x: 0.24, y: 0.18, z: 0.14, r: 0.24, s: 1.1 },
    { x: -0.22, y: 0.19, z: 0.1, r: 0.23, s: 1.0 },
    { x: 0.04, y: 0.17, z: -0.24, r: 0.24, s: 1.05 },
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const p of puffs) {
    const g = new THREE.IcosahedronGeometry(p.r, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = 1 + 0.16 * Math.sin(vx * 7 + p.x * 5) * Math.cos(vz * 7);
      pos.setXYZ(i, vx * n, vy * 0.78 * n, vz * n);
    }
    g.computeVertexNormals();
    g.translate(p.x, p.y, p.z);
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function isClearOfVillage(
  x: number,
  z: number,
  pathSegments: [number, number, number, number][],
  hutPad = 3.6,
  pathPadSq = 1.85,
  extraExclusions: ExclusionZone[] = [],
): boolean {
  if (Math.hypot(x, z) < 4.2) return false;
  if (!isDryLand(x, z)) return false;
  // Keep horse stable & campfire courtyard and grand sea trading port quay open
  if (Math.hypot(x - -13.0, z - 0.8) < 4.2) return false;
  if (Math.hypot(x - 15.8, z - 12.2) < 6.4) return false;

  for (const stop of VILLAGE_STOPS) {
    const pad = stop.architecture === 'castle' ? Math.max(hutPad, 4.6) : hutPad;
    const dHut = Math.hypot(x - stop.position[0], z - stop.position[1]);
    if (dHut < pad) return false;
    const dDoor = Math.hypot(x - stop.doorPosition[0], z - stop.doorPosition[1]);
    if (dDoor < 2.1) return false;
  }

  for (let i = 0; i < extraExclusions.length; i++) {
    const ez = extraExclusions[i];
    if (Math.hypot(x - ez.x, z - ez.z) < Math.max(ez.radius, hutPad * 0.9)) return false;
  }

  for (const [ax, az, bx, bz] of pathSegments) {
    if (distToSegmentSq(x, z, ax, az, bx, bz) < pathPadSq) return false;
  }

  return true;
}

function buildForestAndProps(
  scene: THREE.Scene,
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  pathSegments: [number, number, number, number][],
  useShadows: boolean,
  eraContainers: Record<TownEra, THREE.Object3D[]>,
  extraExclusions: ExclusionZone[] = [],
) {
  let seed = 77319;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  interface ScatterTransform {
    x: number;
    y: number;
    z: number;
    scale: number;
    rot: number;
    shade: number;
  }

  const interiorPines: ScatterTransform[] = [];
  const outerPines: ScatterTransform[] = [];
  const interiorOaks: ScatterTransform[] = [];
  const outerOaks: ScatterTransform[] = [];
  const bushes: ScatterTransform[] = [];
  const rocks: ScatterTransform[] = [];
  const grassTufts: ScatterTransform[] = [];

  // 1. Decorative town park oaks inside + lush perimeter pine/oak forest framing the coastal town
  for (let i = 0; i < 820; i++) {
    const angle = rand() * Math.PI * 2;
    const r = 10.5 + Math.pow(rand(), 0.72) * 38.0;
    const x = Math.cos(angle) * r * 1.15;
    const z = Math.sin(angle) * r * 0.96;

    if (!isClearOfVillage(x, z, pathSegments, 3.6, 2.1, extraExclusions)) continue;

    let tooClose = false;
    for (const arr of [interiorPines, outerPines, interiorOaks, outerOaks]) {
      for (let j = 0; j < arr.length; j++) {
        if (Math.hypot(x - arr[j].x, z - arr[j].z) < 2.65) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) break;
    }
    if (tooClose) continue;

    const isOuter = Math.hypot(x, z) > 29.0;
    const item: ScatterTransform = {
      x,
      y: getTerrainHeight(x, z),
      z,
      scale: isOuter ? 0.92 + rand() * 0.72 : 0.75 + rand() * 0.36,
      rot: rand() * Math.PI * 2,
      shade: rand(),
    };

    if (isOuter) {
      if (rand() < 0.62) outerPines.push(item);
      else outerOaks.push(item);
    } else if (rand() < 0.22 && Math.hypot(x, z) > 19.0) {
      interiorPines.push(item);
    } else {
      interiorOaks.push(item);
    }
  }

  // 2. Leafy bushes & boulders across coastal lawns
  for (let i = 0; i < 380; i++) {
    const x = (rand() - 0.5) * 64;
    const z = (rand() - 0.5) * 60;
    if (!isClearOfVillage(x, z, pathSegments, 2.75, 1.15, extraExclusions)) continue;
    const target = rand() < 0.74 ? bushes : rocks;
    target.push({
      x,
      y: getTerrainHeight(x, z),
      z,
      scale: 0.68 + rand() * 0.7,
      rot: rand() * Math.PI * 2,
      shade: rand(),
    });
  }

  // 3. Balanced 3D grass tufts across mainland & southern island lawns
  for (let i = 0; i < 3200; i++) {
    const angle = rand() * Math.PI * 2;
    const r = 2.2 + Math.pow(rand(), 0.8) * 42.0;
    const x = Math.cos(angle) * r * 1.12;
    const z = Math.sin(angle) * r * 0.96;
    if (!isClearOfVillage(x, z, pathSegments, 2.2, 0.72, extraExclusions)) continue;
    if (grassTufts.length >= 950) break;
    grassTufts.push({
      x,
      y: getTerrainHeight(x, z),
      z,
      scale: 1.0 + rand() * 0.9,
      rot: rand() * Math.PI * 2,
      shade: rand(),
    });
  }

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const pineTrunkGeo = trackGeo(buildRealisticPineTrunkGeo(), d);
  const pineCanopyGeo = trackGeo(buildRealisticPineCanopyGeo(), d);
  const buildPineGroup = (list: ScatterTransform[], eras: TownEra[], castTreeShadows: boolean) => {
    if (list.length === 0) return;
    const trunks = new THREE.InstancedMesh(pineTrunkGeo, mats.trunk, list.length);
    const canopies = new THREE.InstancedMesh(pineCanopyGeo, mats.pineFoliage, list.length);
    list.forEach((p, i) => {
      dummy.position.set(p.x, p.y - 0.04, p.z);
      dummy.rotation.set((p.shade - 0.5) * 0.04, p.rot, (0.5 - p.shade) * 0.04);
      dummy.scale.set(p.scale, p.scale * (0.94 + p.shade * 0.14), p.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      canopies.setMatrixAt(i, dummy.matrix);
      color.setHSL(0.265 + p.shade * 0.06, 0.44 + p.shade * 0.18, 0.25 + p.shade * 0.11);
      canopies.setColorAt(i, color);
    });
    for (const m of [trunks, canopies]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.castShadow = useShadows && castTreeShadows;
      m.receiveShadow = useShadows && castTreeShadows;
      m.computeBoundingSphere();
      scene.add(m);
      for (const e of eras) eraContainers[e].push(m);
    }
  };
  buildPineGroup(interiorPines, ['day'], true);
  buildPineGroup(outerPines, ['day'], false);

  const oakTrunkGeo = trackGeo(buildRealisticOakTrunkGeo(), d);
  const oakCrownGeo = trackGeo(buildRealisticOakCanopyGeo(), d);
  const buildOakGroup = (list: ScatterTransform[], eras: TownEra[], castTreeShadows: boolean) => {
    if (list.length === 0) return;
    const oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, mats.trunk, list.length);
    const oakCrowns = new THREE.InstancedMesh(oakCrownGeo, mats.broadleafFoliage, list.length);
    list.forEach((b, i) => {
      dummy.position.set(b.x, b.y - 0.04, b.z);
      dummy.rotation.set((b.shade - 0.5) * 0.05, b.rot, (0.5 - b.shade) * 0.05);
      dummy.scale.set(
        b.scale * (0.96 + b.shade * 0.12),
        b.scale,
        b.scale * (0.96 + (1 - b.shade) * 0.12),
      );
      dummy.updateMatrix();
      oakTrunks.setMatrixAt(i, dummy.matrix);
      oakCrowns.setMatrixAt(i, dummy.matrix);
      if (b.shade > 0.88) {
        color.setHSL(0.14 + b.shade * 0.04, 0.62, 0.42);
      } else {
        color.setHSL(0.22 + b.shade * 0.06, 0.54 + b.shade * 0.12, 0.31 + b.shade * 0.13);
      }
      oakCrowns.setColorAt(i, color);
    });
    for (const m of [oakTrunks, oakCrowns]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.castShadow = useShadows && castTreeShadows;
      m.receiveShadow = useShadows && castTreeShadows;
      m.computeBoundingSphere();
      scene.add(m);
      for (const e of eras) eraContainers[e].push(m);
    }
  };
  // Recursive 3D Fractal Trees with alpha-masked botanical leaf cards for hero interior groves
  if (interiorOaks.length > 0) {
    const fractalA = buildFractalTreeTemplate(4093, 3);
    const fractalB = buildFractalTreeTemplate(8171, 3);
    trackGeo(fractalA.woodGeo, d);
    trackGeo(fractalA.leafGeo, d);
    trackGeo(fractalB.woodGeo, d);
    trackGeo(fractalB.leafGeo, d);

    const groupA = interiorOaks.filter((_, idx) => idx % 2 === 0);
    const groupB = interiorOaks.filter((_, idx) => idx % 2 === 1);
    const mountFractalBatch = (list: ScatterTransform[], tpl: { woodGeo: THREE.BufferGeometry; leafGeo: THREE.BufferGeometry }) => {
      if (list.length === 0) return;
      const woodInst = new THREE.InstancedMesh(tpl.woodGeo, mats.trunk, list.length);
      const leafInst = new THREE.InstancedMesh(tpl.leafGeo, mats.leafCardFoliage, list.length);
      list.forEach((b, i) => {
        dummy.position.set(b.x, b.y - 0.06, b.z);
        dummy.rotation.set((b.shade - 0.5) * 0.04, b.rot, (0.5 - b.shade) * 0.04);
        const s = b.scale * (0.94 + b.shade * 0.18);
        dummy.scale.set(s, s * (0.96 + b.shade * 0.12), s);
        dummy.updateMatrix();
        woodInst.setMatrixAt(i, dummy.matrix);
        leafInst.setMatrixAt(i, dummy.matrix);
        if (b.shade > 0.86) {
          color.setHSL(0.11 + b.shade * 0.04, 0.72, 0.52);
        } else {
          color.setHSL(0.24 + b.shade * 0.07, 0.58 + b.shade * 0.12, 0.42 + b.shade * 0.14);
        }
        leafInst.setColorAt(i, color);
      });
      woodInst.castShadow = useShadows;
      woodInst.receiveShadow = useShadows;
      leafInst.castShadow = useShadows;
      leafInst.receiveShadow = false;
      for (const m of [woodInst, leafInst]) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        m.computeBoundingSphere();
        scene.add(m);
        eraContainers.day.push(m);
      }
    };
    mountFractalBatch(groupA, fractalA);
    mountFractalBatch(groupB, fractalB);
  }
  buildOakGroup(outerOaks, ['day'], false);

  // Build 3D Swaying Grass Tufts across the Day meadow
  if (grassTufts.length > 0) {
    const grassGeo = trackGeo(buildGrassTuftGeo(), d);
    const grassInst = new THREE.InstancedMesh(grassGeo, mats.grassBlades, grassTufts.length);

    grassTufts.forEach((g, i) => {
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(0, g.rot, 0);
      dummy.scale.set(g.scale, g.scale * (0.82 + g.shade * 0.45), g.scale);
      dummy.updateMatrix();
      grassInst.setMatrixAt(i, dummy.matrix);

      color.setHSL(0.23 + g.shade * 0.04, 0.2 + g.shade * 0.12, 0.88 + g.shade * 0.18);
      grassInst.setColorAt(i, color);
    });

    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    grassInst.castShadow = false;
    grassInst.receiveShadow = false;
    grassInst.computeBoundingSphere();
    scene.add(grassInst);
    eraContainers.day.push(grassInst);
  }

  // Build Organic Leafy Shrubs & Wildflowers (Day meadow)
  if (bushes.length > 0) {
    const shrubGeo = trackGeo(buildRealisticShrubGeo(), d);
    const flowerGeo = trackGeo(new THREE.SphereGeometry(0.065, 6, 6), d);
    const bushInst = new THREE.InstancedMesh(shrubGeo, mats.bushFoliage, bushes.length);
    const flowerInst = new THREE.InstancedMesh(flowerGeo, mats.flowerPetal, bushes.length * 3);

    const flowerPalette = [0xfde047, 0xffffff, 0xf472b6, 0xfb923c, 0xc084fc];

    bushes.forEach((b, i) => {
      dummy.position.set(b.x, b.y - 0.02, b.z);
      dummy.rotation.set(0, b.rot, 0);
      dummy.scale.set(b.scale * 1.15, b.scale * 0.9, b.scale * 1.15);
      dummy.updateMatrix();
      bushInst.setMatrixAt(i, dummy.matrix);

      color.setHSL(0.24 + b.shade * 0.05, 0.56, 0.3 + b.shade * 0.12);
      bushInst.setColorAt(i, color);

      const fCol = flowerPalette[i % flowerPalette.length];
      color.setHex(fCol);

      for (let f = 0; f < 3; f++) {
        const ang = b.rot + f * 2.05;
        const rad = (0.18 + (f % 2) * 0.1) * b.scale;
        dummy.position.set(
          b.x + Math.cos(ang) * rad,
          b.y + (0.28 + (f === 0 ? 0.08 : 0)) * b.scale,
          b.z + Math.sin(ang) * rad,
        );
        dummy.scale.setScalar(b.scale);
        dummy.updateMatrix();
        flowerInst.setMatrixAt(i * 3 + f, dummy.matrix);
        flowerInst.setColorAt(i * 3 + f, color);
      }
    });

    for (const m of [bushInst, flowerInst]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.castShadow = false;
      m.receiveShadow = useShadows;
      m.computeBoundingSphere();
      scene.add(m);
      eraContainers.day.push(m);
    }
  }

  // Displacement-mapped rocky outcrops & boulders (real vertex height displacement + normal/roughness PBR)
  if (rocks.length > 0) {
    const rockGeo = trackGeo(buildDisplacedCoastalRockGeo(), d);
    const rockInst = new THREE.InstancedMesh(rockGeo, mats.displacedRock, rocks.length);
    rocks.forEach((r, i) => {
      dummy.position.set(r.x, r.y + 0.04 * r.scale, r.z);
      dummy.rotation.set(r.shade * 0.25, r.rot, r.shade * 0.2);
      dummy.scale.set(r.scale * 0.82, r.scale * 0.62, r.scale * 0.78);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.castShadow = useShadows;
    rockInst.receiveShadow = useShadows;
    rockInst.computeBoundingSphere();
    scene.add(rockInst);
    eraContainers.day.push(rockInst);
  }

  // Alpha-masked coastal reeds & cattails lining mainland shoreline & Southern Harbor Island bank
  const reedPositions: { x: number; z: number; scale: number; rot: number }[] = [];
  for (let wx = -32; wx <= 32; wx += 2.3) {
    // Skip central bridge & harbor seawall quay zone
    if (Math.abs(wx + 2.5) < 3.0) continue;
    if (wx > 10.5 && wx < 22.5) continue;
    const sz = getStreamZ(wx) - 2.35 + (rand() - 0.5) * 0.65;
    reedPositions.push({
      x: wx + (rand() - 0.5) * 0.9,
      z: sz,
      scale: 0.72 + rand() * 0.56,
      rot: rand() * Math.PI * 2,
    });
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const rx = 0.8 + Math.cos(a) * 21.8 * 0.96;
    const rz = 27.8 + Math.sin(a) * 7.2 * 0.96;
    if (rz < 22.5 && Math.abs(rx + 2.5) < 3.5) continue; // keep island ferry/bridge landing open
    reedPositions.push({
      x: rx,
      z: rz,
      scale: 0.68 + rand() * 0.48,
      rot: rand() * Math.PI * 2,
    });
  }
  if (reedPositions.length > 0) {
    const reedGeo = trackGeo(buildReedClusterGeo(), d);
    const reedInst = new THREE.InstancedMesh(reedGeo, mats.coastalReed, reedPositions.length);
    reedPositions.forEach((rp, i) => {
      dummy.position.set(rp.x, -0.02, rp.z);
      dummy.rotation.set(0, rp.rot, 0);
      dummy.scale.setScalar(rp.scale);
      dummy.updateMatrix();
      reedInst.setMatrixAt(i, dummy.matrix);
    });
    reedInst.instanceMatrix.needsUpdate = true;
    reedInst.castShadow = false;
    reedInst.receiveShadow = useShadows;
    reedInst.computeBoundingSphere();
    scene.add(reedInst);
    eraContainers.day.push(reedInst);
  }
}

// ---------- MASTER BUILDER ----------

export function buildVillageWorld(
  scene: THREE.Scene,
  mats: VillageMaterials,
  useShadows: boolean,
): BuiltVillage {
  const disposables: THREE.BufferGeometry[] = [];

  // Contoured coastal terrain with procedural vertex height displacement outside the flat town square
  const groundGeo = trackGeo(new THREE.PlaneGeometry(210, 210, 72, 72), disposables);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const vx = gPos.getX(i);
    const vz = gPos.getZ(i);
    gPos.setY(i, getTerrainHeight(vx, vz));
  }
  groundGeo.computeVertexNormals();

  // Subtle GPU displacement-map relief on rolling hills beyond the flat coastal village & island
  mats.grass.customProgramCacheKey = () => 'terrain-displace-v1';
  mats.grass.onBeforeCompile = (shader) => {
    shader.uniforms.uDispMap = { value: mats.rockDisplacementMap };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uDispMap;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float distCenter = length(transformed.xz);
        float hillMask = smoothstep(31.5, 46.0, distCenter) * step(0.05, transformed.y);
        float dSample = texture2D(uDispMap, transformed.xz * 0.032).r - 0.5;
        transformed.y += dSample * 1.15 * hillMask;`,
      );
  };

  const ground = new THREE.Mesh(groundGeo, mats.grass);
  ground.receiveShadow = useShadows;
  scene.add(ground);

  const eraContainers: Record<TownEra, THREE.Object3D[]> = {
    day: [],
  };

  const basePaths = buildPaths(scene, mats, disposables, useShadows, eraContainers);
  const streamCurve = buildStreamAndBridge(scene, mats, disposables, useShadows, eraContainers);
  const ports = buildRiverPorts(scene, streamCurve, mats, disposables, useShadows, eraContainers);
  const districts = buildTownDistricts(scene, mats, disposables, useShadows, eraContainers);
  const pathSegments = [...basePaths, ...districts.extraRoadSegments];
  const { campfire, stableAnchor, campGroup, benchGroup } = buildStableAndCampfire(
    scene,
    mats,
    disposables,
    useShadows,
    eraContainers,
  );
  buildForestAndProps(
    scene,
    mats,
    disposables,
    pathSegments,
    useShadows,
    eraContainers,
    districts.exclusionZones,
  );

  const hutGroups = new Map<string, THREE.Group>();
  const interactiveMeshes: THREE.Object3D[] = [];
  const windmillBlades: THREE.Group[] = [];
  const waterwheels: THREE.Group[] = [];

  // Shared invisible proxy hitbox material for instant O(12) pointer raycasting
  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  mats.materials.push(hitboxMat);

  for (const stop of VILLAGE_STOPS) {
    const stopRoot = new THREE.Group();
    const initPlacement = getStopPlacement(stop, 'day');
    stopRoot.position.set(initPlacement.position[0], 0, initPlacement.position[1]);
    stopRoot.rotation.y = initPlacement.rotationY;

    const dayBuilt = buildHutByArchitecture(stop.architecture, mats, disposables);
    const animSkips = new Set<THREE.Object3D>();
    if (dayBuilt.windmillBlades) animSkips.add(dayBuilt.windmillBlades);
    if (dayBuilt.waterwheel) animSkips.add(dayBuilt.waterwheel);
    mergeStaticGroupByMaterial(dayBuilt.group, disposables, { skipObjects: animSkips });
    setShadow(dayBuilt.group, useShadows, useShadows);
    stopRoot.add(dayBuilt.group);
    eraContainers.day.push(dayBuilt.group);
    if (dayBuilt.windmillBlades) windmillBlades.push(dayBuilt.windmillBlades);
    if (dayBuilt.waterwheel) waterwheels.push(dayBuilt.waterwheel);

    // Lightweight invisible proxy cylinder for instant pointer picking without scanning sub-meshes
    const hitR = stop.architecture === 'castle' ? 2.45 : stop.architecture === 'gallery' || stop.architecture === 'observatory' ? 2.1 : 1.85;
    const hitH = stop.architecture === 'castle' ? 4.4 : 3.2;
    const proxy = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(hitR, hitR, hitH, 10), disposables),
      hitboxMat,
    );
    proxy.position.set(0, hitH * 0.5, 0);
    proxy.castShadow = false;
    proxy.receiveShadow = false;
    stopRoot.add(proxy);

    tagStop(stopRoot, stop.id);
    scene.add(stopRoot);
    hutGroups.set(stop.id, stopRoot);
    interactiveMeshes.push(proxy);
  }

  const ringGeo = trackGeo(new THREE.RingGeometry(1.52, 1.72, 32), disposables);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfff3b0,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  mats.materials.push(ringMat);
  const selectionRing = new THREE.Mesh(ringGeo, ringMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.set(0, 0.04, 0);
  selectionRing.visible = false;
  scene.add(selectionRing);

  // Soft ground contact shadow disc for horse
  const contactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x0f170b,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  mats.materials.push(contactShadowMat);
  const horseShadowGeo = trackGeo(new THREE.CircleGeometry(0.66, 20), disposables);

  // Horse & mounted rider
  const rider = buildHorseRider(mats, disposables);
  rider.root.position.set(ERA_CAMPS.day.stallPos[0], 0, ERA_CAMPS.day.stallPos[1]);
  rider.root.rotation.y = ERA_CAMPS.day.stallYaw;
  rider.riderMounted.visible = false;
  setShadow(rider.root, useShadows, false);
  const horseShadow = new THREE.Mesh(horseShadowGeo, contactShadowMat);
  horseShadow.rotation.x = -Math.PI / 2;
  horseShadow.position.set(0, 0.025, 0);
  rider.root.add(horseShadow);
  scene.add(rider.root);

  // Dismounted man initially seated on log beside campfire cooking
  const manOnFoot = buildManOnFoot(mats, disposables);
  manOnFoot.root.position.set(ERA_CAMPS.day.seatPos[0], 0, ERA_CAMPS.day.seatPos[1]);
  manOnFoot.root.rotation.y = Math.atan2(
    ERA_CAMPS.day.firePos[0] - ERA_CAMPS.day.seatPos[0],
    ERA_CAMPS.day.firePos[1] - ERA_CAMPS.day.seatPos[1],
  );
  setShadow(manOnFoot.root, useShadows, false);
  scene.add(manOnFoot.root);

  // Roaming town animals (grazing sheep & dairy cows in parks + woodland deer & predators on dry coastal meadows)
  const animals: RoamingAnimal[] = [];
  const sheepPastures: [number, number][] = [
    [-11.2, -7.8],
    [-9.2, -7.0],
    [2.4, -7.8],
    [10.2, -16.8],
    [1.6, 6.4],
    [-10.2, 4.4],
    [-4.8, -20.8],
    [8.2, -19.2],
    [-15.8, 12.2],
    [18.8, 6.2],
  ];
  sheepPastures.forEach(([sx, sz], idx) => {
    const sheep = buildSheepMesh(mats, disposables);
    sheep.root.position.set(sx, getTerrainHeight(sx, sz), sz);
    sheep.root.rotation.y = idx * 1.1;
    scene.add(sheep.root);
    eraContainers.day.push(sheep.root);
    animals.push({
      ...sheep,
      homeX: sx,
      homeZ: sz,
      roamRadius: 2.6,
      targetX: sx + Math.cos(idx) * 1.2,
      targetZ: sz + Math.sin(idx) * 1.2,
      speed: 0.58 + (idx % 3) * 0.12,
      pauseTimer: idx * 0.6,
      phase: idx * 1.7,
    });
  });

  // Spotted dairy cows grazing on open town commons & coastal meadows
  const cowPastures: [number, number][] = [
    [-1.8, -6.2],
    [8.4, 8.2],
    [-19.8, -9.2],
    [18.2, 0.4],
    [-9.8, -21.2],
  ];
  cowPastures.forEach(([cx, cz], idx) => {
    const cow = buildCowMesh(mats, disposables);
    cow.root.position.set(cx, getTerrainHeight(cx, cz), cz);
    cow.root.rotation.y = idx * 1.4;
    scene.add(cow.root);
    eraContainers.day.push(cow.root);
    animals.push({
      ...cow,
      homeX: cx,
      homeZ: cz,
      roamRadius: 2.4,
      targetX: cx + Math.cos(idx * 1.3) * 1.1,
      targetZ: cz + Math.sin(idx * 1.3) * 1.1,
      speed: 0.44 + (idx % 2) * 0.08,
      pauseTimer: 0.8 + idx * 0.5,
      phase: idx * 1.9,
    });
  });

  // Free-roaming meadow horses grazing & trotting across town commons & Harbor Island
  const horsePastures: [number, number, THREE.Material, boolean][] = [
    [-18.4, -0.6, mats.horseWhiteCoat, true],
    [9.8, -17.8, mats.horseCoat, false],
    [7.6, 26.4, mats.horseBayCoat, true],
  ];
  horsePastures.forEach(([hx, hz, coat, saddled], idx) => {
    const horse = buildArticulatedEquine(mats, disposables, coat, {
      saddled,
      blanketMat: idx === 0 ? mats.brass : mats.sailCanvas,
    });
    horse.root.position.set(hx, getTerrainHeight(hx, hz), hz);
    horse.root.rotation.y = idx * 1.5;
    scene.add(horse.root);
    eraContainers.day.push(horse.root);
    animals.push({
      kind: 'livestock',
      root: horse.root,
      body: horse.root,
      headPivot: horse.neckPivot,
      legs: horse.legs,
      tailPivot: horse.tailPivot,
      homeX: hx,
      homeZ: hz,
      roamRadius: 2.2,
      targetX: hx + Math.cos(idx * 1.2) * 1.1,
      targetZ: hz + Math.sin(idx * 1.2) * 1.1,
      speed: 0.72 + (idx % 2) * 0.14,
      pauseTimer: 0.6 + idx * 0.7,
      phase: idx * 1.8,
    });
  });

  const deerHomes: [number, number, boolean][] = [
    [-25.2, -18.4, true],
    [28.6, -13.8, false],
    [27.8, 1.2, true],
    [-25.6, 13.8, false],
    [-26.2, 5.2, true],
    [12.4, -23.6, false],
    [25.6, -22.2, true],
  ];
  deerHomes.forEach(([dx, dz, antlers], idx) => {
    const deer = buildDeerMesh(mats, disposables, antlers);
    deer.root.position.set(dx, getTerrainHeight(dx, dz), dz);
    deer.root.rotation.y = idx * 1.6;
    scene.add(deer.root);
    eraContainers.day.push(deer.root);
    animals.push({
      kind: 'prey',
      ...deer,
      homeX: dx,
      homeZ: dz,
      roamRadius: 3.2,
      targetX: dx + Math.sin(idx) * 1.3,
      targetZ: dz + Math.cos(idx) * 1.3,
      speed: 0.92 + (idx % 2) * 0.18,
      pauseTimer: 0.5 + idx * 0.45,
      phase: idx * 2.1,
    });
  });

  // Woodland predator animals (Timber Wolves & Red Foxes stalking outer forest fringes)
  const predatorHomes: [number, number, boolean][] = [
    [-24.2, -21.2, false], // Timber Wolf NW woods
    [26.2, -20.8, false],  // Timber Wolf NE woods
    [26.4, 4.2, true],     // Red Fox SE woodland
    [-26.6, 11.4, false],  // Timber Wolf SW woods
    [16.4, -23.2, true],   // Red Fox North woods
  ];
  predatorHomes.forEach(([px, pz, isFox], idx) => {
    const pred = buildWolfMesh(mats, disposables, isFox);
    pred.root.position.set(px, getTerrainHeight(px, pz), pz);
    pred.root.rotation.y = idx * 1.25;
    scene.add(pred.root);
    eraContainers.day.push(pred.root);
    animals.push({
      kind: 'predator',
      ...pred,
      homeX: px,
      homeZ: pz,
      roamRadius: 3.8,
      targetX: px + Math.cos(idx * 1.1) * 1.6,
      targetZ: pz + Math.sin(idx * 1.1) * 1.6,
      speed: isFox ? 1.12 : 1.05,
      pauseTimer: 0.4 + idx * 0.35,
      phase: idx * 1.7,
    });
  });

  // Ocean fish & sea-channel birds/ducks along the coastal bay
  const fish: StreamFish[] = [];
  const fishMats = [mats.fishOrange, mats.fishGold, mats.fishSilver];
  for (let i = 0; i < 16; i++) {
    const fMat = fishMats[i % fishMats.length];
    const builtFish = buildFishMesh(fMat, disposables);
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const t = 0.06 + (i / 16) * 0.88;
    const pt = streamCurve.getPointAt(t);
    builtFish.root.position.set(pt.x, 0.045, pt.z);
    scene.add(builtFish.root);
    fish.push({
      root: builtFish.root,
      tailPivot: builtFish.tailPivot,
      t,
      speed: 0.02 + (i % 4) * 0.005,
      direction: dir,
      lateralOffset: ((i % 3) - 1) * 0.72,
      phase: i * 1.4,
    });
  }

  for (let i = 0; i < 6; i++) {
    const builtDuck = buildDuckMesh(mats, disposables);
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const t = 0.14 + (i / 6) * 0.72;
    const pt = streamCurve.getPointAt(t);
    builtDuck.root.position.set(pt.x, 0.06, pt.z);
    scene.add(builtDuck.root);
    eraContainers.day.push(builtDuck.root);
    fish.push({
      root: builtDuck.root,
      tailPivot: builtDuck.tailPivot,
      t,
      speed: 0.011 + (i % 3) * 0.003,
      direction: dir,
      lateralOffset: ((i % 2) === 0 ? 1 : -1) * 0.45,
      phase: i * 2.1,
      isDuck: true,
    });
  }

  // Soaring coastal gulls, town birds & circling woodland hawks
  const birds: SoaringBird[] = [];
  const birdOrbits: [number, number, number, number, boolean][] = [
    [-6, -8, 7.2, 4.8, false],
    [8, -10, 6.5, 5.2, false],
    [13, 5, 7.0, 4.9, false],
    [-11, 8, 6.8, 4.5, false],
    [1, -17, 7.4, 5.6, true],
    [-18, -3, 6.2, 4.8, false],
    [3, 12, 6.6, 4.6, false],
    [19, -4, 7.2, 5.3, true],
    [-22, -17, 5.8, 6.2, true],
    [24, -16, 6.0, 6.4, true],
    [-12, 24, 6.8, 5.5, false],
    [16, 22, 6.4, 5.8, true],
    [22, 16, 8.2, 5.2, false],
  ];
  birdOrbits.forEach(([cx, cz, radius, alt, isHawk], idx) => {
    const b = buildBirdMesh(mats, disposables, isHawk);
    scene.add(b.root);
    eraContainers.day.push(b.root);
    birds.push({
      ...b,
      centerX: cx,
      centerZ: cz,
      radius,
      altitude: alt,
      speed: (idx % 2 === 0 ? 1 : -1) * (isHawk ? 0.34 : 0.44 + (idx % 3) * 0.08),
      angle: idx * 0.85,
      flapPhase: idx * 1.4,
    });
  });

  // Collect exact world chimney positions for animated smoke particle plumes
  const chimneyWorldPositions: [number, number, number][] = [];
  for (const stop of VILLAGE_STOPS) {
    const p = getStopPlacement(stop, 'day');
    let lx = 0;
    let ly = 0;
    let lz = 0;
    if (stop.architecture === 'cottage') { lx = -0.65; ly = 2.8; lz = -0.45; }
    else if (stop.architecture === 'workshop') { lx = 0.72; ly = 2.9; lz = -0.3; }
    else if (stop.architecture === 'lodge') { lx = -0.88; ly = 3.3; lz = -0.45; }
    else if (stop.architecture === 'watermill') { lx = -0.68; ly = 2.9; lz = -0.25; }
    else if (stop.architecture === 'shiremound') { lx = 0.35; ly = 1.95; lz = -0.2; }
    else continue;
    const s = Math.sin(p.rotationY);
    const c = Math.cos(p.rotationY);
    chimneyWorldPositions.push([
      p.position[0] + lx * c + lz * s,
      ly,
      p.position[1] - lx * s + lz * c,
    ]);
  }

  return {
    hutGroups,
    interactiveMeshes,
    eraContainers,
    rider,
    manOnFoot,
    stableAnchor,
    campGroup,
    benchGroup,
    campfire,
    animals,
    fish,
    birds,
    streamCurve,
    ports,
    townNpcs: districts.npcs,
    carriages: districts.carriages,
    districtExclusions: districts.exclusionZones,
    windmillBlades,
    waterwheels,
    selectionRing,
    chimneyWorldPositions,
    disposables,
  };
}
