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
  buildEveningBridge,
  buildEveningByArchitecture,
  buildEveningCar,
  buildEveningEnvironmentProps,
  buildEveningLamp,
  buildEveningStable,
  buildModernBridge,
  buildModernByArchitecture,
  buildModernCar,
  buildModernEnvironmentProps,
  buildModernLamp,
  buildModernStable,
  EveningCarRig,
  ModernCarRig,
} from './eraBuilders';
import { VillageMaterials } from './materials';
import { buildRiverPorts, BuiltRiverPorts } from './portBuilders';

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
  root: THREE.Group;
  body: THREE.Group;
  headPivot: THREE.Group;
  legs: THREE.Group[];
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
  modernCar: ModernCarRig;
  eveningCar: EveningCarRig;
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
  windmillBlades: THREE.Group[];
  waterwheels: THREE.Group[];
  selectionRing: THREE.Mesh;
  eveningLights: THREE.PointLight[];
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

function getStreamZ(x: number): number {
  return 15.6 - Math.max(0, x + 3) * 0.36;
}

// Gentle rolling terrain outside the flat town grounds and stream corridor
export function getTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const castleDay = Math.hypot(x - 2.4, z + 17.2);
  const castleMod = Math.hypot(x - 11.8, z + 17.6);
  const castleFut = Math.hypot(x + 13.8, z + 17.4);
  const castleDist = Math.min(castleDay, castleMod, castleFut);
  if (r <= 21.8 || castleDist <= 3.6) return 0;

  const streamDist = Math.abs(z - getStreamZ(x));
  const streamFade = THREE.MathUtils.smoothstep(streamDist, 2.2, 5.2);
  const radialFade = THREE.MathUtils.smoothstep(r, 21.8, 36.5);
  const castleFade = THREE.MathUtils.smoothstep(castleDist, 3.6, 6.0);

  const undulation =
    Math.sin(x * 0.18 + 0.6) * Math.cos(z * 0.2 - 0.4) * 0.78 +
    Math.sin(x * 0.36 - z * 0.26) * 0.32 +
    0.55;

  return Math.max(0, undulation * radialFade * streamFade * castleFade);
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
  }
}

// ---------- MAN ON HORSE BUILDER ----------

function buildHorseRider(mats: VillageMaterials, d: THREE.BufferGeometry[]): HorseRiderRig {
  const root = new THREE.Group();
  const horseBody = new THREE.Group();
  root.add(horseBody);

  // Horse torso & hindquarters (centered around y = 0.78)
  const barrelGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.44, 1.08), d);
  addPart(horseBody, barrelGeo, mats.horseCoat, [0, 0.78, 0]);

  const chestGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.4, 0.34), d);
  addPart(horseBody, chestGeo, mats.horseCoat, [0, 0.8, 0.42]);

  // Saddle & blanket on horse back
  const blanketGeo = trackGeo(new THREE.BoxGeometry(0.52, 0.06, 0.48), d);
  addPart(horseBody, blanketGeo, mats.sailCanvas, [0, 1.0, -0.02]);

  const saddleGeo = trackGeo(new THREE.BoxGeometry(0.48, 0.1, 0.42), d);
  addPart(horseBody, saddleGeo, mats.horseSaddle, [0, 1.04, -0.02]);

  // 4 articulated horse legs pivoted at y = 0.60 down to hooves at y = 0
  const upperLegGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.52, 0.12), d);
  const hoofGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.09, 0.14), d);

  const makeLeg = (x: number, z: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.6, z);
    addPart(leg, upperLegGeo, mats.horseCoat, [0, -0.26, 0]);
    addPart(leg, hoofGeo, mats.horseMane, [0, -0.555, 0.01]);
    horseBody.add(leg);
    return leg;
  };

  const frontLeftLeg = makeLeg(-0.16, 0.4);
  const frontRightLeg = makeLeg(0.16, 0.4);
  const backLeftLeg = makeLeg(-0.16, -0.4);
  const backRightLeg = makeLeg(0.16, -0.4);

  // Horse neck, head, muzzle, ears, mane & bridle
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.88, 0.44);
  horseBody.add(neckPivot);

  const neckGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.52, 0.28), d);
  addPart(neckPivot, neckGeo, mats.horseCoat, [0, 0.22, 0.12], [0.46, 0, 0]);

  const maneGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.5, 0.12), d);
  addPart(neckPivot, maneGeo, mats.horseMane, [0, 0.28, -0.02], [0.46, 0, 0]);

  const headGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.22, 0.42), d);
  addPart(neckPivot, headGeo, mats.horseCoat, [0, 0.44, 0.32], [0.32, 0, 0]);

  const muzzleGeo = trackGeo(new THREE.BoxGeometry(0.17, 0.16, 0.18), d);
  addPart(neckPivot, muzzleGeo, mats.horseMane, [0, 0.36, 0.5], [0.32, 0, 0]);

  const earGeo = trackGeo(new THREE.ConeGeometry(0.045, 0.12, 5), d);
  addPart(neckPivot, earGeo, mats.horseCoat, [-0.08, 0.58, 0.24]);
  addPart(neckPivot, earGeo, mats.horseCoat, [0.08, 0.58, 0.24]);

  // Flowing tail pivoted at rump
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.92, -0.54);
  const tailGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.46, 0.12), d);
  addPart(tailPivot, tailGeo, mats.horseMane, [0, -0.2, -0.08], [0.42, 0, 0]);
  horseBody.add(tailPivot);

  // Explorer Rider seated astride the saddle (toggled visible while mounted)
  const riderMounted = new THREE.Group();
  riderMounted.position.set(0, 1.06, -0.03);
  horseBody.add(riderMounted);

  // Straddling rider legs + boots
  const rLegGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.34, 0.13), d);
  const rBootGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.11, 0.2), d);
  addPart(riderMounted, rLegGeo, mats.walkerPants, [-0.25, -0.08, 0.04], [0.15, 0, 0.28]);
  addPart(riderMounted, rBootGeo, mats.walkerBoots, [-0.31, -0.24, 0.1]);
  addPart(riderMounted, rLegGeo, mats.walkerPants, [0.25, -0.08, 0.04], [0.15, 0, -0.28]);
  addPart(riderMounted, rBootGeo, mats.walkerBoots, [0.31, -0.24, 0.1]);

  // Rider torso + backpack
  const torsoGeo = trackGeo(new THREE.BoxGeometry(0.35, 0.42, 0.22), d);
  addPart(riderMounted, torsoGeo, mats.walkerJacket, [0, 0.24, 0]);

  const packGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.3, 0.13), d);
  addPart(riderMounted, packGeo, mats.timberWarm, [0, 0.26, -0.16]);

  // Rider arms reaching forward to hold reins
  const rArmGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.32, 0.1), d);
  const rHandGeo = trackGeo(new THREE.SphereGeometry(0.055, 8, 8), d);
  addPart(riderMounted, rArmGeo, mats.walkerJacket, [-0.21, 0.28, 0.15], [-0.92, 0, 0.14]);
  addPart(riderMounted, rArmGeo, mats.walkerJacket, [0.21, 0.28, 0.15], [-0.92, 0, -0.14]);
  addPart(riderMounted, rHandGeo, mats.skin, [-0.14, 0.17, 0.3], [0, 0, 0]);
  addPart(riderMounted, rHandGeo, mats.skin, [0.14, 0.17, 0.3], [0, 0, 0]);

  // Rider head + explorer cap
  const rHeadGeo = trackGeo(new THREE.SphereGeometry(0.155, 12, 12), d);
  addPart(riderMounted, rHeadGeo, mats.skin, [0, 0.58, 0.02]);

  const hairGeo = trackGeo(
    new THREE.SphereGeometry(0.166, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    d,
  );
  addPart(riderMounted, hairGeo, mats.walkerHair, [0, 0.6, 0.01]);

  const capBrim = trackGeo(new THREE.BoxGeometry(0.24, 0.038, 0.15), d);
  addPart(riderMounted, capBrim, mats.timberDark, [0, 0.65, 0.14]);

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

  const legGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.34, 0.13), d);
  const bootGeo = trackGeo(new THREE.BoxGeometry(0.145, 0.11, 0.2), d);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.1, 0.42, 0);
  addPart(leftLeg, legGeo, mats.walkerPants, [0, -0.17, 0]);
  addPart(leftLeg, bootGeo, mats.walkerBoots, [0, -0.36, 0.03]);
  body.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.1, 0.42, 0);
  addPart(rightLeg, legGeo, mats.walkerPants, [0, -0.17, 0]);
  addPart(rightLeg, bootGeo, mats.walkerBoots, [0, -0.36, 0.03]);
  body.add(rightLeg);

  const torsoGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.44, 0.22), d);
  addPart(body, torsoGeo, mats.walkerJacket, [0, 0.64, 0]);

  const beltGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.065, 0.24), d);
  addPart(body, beltGeo, mats.walkerBoots, [0, 0.46, 0]);

  const packGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.3, 0.13), d);
  addPart(body, packGeo, mats.timberWarm, [0, 0.66, -0.16]);

  const armGeo = trackGeo(new THREE.BoxGeometry(0.105, 0.32, 0.105), d);
  const handGeo = trackGeo(new THREE.SphereGeometry(0.055, 8, 8), d);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.24, 0.83, 0);
  addPart(leftArm, armGeo, mats.walkerJacket, [0, -0.15, 0]);
  addPart(leftArm, handGeo, mats.skin, [0, -0.33, 0]);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.24, 0.83, 0);
  addPart(rightArm, armGeo, mats.walkerJacket, [0, -0.15, 0]);
  addPart(rightArm, handGeo, mats.skin, [0, -0.33, 0]);

  // Wooden cooking spoon held in right hand (shown when cooking by fire)
  const spoonGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.025, 0.46, 6), d);
  const spoon = addPart(rightArm, spoonGeo, mats.timberWarm, [0, -0.34, 0.2], [Math.PI / 2.2, 0, 0]);
  body.add(rightArm);

  const head = new THREE.Group();
  head.position.set(0, 0.91, 0);
  const headGeo = trackGeo(new THREE.SphereGeometry(0.155, 12, 12), d);
  addPart(head, headGeo, mats.skin, [0, 0.13, 0]);

  const hairGeo = trackGeo(
    new THREE.SphereGeometry(0.166, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    d,
  );
  addPart(head, hairGeo, mats.walkerHair, [0, 0.15, -0.01]);

  const capBrim = trackGeo(new THREE.BoxGeometry(0.24, 0.038, 0.15), d);
  addPart(head, capBrim, mats.timberDark, [0, 0.2, 0.14]);
  body.add(head);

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

  setShadow(stable, useShadows, useShadows);
  stableAnchor.add(stable);
  eraContainers.day.push(stable);

  const modernStable = buildModernStable(mats, d);
  modernStable.visible = false;
  setShadow(modernStable, useShadows, useShadows);
  stableAnchor.add(modernStable);
  eraContainers.afternoon.push(modernStable);

  const eveningStable = buildEveningStable(mats, d);
  eveningStable.visible = false;
  setShadow(eveningStable, useShadows, useShadows);
  stableAnchor.add(eveningStable);
  eraContainers.evening.push(eveningStable);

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

  const woolGeo = trackGeo(new THREE.DodecahedronGeometry(0.25, 1), d);
  addPart(body, woolGeo, mats.sheepWool, [0, 0.34, 0], [0, 0, 0], [0.95, 0.88, 1.32]);

  const legGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.22, 0.06), d);
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [
    [-0.11, 0.15],
    [0.11, 0.15],
    [-0.11, -0.15],
    [0.11, -0.15],
  ]) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.22, lz);
    addPart(leg, legGeo, mats.horseMane, [0, -0.11, 0]);
    body.add(leg);
    legs.push(leg);
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.4, 0.26);
  const faceGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.16, 0.22), d);
  addPart(headPivot, faceGeo, mats.horseMane, [0, 0.0, 0.08], [0.22, 0, 0]);
  const earGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.04, 0.05), d);
  addPart(headPivot, earGeo, mats.horseMane, [-0.1, 0.04, 0.02], [0, 0, -0.25]);
  addPart(headPivot, earGeo, mats.horseMane, [0.1, 0.04, 0.02], [0, 0, 0.25]);
  body.add(headPivot);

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

  const torsoGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.28, 0.68), d);
  addPart(body, torsoGeo, mats.deerCoat, [0, 0.56, 0]);

  const tailGeo = trackGeo(new THREE.SphereGeometry(0.07, 6, 6), d);
  addPart(body, tailGeo, mats.sheepWool, [0, 0.64, -0.35]);

  const legGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.42, 0.065), d);
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [
    [-0.09, 0.24],
    [0.09, 0.24],
    [-0.09, -0.24],
    [0.09, -0.24],
  ]) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.42, lz);
    addPart(leg, legGeo, mats.deerCoat, [0, -0.21, 0]);
    body.add(leg);
    legs.push(leg);
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.64, 0.3);
  const neckGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.34, 0.14), d);
  addPart(headPivot, neckGeo, mats.deerCoat, [0, 0.16, 0.06], [0.35, 0, 0]);

  const headGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.13, 0.26), d);
  addPart(headPivot, headGeo, mats.deerCoat, [0, 0.32, 0.18], [0.15, 0, 0]);

  const earGeo = trackGeo(new THREE.ConeGeometry(0.035, 0.1, 4), d);
  addPart(headPivot, earGeo, mats.deerCoat, [-0.07, 0.4, 0.1], [0, 0, 0.4]);
  addPart(headPivot, earGeo, mats.deerCoat, [0.07, 0.4, 0.1], [0, 0, -0.4]);

  if (hasAntlers) {
    const antlerGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.018, 0.24, 5), d);
    addPart(headPivot, antlerGeo, mats.timberDark, [-0.06, 0.48, 0.12], [-0.15, 0, 0.35]);
    addPart(headPivot, antlerGeo, mats.timberDark, [0.06, 0.48, 0.12], [-0.15, 0, -0.35]);
  }

  body.add(headPivot);
  return { root, body, headPivot, legs };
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
    new THREE.Vector3(-28, 0.02, 17.5),
    new THREE.Vector3(-15, 0.02, 16.0),
    new THREE.Vector3(-2.5, 0.02, 15.3),
    new THREE.Vector3(8.5, 0.02, 14.0),
    new THREE.Vector3(18.0, 0.02, 10.2),
    new THREE.Vector3(27.5, 0.02, 5.2),
  ]);

  const makeRibbon = (halfWidth: number, yOffset: number, segments = 64) => {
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
      const nx = -tz / len;
      const nz = tx / len;

      positions.push(p.x - nx * halfWidth, yOffset, p.z - nz * halfWidth);
      positions.push(p.x + nx * halfWidth, yOffset, p.z + nz * halfWidth);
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

  const bankMesh = new THREE.Mesh(makeRibbon(1.26, 0.012), mats.streamBank);
  bankMesh.receiveShadow = useShadows;
  scene.add(bankMesh);

  const waterMesh = new THREE.Mesh(makeRibbon(0.92, 0.055), mats.water);
  waterMesh.receiveShadow = useShadows;
  scene.add(waterMesh);

  // Day Rustic Wooden Arch Bridge
  const bridge = new THREE.Group();
  bridge.position.set(-2.5, 0.0, 15.3);
  bridge.rotation.y = 0.12;

  const plankGeo = trackGeo(new THREE.BoxGeometry(1.48, 0.08, 0.24), d);
  for (let i = -5; i <= 5; i++) {
    const t = i / 5;
    const archY = 0.22 + (1 - t * t) * 0.28;
    addPart(bridge, plankGeo, mats.timberWarm, [0, archY, i * 0.27], [-t * 0.22, 0, 0]);
  }

  const postGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.72, 0.11), d);
  const railGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.08, 2.8), d);
  for (const sx of [-0.72, 0.72]) {
    addPart(bridge, postGeo, mats.timberDark, [sx, 0.45, -1.2]);
    addPart(bridge, postGeo, mats.timberDark, [sx, 0.65, 0]);
    addPart(bridge, postGeo, mats.timberDark, [sx, 0.45, 1.2]);
    addPart(bridge, railGeo, mats.timberDark, [sx, 0.82, 0]);
  }

  setShadow(bridge, useShadows, useShadows);
  scene.add(bridge);
  eraContainers.day.push(bridge);

  // Afternoon Modern Concrete & Steel Bridge
  const modBridge = buildModernBridge(mats, d);
  modBridge.visible = false;
  setShadow(modBridge, useShadows, useShadows);
  scene.add(modBridge);
  eraContainers.afternoon.push(modBridge);

  // Evening Classic Stone & Wrought-Iron Bridge with Globe Lamps
  const eveningBridge = buildEveningBridge(mats, d);
  eveningBridge.visible = false;
  setShadow(eveningBridge, useShadows, useShadows);
  scene.add(eveningBridge);
  eraContainers.evening.push(eveningBridge);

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
    [-1.6, -1.5],
    [1.6, 1.5],
    [-5.4, -2.6],
    [0.9, -7.7],
    [-10.4, -7.8],
    [6.8, -7.5],
    [6.9, 2.5],
    [-3.4, 10.6],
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

  scene.add(dayRoadGroup);
  eraContainers.day.push(dayRoadGroup);

  // 2. AFTERNOON VALENPORT CITY SUNLIT BOULEVARDS, SIDEWALK CURBS, ZEBRA CROSSWALKS & GREEN POLES
  const modernStreets = ERA_ROAD_EDGES.afternoon;
  const modernRoadGroup = new THREE.Group();
  modernRoadGroup.visible = false;
  const dashGeo = trackGeo(new THREE.PlaneGeometry(0.09, 0.62), d);
  const zebraBarGeo = trackGeo(new THREE.PlaneGeometry(0.14, 0.56), d);

  for (const [ax, az, bx, bz] of modernStreets) {
    const len = Math.hypot(bx - ax, bz - az);
    const angle = Math.atan2(bx - ax, bz - az);
    const nx = len > 0.001 ? -(bz - az) / len : 0;
    const nz = len > 0.001 ? (bx - ax) / len : 0;

    const stripGeo = trackGeo(new THREE.PlaneGeometry(1.46, len), d);
    const strip = new THREE.Mesh(stripGeo, mats.modernAsphalt);
    strip.position.set((ax + bx) * 0.5, 0.014, (az + bz) * 0.5);
    strip.rotation.order = 'YXZ';
    strip.rotation.y = angle;
    strip.rotation.x = -Math.PI / 2;
    strip.receiveShadow = useShadows;
    modernRoadGroup.add(strip);

    // Light-grey concrete sidewalk curbs along each boulevard edge
    for (const side of [-0.79, 0.79]) {
      const curbGeo = trackGeo(new THREE.PlaneGeometry(0.14, len), d);
      const curb = new THREE.Mesh(curbGeo, mats.modernConcrete);
      curb.position.set((ax + bx) * 0.5 + nx * side, 0.017, (az + bz) * 0.5 + nz * side);
      curb.rotation.order = 'YXZ';
      curb.rotation.y = angle;
      curb.rotation.x = -Math.PI / 2;
      curb.receiveShadow = useShadows;
      modernRoadGroup.add(curb);
    }

    // Center lane dashes (alternating warm yellow / crisp white lines)
    const dashCount = Math.max(2, Math.floor(len / 1.8));
    for (let i = 1; i < dashCount; i++) {
      const t = i / dashCount;
      const dash = new THREE.Mesh(dashGeo, i % 3 === 0 ? mats.roadYellow : mats.sailCanvas);
      dash.position.set(ax + (bx - ax) * t, 0.018, az + (bz - az) * t);
      dash.rotation.order = 'YXZ';
      dash.rotation.y = angle;
      dash.rotation.x = -Math.PI / 2;
      modernRoadGroup.add(dash);
    }

    // Zebra pedestrian crosswalk stripes on primary boulevards
    if (len > 4.6) {
      for (const tCross of [0.16, 0.84]) {
        const cx = ax + (bx - ax) * tCross;
        const cz = az + (bz - az) * tCross;
        for (const offset of [-0.46, -0.23, 0, 0.23, 0.46]) {
          const bar = new THREE.Mesh(zebraBarGeo, mats.sailCanvas);
          bar.position.set(cx + nx * offset, 0.019, cz + nz * offset);
          bar.rotation.order = 'YXZ';
          bar.rotation.y = angle;
          bar.rotation.x = -Math.PI / 2;
          modernRoadGroup.add(bar);
        }
      }
    }
  }
  const modPlaza = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(2.52, 26), d), mats.modernAsphalt);
  modPlaza.position.set(0, 0.015, 0);
  modPlaza.rotation.x = -Math.PI / 2;
  modPlaza.receiveShadow = useShadows;
  modernRoadGroup.add(modPlaza);

  const modPlazaCurb = new THREE.Mesh(trackGeo(new THREE.RingGeometry(2.5, 2.74, 26), d), mats.modernConcrete);
  modPlazaCurb.position.set(0, 0.018, 0);
  modPlazaCurb.rotation.x = -Math.PI / 2;
  modPlazaCurb.receiveShadow = useShadows;
  modernRoadGroup.add(modPlazaCurb);

  const modernLampCoords: [number, number][] = [
    [-2.0, -2.0],
    [2.0, 2.0],
    [1.0, -9.2],
    [-4.8, -9.2],
    [12.8, -7.6],
    [11.4, 3.6],
    [-7.6, 2.8],
    [6.6, 5.8],
    [-3.4, 10.6],
  ];
  for (const [lx, lz] of modernLampCoords) {
    const modLamp = buildModernLamp(mats, d);
    modLamp.position.set(lx, 0, lz);
    setShadow(modLamp, useShadows, false);
    modernRoadGroup.add(modLamp);
  }
  scene.add(modernRoadGroup);
  eraContainers.afternoon.push(modernRoadGroup);

  // 3. FUTURISTIC TOKYO BRUTALIST-ZEN DECKS & AMBER EDGE STRIPS
  const eveningStreets = ERA_ROAD_EDGES.evening;
  const eveningRoadGroup = new THREE.Group();
  eveningRoadGroup.visible = false;

  for (const [ax, az, bx, bz] of eveningStreets) {
    const len = Math.hypot(bx - ax, bz - az);
    const angle = Math.atan2(bx - ax, bz - az);
    const nx = len > 0.001 ? -(bz - az) / len : 0;
    const nz = len > 0.001 ? (bx - ax) / len : 0;

    const stripGeo = trackGeo(new THREE.PlaneGeometry(1.36, len), d);
    const strip = new THREE.Mesh(stripGeo, mats.brutalistSlate);
    strip.position.set((ax + bx) * 0.5, 0.015, (az + bz) * 0.5);
    strip.rotation.order = 'YXZ';
    strip.rotation.y = angle;
    strip.rotation.x = -Math.PI / 2;
    strip.receiveShadow = useShadows;
    eveningRoadGroup.add(strip);

    for (const side of [-0.66, 0.66]) {
      const ledGeo = trackGeo(new THREE.PlaneGeometry(0.055, len), d);
      const led = new THREE.Mesh(ledGeo, mats.amberLedStrip);
      led.position.set((ax + bx) * 0.5 + nx * side, 0.02, (az + bz) * 0.5 + nz * side);
      led.rotation.order = 'YXZ';
      led.rotation.y = angle;
      led.rotation.x = -Math.PI / 2;
      eveningRoadGroup.add(led);
    }

    const jointCount = Math.max(2, Math.floor(len / 2.6));
    for (let i = 1; i < jointCount; i++) {
      const t = i / jointCount;
      const jointGeo = trackGeo(new THREE.PlaneGeometry(1.16, 0.045), d);
      const joint = new THREE.Mesh(jointGeo, mats.amberLedStrip);
      joint.position.set(ax + (bx - ax) * t, 0.019, az + (bz - az) * t);
      joint.rotation.order = 'YXZ';
      joint.rotation.y = angle;
      joint.rotation.x = -Math.PI / 2;
      eveningRoadGroup.add(joint);
    }
  }

  const eveningPlaza = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(2.55, 28), d),
    mats.brutalistSlate,
  );
  eveningPlaza.position.set(0, 0.016, 0);
  eveningPlaza.rotation.x = -Math.PI / 2;
  eveningPlaza.receiveShadow = useShadows;
  eveningRoadGroup.add(eveningPlaza);

  const eveningPlazaCurb = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(2.5, 2.58, 28), d),
    mats.amberLedStrip,
  );
  eveningPlazaCurb.position.set(0, 0.021, 0);
  eveningPlazaCurb.rotation.x = -Math.PI / 2;
  eveningRoadGroup.add(eveningPlazaCurb);

  const eveningLampCoords: [number, number][] = [
    [-2.2, -1.8],
    [2.2, 1.8],
    [4.4, -3.5],
    [-6.0, -10.8],
    [-11.8, -5.0],
    [12.4, -9.5],
    [12.4, 2.0],
    [-8.2, 5.4],
    [4.8, 5.2],
  ];
  for (const [lx, lz] of eveningLampCoords) {
    const eveningLamp = buildEveningLamp(mats, d);
    eveningLamp.position.set(lx, 0, lz);
    setShadow(eveningLamp, useShadows, false);
    eveningRoadGroup.add(eveningLamp);
  }
  scene.add(eveningRoadGroup);
  eraContainers.evening.push(eveningRoadGroup);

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
  hutPad = 3.2,
  pathPadSq = 1.65,
): boolean {
  if (Math.hypot(x, z) < 3.4) return false;
  if (x > -29 && x < 29 && Math.abs(z - getStreamZ(x)) < 2.05) return false;
  // Keep horse stable & campfire courtyard and river port quay open
  if (Math.hypot(x - -9.6, z - 0.7) < 3.2) return false;
  if (Math.hypot(x - 11.5, z - 11.6) < 3.6) return false;

  for (const stop of VILLAGE_STOPS) {
    const pad = stop.architecture === 'castle' ? Math.max(hutPad, 4.1) : hutPad;
    const dHut = Math.hypot(x - stop.position[0], z - stop.position[1]);
    if (dHut < pad) return false;
    const dDoor = Math.hypot(x - stop.doorPosition[0], z - stop.doorPosition[1]);
    if (dDoor < 1.85) return false;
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

  // 1. Town park groves between spaced-out districts + lush perimeter forest
  for (let i = 0; i < 720; i++) {
    const angle = rand() * Math.PI * 2;
    const r = 6.2 + Math.pow(rand(), 0.78) * 32.0;
    const x = Math.cos(angle) * r * 1.12;
    const z = Math.sin(angle) * r * 0.96;

    if (!isClearOfVillage(x, z, pathSegments, 3.25, 1.85)) continue;

    let tooClose = false;
    for (const arr of [interiorPines, outerPines, interiorOaks, outerOaks]) {
      for (let j = 0; j < arr.length; j++) {
        if (Math.hypot(x - arr[j].x, z - arr[j].z) < 2.2) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) break;
    }
    if (tooClose) continue;

    const item: ScatterTransform = {
      x,
      y: getTerrainHeight(x, z),
      z,
      scale: 0.82 + rand() * 0.68,
      rot: rand() * Math.PI * 2,
      shade: rand(),
    };

    const isOuter = Math.hypot(x, z) > 22.0;
    if (isOuter) {
      let blocksTown = false;
      for (const s of VILLAGE_STOPS) {
        const modPos = getStopPlacement(s, 'afternoon').position;
        const evePos = getStopPlacement(s, 'evening').position;
        if (
          Math.hypot(x - modPos[0], z - modPos[1]) < 4.2 ||
          Math.hypot(x - evePos[0], z - evePos[1]) < 4.2
        ) {
          blocksTown = true;
          break;
        }
      }
      if (blocksTown) continue;
    }
    if (rand() < 0.58) {
      (isOuter ? outerPines : interiorPines).push(item);
    } else {
      (isOuter ? outerOaks : interiorOaks).push(item);
    }
  }

  // 2. Leafy bushes & boulders across day village lawns
  for (let i = 0; i < 320; i++) {
    const x = (rand() - 0.5) * 44;
    const z = (rand() - 0.5) * 38;
    if (!isClearOfVillage(x, z, pathSegments, 2.45, 1.05)) continue;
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

  // 3. Dense 3D grass tufts across the sunlit day meadow & outer hills
  for (let i = 0; i < 4800; i++) {
    const angle = rand() * Math.PI * 2;
    const r = 1.9 + Math.pow(rand(), 0.8) * 32.0;
    const x = Math.cos(angle) * r * 1.1;
    const z = Math.sin(angle) * r * 0.94;
    if (!isClearOfVillage(x, z, pathSegments, 2.0, 0.68)) continue;
    if (grassTufts.length >= 3400) break;
    grassTufts.push({
      x,
      y: getTerrainHeight(x, z),
      z,
      scale: 0.75 + rand() * 0.78,
      rot: rand() * Math.PI * 2,
      shade: rand(),
    });
  }

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const pineTrunkGeo = trackGeo(buildRealisticPineTrunkGeo(), d);
  const pineCanopyGeo = trackGeo(buildRealisticPineCanopyGeo(), d);
  const buildPineGroup = (list: ScatterTransform[], eras: TownEra[]) => {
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
      m.castShadow = useShadows;
      m.receiveShadow = useShadows;
      m.computeBoundingSphere();
      scene.add(m);
      for (const e of eras) eraContainers[e].push(m);
    }
  };
  buildPineGroup(interiorPines, ['day']);
  buildPineGroup(outerPines, ['day', 'afternoon', 'evening']);

  const oakTrunkGeo = trackGeo(buildRealisticOakTrunkGeo(), d);
  const oakCrownGeo = trackGeo(buildRealisticOakCanopyGeo(), d);
  const buildOakGroup = (list: ScatterTransform[], eras: TownEra[]) => {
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
      m.castShadow = useShadows;
      m.receiveShadow = useShadows;
      m.computeBoundingSphere();
      scene.add(m);
      for (const e of eras) eraContainers[e].push(m);
    }
  };
  buildOakGroup(interiorOaks, ['day']);
  buildOakGroup(outerOaks, ['day', 'afternoon', 'evening']);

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
    grassInst.receiveShadow = useShadows;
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
      m.castShadow = useShadows;
      m.receiveShadow = useShadows;
      m.computeBoundingSphere();
      scene.add(m);
      eraContainers.day.push(m);
    }
  }

  // Meadow Boulders (Day meadow)
  if (rocks.length > 0) {
    const rockGeo = trackGeo(new THREE.DodecahedronGeometry(0.45, 0), d);
    const rockInst = new THREE.InstancedMesh(rockGeo, mats.darkStone, rocks.length);
    rocks.forEach((r, i) => {
      dummy.position.set(r.x, r.y + 0.14 * r.scale, r.z);
      dummy.rotation.set(r.shade * 0.6, r.rot, r.shade * 0.4);
      dummy.scale.set(r.scale * 1.2, r.scale * 0.72, r.scale * 0.95);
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

  // Afternoon Modern City Planters, Park Trees & Sculpted Hedges
  const modernEnv = buildModernEnvironmentProps(mats, d);
  modernEnv.visible = false;
  setShadow(modernEnv, useShadows, useShadows);
  scene.add(modernEnv);
  eraContainers.afternoon.push(modernEnv);

  // Evening Brick Planters, Park Cypress Trees, Hedges & Garden Bollards
  const eveningEnv = buildEveningEnvironmentProps(mats, d);
  eveningEnv.visible = false;
  setShadow(eveningEnv, useShadows, useShadows);
  scene.add(eveningEnv);
  eraContainers.evening.push(eveningEnv);
}

// ---------- MASTER BUILDER ----------

export function buildVillageWorld(
  scene: THREE.Scene,
  mats: VillageMaterials,
  useShadows: boolean,
): BuiltVillage {
  const disposables: THREE.BufferGeometry[] = [];

  // Contoured town terrain (expansive flat town grounds, rolling outer hills)
  const groundGeo = trackGeo(new THREE.PlaneGeometry(132, 132, 84, 84), disposables);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const vx = gPos.getX(i);
    const vz = gPos.getZ(i);
    gPos.setY(i, getTerrainHeight(vx, vz));
  }
  groundGeo.computeVertexNormals();

  const ground = new THREE.Mesh(groundGeo, mats.grass);
  ground.receiveShadow = useShadows;
  scene.add(ground);

  const eraContainers: Record<TownEra, THREE.Object3D[]> = {
    day: [],
    afternoon: [],
    evening: [],
  };

  const pathSegments = buildPaths(scene, mats, disposables, useShadows, eraContainers);
  const streamCurve = buildStreamAndBridge(scene, mats, disposables, useShadows, eraContainers);
  const ports = buildRiverPorts(scene, streamCurve, mats, disposables, useShadows, eraContainers);
  const { campfire, stableAnchor, campGroup, benchGroup } = buildStableAndCampfire(
    scene,
    mats,
    disposables,
    useShadows,
    eraContainers,
  );
  buildForestAndProps(scene, mats, disposables, pathSegments, useShadows, eraContainers);

  const hutGroups = new Map<string, THREE.Group>();
  const interactiveMeshes: THREE.Object3D[] = [];
  const windmillBlades: THREE.Group[] = [];
  const waterwheels: THREE.Group[] = [];

  for (const stop of VILLAGE_STOPS) {
    const stopRoot = new THREE.Group();
    const initPlacement = getStopPlacement(stop, 'day');
    stopRoot.position.set(initPlacement.position[0], 0, initPlacement.position[1]);
    stopRoot.rotation.y = initPlacement.rotationY;

    // 1. Day / Rustic Village structure
    const dayBuilt = buildHutByArchitecture(stop.architecture, mats, disposables);
    setShadow(dayBuilt.group, useShadows, useShadows);
    stopRoot.add(dayBuilt.group);
    eraContainers.day.push(dayBuilt.group);
    if (dayBuilt.windmillBlades) windmillBlades.push(dayBuilt.windmillBlades);
    if (dayBuilt.waterwheel) waterwheels.push(dayBuilt.waterwheel);

    // 2. Afternoon / Modern Town structure
    const modBuilt = buildModernByArchitecture(stop.architecture, mats, disposables);
    modBuilt.group.visible = false;
    setShadow(modBuilt.group, useShadows, useShadows);
    stopRoot.add(modBuilt.group);
    eraContainers.afternoon.push(modBuilt.group);
    if (modBuilt.windmillBlades) windmillBlades.push(modBuilt.windmillBlades);
    if (modBuilt.waterwheel) waterwheels.push(modBuilt.waterwheel);

    // 3. Evening / Lantern-Lit Warm Brick & Limestone Town structure
    const eveningBuilt = buildEveningByArchitecture(stop.architecture, mats, disposables);
    eveningBuilt.group.visible = false;
    setShadow(eveningBuilt.group, useShadows, useShadows);
    stopRoot.add(eveningBuilt.group);
    eraContainers.evening.push(eveningBuilt.group);
    if (eveningBuilt.windmillBlades) windmillBlades.push(eveningBuilt.windmillBlades);
    if (eveningBuilt.waterwheel) waterwheels.push(eveningBuilt.waterwheel);

    tagStop(stopRoot, stop.id);
    scene.add(stopRoot);
    hutGroups.set(stop.id, stopRoot);
    interactiveMeshes.push(stopRoot);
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

  // Subtle champagne-amber architectural lights toggled active during Future Town
  const eveningLights: THREE.PointLight[] = [];
  if (useShadows) {
    const plazaGlow = new THREE.PointLight(0xffba5c, 0, 18, 1.6);
    plazaGlow.position.set(0, 3.4, 0);
    scene.add(plazaGlow);
    eveningLights.push(plazaGlow);

    const castleGlow = new THREE.PointLight(0xffba5c, 0, 18, 1.5);
    castleGlow.position.set(-13.8, 3.8, -14.8);
    scene.add(castleGlow);
    eveningLights.push(castleGlow);
  }

  // Soft ground contact shadow disc shared by vehicles & horse
  const contactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x0f170b,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  mats.materials.push(contactShadowMat);
  const horseShadowGeo = trackGeo(new THREE.CircleGeometry(0.66, 20), disposables);
  const carShadowGeo = trackGeo(new THREE.PlaneGeometry(1.18, 2.08), disposables);

  // Day: Horse & mounted rider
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

  // Afternoon: Sleek Convertible Modern Car
  const modernCar = buildModernCar(mats, disposables);
  modernCar.root.position.set(ERA_CAMPS.afternoon.stallPos[0], 0, ERA_CAMPS.afternoon.stallPos[1]);
  modernCar.root.rotation.y = ERA_CAMPS.afternoon.stallYaw;
  modernCar.driver.visible = false;
  modernCar.root.visible = false;
  setShadow(modernCar.root, useShadows, false);
  const modCarShadow = new THREE.Mesh(carShadowGeo, contactShadowMat);
  modCarShadow.rotation.x = -Math.PI / 2;
  modCarShadow.position.set(0, 0.025, 0);
  modernCar.root.add(modCarShadow);
  scene.add(modernCar.root);

  // Evening: Classic Navy Convertible Sedan
  const eveningCar = buildEveningCar(mats, disposables);
  eveningCar.root.position.set(ERA_CAMPS.evening.stallPos[0], 0, ERA_CAMPS.evening.stallPos[1]);
  eveningCar.root.rotation.y = ERA_CAMPS.evening.stallYaw;
  eveningCar.driver.visible = false;
  eveningCar.root.visible = false;
  setShadow(eveningCar.root, useShadows, false);
  const eveCarShadow = new THREE.Mesh(carShadowGeo, contactShadowMat);
  eveCarShadow.rotation.x = -Math.PI / 2;
  eveCarShadow.position.set(0, 0.025, 0);
  eveningCar.root.add(eveCarShadow);
  scene.add(eveningCar.root);

  // Dismounted man initially seated on log beside campfire cooking
  const manOnFoot = buildManOnFoot(mats, disposables);
  manOnFoot.root.position.set(ERA_CAMPS.day.seatPos[0], 0, ERA_CAMPS.day.seatPos[1]);
  manOnFoot.root.rotation.y = Math.atan2(
    ERA_CAMPS.day.firePos[0] - ERA_CAMPS.day.seatPos[0],
    ERA_CAMPS.day.firePos[1] - ERA_CAMPS.day.seatPos[1],
  );
  setShadow(manOnFoot.root, useShadows, false);
  scene.add(manOnFoot.root);

  // Roaming town animals (grazing sheep & spotted dairy cows in parks + woodland deer)
  const animals: RoamingAnimal[] = [];
  const sheepPastures: [number, number][] = [
    [-8.4, -4.8],
    [-6.6, -3.2],
    [4.4, -5.2],
    [11.4, -6.2],
    [1.2, 4.6],
    [-4.8, 4.4],
    [-3.8, -13.2],
    [5.8, -14.2],
    [-10.2, 12.6],
    [11.6, 7.2],
  ];
  sheepPastures.forEach(([sx, sz], idx) => {
    const sheep = buildSheepMesh(mats, disposables);
    sheep.root.position.set(sx, getTerrainHeight(sx, sz), sz);
    sheep.root.rotation.y = idx * 1.1;
    setShadow(sheep.root, useShadows, false);
    scene.add(sheep.root);
    eraContainers.day.push(sheep.root);
    animals.push({
      ...sheep,
      homeX: sx,
      homeZ: sz,
      roamRadius: 2.3,
      targetX: sx + Math.cos(idx) * 1.2,
      targetZ: sz + Math.sin(idx) * 1.2,
      speed: 0.58 + (idx % 3) * 0.12,
      pauseTimer: idx * 0.6,
      phase: idx * 1.7,
    });
  });

  // Spotted dairy cows grazing on open town commons & riverside meadows (Day Village only)
  const cowPastures: [number, number][] = [
    [-1.4, -4.4],
    [5.6, 3.8],
    [-13.8, -4.6],
    [13.4, 1.4],
    [-6.8, -14.8],
  ];
  cowPastures.forEach(([cx, cz], idx) => {
    const cow = buildCowMesh(mats, disposables);
    cow.root.position.set(cx, getTerrainHeight(cx, cz), cz);
    cow.root.rotation.y = idx * 1.4;
    setShadow(cow.root, useShadows, false);
    scene.add(cow.root);
    eraContainers.day.push(cow.root);
    animals.push({
      ...cow,
      homeX: cx,
      homeZ: cz,
      roamRadius: 2.1,
      targetX: cx + Math.cos(idx * 1.3) * 1.1,
      targetZ: cz + Math.sin(idx * 1.3) * 1.1,
      speed: 0.44 + (idx % 2) * 0.08,
      pauseTimer: 0.8 + idx * 0.5,
      phase: idx * 1.9,
    });
  });

  const deerHomes: [number, number, boolean][] = [
    [-17.2, -13.4, true],
    [15.8, -11.4, false],
    [18.6, 1.4, true],
    [-18.0, 14.2, false],
    [-15.6, 4.8, true],
    [8.4, -17.6, false],
    [17.6, -15.2, true],
  ];
  deerHomes.forEach(([dx, dz, antlers], idx) => {
    const deer = buildDeerMesh(mats, disposables, antlers);
    deer.root.position.set(dx, getTerrainHeight(dx, dz), dz);
    deer.root.rotation.y = idx * 1.6;
    setShadow(deer.root, useShadows, false);
    scene.add(deer.root);
    eraContainers.day.push(deer.root);
    animals.push({
      ...deer,
      homeX: dx,
      homeZ: dz,
      roamRadius: 2.5,
      targetX: dx + Math.sin(idx) * 1.3,
      targetZ: dz + Math.cos(idx) * 1.3,
      speed: 0.88 + (idx % 2) * 0.18,
      pauseTimer: 0.5 + idx * 0.45,
      phase: idx * 2.1,
    });
  });

  // Colorful fish & paddling mallard ducks along the winding stream (ducks in Day Village only)
  const fish: StreamFish[] = [];
  const fishMats = [mats.fishOrange, mats.fishGold, mats.fishSilver];
  for (let i = 0; i < 14; i++) {
    const fMat = fishMats[i % fishMats.length];
    const builtFish = buildFishMesh(fMat, disposables);
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const t = 0.06 + (i / 14) * 0.88;
    const pt = streamCurve.getPointAt(t);
    builtFish.root.position.set(pt.x, 0.045, pt.z);
    scene.add(builtFish.root);
    fish.push({
      root: builtFish.root,
      tailPivot: builtFish.tailPivot,
      t,
      speed: 0.022 + (i % 4) * 0.006,
      direction: dir,
      lateralOffset: ((i % 3) - 1) * 0.34,
      phase: i * 1.4,
    });
  }

  for (let i = 0; i < 5; i++) {
    const builtDuck = buildDuckMesh(mats, disposables);
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const t = 0.14 + (i / 5) * 0.72;
    const pt = streamCurve.getPointAt(t);
    builtDuck.root.position.set(pt.x, 0.06, pt.z);
    scene.add(builtDuck.root);
    eraContainers.day.push(builtDuck.root);
    fish.push({
      root: builtDuck.root,
      tailPivot: builtDuck.tailPivot,
      t,
      speed: 0.012 + (i % 3) * 0.004,
      direction: dir,
      lateralOffset: ((i % 2) === 0 ? 1 : -1) * 0.25,
      phase: i * 2.1,
      isDuck: true,
    });
  }

  // Soaring town birds wheeling gently overhead (Day Village only)
  const birds: SoaringBird[] = [];
  const birdOrbits: [number, number, number, number][] = [
    [-4, -6, 6.2, 6.4],
    [6, -8, 5.5, 7.1],
    [9, 4, 6.0, 6.8],
    [-8, 6, 5.8, 6.2],
    [1, -13, 6.4, 7.6],
    [-12, -2, 5.2, 6.6],
    [2, 9, 5.6, 6.3],
    [13, -3, 6.2, 7.2],
  ];
  birdOrbits.forEach(([cx, cz, radius, alt], idx) => {
    const b = buildBirdMesh(mats, disposables);
    scene.add(b.root);
    eraContainers.day.push(b.root);
    birds.push({
      ...b,
      centerX: cx,
      centerZ: cz,
      radius,
      altitude: alt,
      speed: (idx % 2 === 0 ? 1 : -1) * (0.28 + (idx % 3) * 0.06),
      angle: idx * 0.9,
      flapPhase: idx * 1.5,
    });
  });

  return {
    hutGroups,
    interactiveMeshes,
    eraContainers,
    rider,
    modernCar,
    eveningCar,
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
    windmillBlades,
    waterwheels,
    selectionRing,
    eveningLights,
    disposables,
  };
}
