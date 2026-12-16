import * as THREE from 'three';
import { TownEra } from '../data/villageData';
import { VillageMaterials } from './materials';
import { mergeStaticGroupByMaterial } from './meshBatching';

function trackGeo<T extends THREE.BufferGeometry>(geo: T, d: THREE.BufferGeometry[]): T {
  d.push(geo);
  return geo;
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

export interface PortFishermanAnim {
  era: TownEra;
  kind: 'rod' | 'net' | 'sort' | 'paddle';
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  prop?: THREE.Object3D;
  phase: number;
}

export interface RiverVesselAnim {
  era: TownEra;
  root: THREE.Group;
  t: number;
  tMin: number;
  tMax: number;
  speed: number;
  direction: 1 | -1;
  lateralOffset: number;
  phase: number;
  isBobbingOnly?: boolean;
  overrideControl?: boolean;
  paddler?: PortFishermanAnim;
  customCurve?: THREE.CatmullRomCurve3;
}

export interface PortCraneAnim {
  era: TownEra;
  pivot: THREE.Group;
  hoist: THREE.Group;
  phase: number;
}

export interface MaritimeCargoMission {
  vessel: RiverVesselAnim;
  deckCargo: THREE.Group;
  inboundCurve: THREE.CatmullRomCurve3;
  outboundCurve: THREE.CatmullRomCurve3;
  berthPos: THREE.Vector3;
  berthYaw: number;
  pilotMeetPos: THREE.Vector3;
  stage: 'inbound_horizon' | 'awaiting_pilot' | 'guided_approach' | 'docked_cargo_ops' | 'departing' | 'sheltered';
  stageTimer: number;
}

export interface MaritimeFishingMission {
  vessel: RiverVesselAnim;
  trawlBoom: THREE.Group;
  catchPile: THREE.Group;
  rippleRing: THREE.Mesh;
  fishermen: PortFishermanAnim[];
  groundsPoints: THREE.Vector3[];
  channelWaypoints: THREE.Vector3[];
  berthPos: THREE.Vector3;
  berthYaw: number;
  stage: 'sailing_out' | 'fishing' | 'returning' | 'unloading_dock' | 'sheltered';
  stageTimer: number;
  groundIdx: number;
  catchRatio: number;
  x: number;
  z: number;
  yaw: number;
}

export interface MaritimeFerryMission {
  vessel: RiverVesselAnim;
  onboardPassengers: THREE.Group;
  mainlandPassengers: THREE.Group;
  islandPassengers: THREE.Group;
  mainlandToIslandCurve: THREE.CatmullRomCurve3;
  islandToMainlandCurve: THREE.CatmullRomCurve3;
  mainlandDockPos: THREE.Vector3;
  mainlandDockYaw: number;
  islandDockPos: THREE.Vector3;
  islandDockYaw: number;
  stage: 'docked_mainland' | 'crossing_to_island' | 'docked_island' | 'crossing_to_mainland';
  stageTimer: number;
}

export interface MaritimePilotMission {
  vessel: RiverVesselAnim;
  beamMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
  pilotActor: PortFishermanAnim;
  stationPos: THREE.Vector3;
  patrolCurve: THREE.CatmullRomCurve3;
  stage: 'patrol_channel' | 'intercepting' | 'escorting_in' | 'returning_station';
  patrolT: number;
  x: number;
  z: number;
  yaw: number;
}

export interface MaritimeSkiffMission {
  vessel: RiverVesselAnim;
  trapBuoyPos: THREE.Vector3;
  dockPos: THREE.Vector3;
  stage: 'rowing_out' | 'hauling_trap' | 'returning_shore';
  stageTimer: number;
}

export interface BuiltRiverPorts {
  fishermen: PortFishermanAnim[];
  vessels: RiverVesselAnim[];
  cranes: PortCraneAnim[];
  piratePortGroup: THREE.Group;
  channelBuoys: { root: THREE.Group; phase: number }[];
  missions: {
    cargo: MaritimeCargoMission;
    fishing: MaritimeFishingMission;
    ferry: MaritimeFerryMission;
    pilot: MaritimePilotMission;
    skiff: MaritimeSkiffMission;
  };
  royalNavyVessels: {
    flagship: RiverVesselAnim;
    escort: RiverVesselAnim;
    guard: RiverVesselAnim;
  };
}

interface FishermanStyle {
  jacket: THREE.Material;
  pants: THREE.Material;
  hatMat?: THREE.Material;
  hasHat: boolean;
}

function buildArticulatedFisherman(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  style: FishermanStyle,
  seated = false,
): {
  root: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
} {
  const root = new THREE.Group();
  const torso = new THREE.Group();
  torso.position.set(0, seated ? 0.24 : 0.44, 0);
  root.add(torso);

  const legGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.042, 0.34, 8), d);
  if (seated) {
    addPart(root, legGeo, style.pants, [-0.08, 0.16, 0.16], [1.2, 0, 0]);
    addPart(root, legGeo, style.pants, [0.08, 0.16, 0.16], [1.2, 0, 0]);
  } else {
    addPart(root, legGeo, style.pants, [-0.08, 0.22, 0]);
    addPart(root, legGeo, style.pants, [0.08, 0.22, 0]);
  }

  addPart(torso, trackGeo(new THREE.CylinderGeometry(0.145, 0.125, 0.38, 10), d), style.jacket, [0, 0.2, 0], [0, 0, 0], [1.05, 1, 0.74]);
  addPart(torso, trackGeo(new THREE.SphereGeometry(0.118, 10, 8), d), mats.skin, [0, 0.5, 0]);

  if (style.hasHat && style.hatMat) {
    addPart(torso, trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.028, 10), d), style.hatMat, [0, 0.57, 0]);
    addPart(torso, trackGeo(new THREE.ConeGeometry(0.14, 0.13, 10), d), style.hatMat, [0, 0.65, 0]);
  } else {
    addPart(
      torso,
      trackGeo(new THREE.SphereGeometry(0.124, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), d),
      mats.walkerHair,
      [0, 0.51, 0],
    );
  }

  const armGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.034, 0.28, 7), d);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.19, 0.35, 0);
  addPart(leftArm, armGeo, style.jacket, [0, -0.13, 0]);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.19, 0.35, 0);
  addPart(rightArm, armGeo, style.jacket, [0, -0.13, 0]);
  torso.add(rightArm);

  mergeStaticGroupByMaterial(leftArm, d);
  mergeStaticGroupByMaterial(rightArm, d);
  mergeStaticGroupByMaterial(torso, d, { skipObjects: new Set([leftArm, rightArm]) });
  mergeStaticGroupByMaterial(root, d, { skipObjects: new Set([torso]) });

  return { root, torso, leftArm, rightArm };
}

function buildWoodenCanoe(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  withPaddler: boolean,
): { root: THREE.Group; paddler?: PortFishermanAnim } {
  const root = new THREE.Group();

  addPart(root, trackGeo(new THREE.BoxGeometry(0.48, 0.18, 1.44), d), mats.timberWarm, [0, 0.1, 0]);
  addPart(root, trackGeo(new THREE.ConeGeometry(0.26, 0.58, 6), d), mats.timberWarm, [0, 0.11, 0.98], [Math.PI / 2, 0, 0], [1, 1, 0.68]);
  addPart(root, trackGeo(new THREE.ConeGeometry(0.26, 0.58, 6), d), mats.timberWarm, [0, 0.11, -0.98], [-Math.PI / 2, 0, 0], [1, 1, 0.68]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.4, 0.04, 1.38), d), mats.timberDark, [0, 0.2, 0]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.44, 0.05, 0.16), d), mats.timberDark, [0, 0.18, -0.15]);
  addPart(root, trackGeo(new THREE.CylinderGeometry(0.14, 0.11, 0.18, 8), d), mats.thatchRoof, [0, 0.24, 0.38]);

  let paddler: PortFishermanAnim | undefined;
  let paddlerRoot: THREE.Group | null = null;
  if (withPaddler) {
    const f = buildArticulatedFisherman(
      mats,
      d,
      { jacket: mats.warmOchreWall, pants: mats.walkerPants, hatMat: mats.thatchRoof, hasHat: true },
      true,
    );
    f.root.position.set(0, 0.08, -0.15);
    root.add(f.root);
    paddlerRoot = f.root;

    const oarGroup = new THREE.Group();
    oarGroup.position.set(0.22, 0.28, 0.14);
    addPart(oarGroup, trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 1.05, 6), d), mats.timberDark, [0, -0.08, 0.05], [0.42, 0, -0.2]);
    addPart(oarGroup, trackGeo(new THREE.BoxGeometry(0.11, 0.26, 0.02), d), mats.timberWarm, [0.08, -0.52, -0.16], [0.42, 0, -0.2]);
    mergeStaticGroupByMaterial(oarGroup, d);
    f.torso.add(oarGroup);

    paddler = {
      era: 'day',
      kind: 'paddle',
      torso: f.torso,
      leftArm: f.leftArm,
      rightArm: f.rightArm,
      prop: oarGroup,
      phase: 1.2,
    };
  }

  mergeStaticGroupByMaterial(root, d, paddlerRoot ? { skipObjects: new Set([paddlerRoot]) } : undefined);
  return { root, paddler };
}

function buildTradingShip(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  variant: 'galleon' | 'merchant_cog',
  shipScale = 1.0,
  withDynamicCargo = false,
): { root: THREE.Group; deckCargo?: THREE.Group } {
  const ship = new THREE.Group();
  const baseScale = variant === 'galleon' ? 1.62 : 1.38;
  ship.scale.setScalar(baseScale * shipScale);

  // 1. Primary Ocean-Going Timber Hull & Keel Strakes (Bow points +Z, Stern -Z)
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.06, 0.46, 2.55), d), mats.timberWarm, [0, 0.24, -0.04]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.84, 0.22, 2.42), d), mats.timberDark, [0, 0.06, -0.04]);
  // Timber rubbing strakes & glowing lower cabin portholes along flanks
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.12, 0.06, 2.38), d), mats.timberDark, [0, 0.38, -0.04]);
  const portholeGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 8), d);
  for (const sx of [-0.54, 0.54]) {
    for (const pz of [-0.75, -0.2, 0.35, 0.85]) {
      addPart(ship, portholeGeo, mats.windowGlow, [sx, 0.27, pz], [0, 0, Math.PI / 2]);
    }
  }

  // Tapered Ocean Prow, Forecastle Deck & Long Bowsprit Spar (+Z)
  addPart(ship, trackGeo(new THREE.ConeGeometry(0.62, 1.18, 4), d), mats.timberWarm, [0, 0.28, 1.72], [Math.PI / 2, Math.PI / 4, 0], [0.9, 1, 0.62]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.76, 0.22, 0.68), d), mats.timberDark, [0, 0.56, 1.24]);
  addPart(ship, trackGeo(new THREE.CylinderGeometry(0.036, 0.058, 1.28, 7), d), mats.timberDark, [0, 0.62, 2.08], [1.24, 0, 0]);
  // Golden Figurehead Crest & Triangular Headstay Jib Sail on Bowsprit
  addPart(ship, trackGeo(new THREE.SphereGeometry(0.09, 8, 8), d), mats.brass, [0, 0.48, 2.25]);
  addPart(ship, trackGeo(new THREE.ConeGeometry(0.32, 1.05, 3), d), mats.sailCanvas, [0, 1.02, 1.76], [-0.62, Math.PI / 2, 0], [0.06, 1, 1.35]);

  // Stern Taper, Raised Quarterdeck & Ornate Admiral's Stern Cabin (-Z)
  addPart(ship, trackGeo(new THREE.ConeGeometry(0.58, 0.82, 4), d), mats.timberDark, [0, 0.26, -1.66], [-Math.PI / 2, Math.PI / 4, 0], [0.94, 1, 0.58]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.02, 0.5, 1.04), d), mats.timberDark, [0, 0.66, -1.08]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.08, 0.09, 1.1), d), mats.timberWarm, [0, 0.94, -1.08]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.82, 0.28, 0.58), d), mats.warmOchreWall, [0, 1.1, -1.24]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.88, 0.07, 0.64), d), mats.terracottaRoof, [0, 1.26, -1.24]);
  // Glowing Stern Gallery Windows & Brass Stern Lantern
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.64, 0.22, 0.06), d), mats.windowGlow, [0, 0.72, -1.61]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.52, 0.14, 0.06), d), mats.windowGlow, [0, 1.1, -1.54]);
  addPart(ship, trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.3, 6), d), mats.brass, [0, 1.4, -1.48]);
  addPart(ship, trackGeo(new THREE.OctahedronGeometry(0.095, 0), d), mats.windowGlow, [0, 1.56, -1.48]);

  // Main Deck Planks, Bulwark Railings, Helm Wheel & Twin Anchors
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.96, 0.05, 2.48), d), mats.sailCanvas, [0, 0.48, 0.04]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.08, 0.2, 2.42), d), mats.timberDark, [-0.5, 0.57, -0.02]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.08, 0.2, 2.42), d), mats.timberDark, [0.5, 0.57, -0.02]);
  addPart(ship, trackGeo(new THREE.TorusGeometry(0.12, 0.02, 5, 10), d), mats.brass, [0, 1.1, -0.82]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.07, 0.26, 0.05), d), mats.castIron, [0.54, 0.4, 1.2]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.07, 0.26, 0.05), d), mats.castIron, [-0.54, 0.4, 1.2]);

  // 2. Tall Stepped Masts, Crow's Nests, Double Sails & Fluttering Merchant Pennants
  const addMastWithSails = (
    mz: number,
    mastH: number,
    sailW: number,
    sailH: number,
    bannerMat: THREE.Material,
    doubleTier = false,
  ) => {
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.038, 0.062, mastH, 8), d), mats.timberDark, [0, 0.48 + mastH * 0.5, mz]);
    const nestY = 0.48 + mastH * 0.72;
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.15, 0.11, 0.12, 8), d), mats.timberWarm, [0, nestY, mz]);

    // Primary lower square mainsail
    const yardY = 0.48 + mastH * (doubleTier ? 0.44 : 0.52);
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.026, 0.026, sailW + 0.22, 6), d), mats.timberWarm, [0, yardY + sailH * 0.46, mz + 0.04], [0, 0, Math.PI / 2]);
    const sailGeo = trackGeo(new THREE.CylinderGeometry(sailW * 0.65, sailW * 0.65, sailH, 10, 1, true, -0.82, 1.64), d);
    addPart(ship, sailGeo, mats.sailCanvas, [0, yardY, mz - sailW * 0.34]);
    addPart(ship, trackGeo(new THREE.BoxGeometry(sailW * 0.74, 0.13, 0.03), d), bannerMat, [0, yardY, mz + 0.18]);

    // Upper topsail for tall ocean galleons
    if (doubleTier) {
      const topW = sailW * 0.72;
      const topH = sailH * 0.62;
      const topY = 0.48 + mastH * 0.78;
      addPart(ship, trackGeo(new THREE.CylinderGeometry(0.02, 0.02, topW + 0.16, 6), d), mats.timberWarm, [0, topY + topH * 0.45, mz + 0.03], [0, 0, Math.PI / 2]);
      const topGeo = trackGeo(new THREE.CylinderGeometry(topW * 0.65, topW * 0.65, topH, 9, 1, true, -0.8, 1.6), d);
      addPart(ship, topGeo, mats.sailCanvas, [0, topY, mz - topW * 0.34]);
    }

    // Masthead merchant pennant
    addPart(ship, trackGeo(new THREE.BoxGeometry(0.035, 0.16, 0.44), d), bannerMat, [0, 0.48 + mastH - 0.08, mz - 0.22]);
  };

  if (variant === 'galleon') {
    addMastWithSails(0.14, 2.75, 1.32, 1.05, mats.terracottaRoof, true);
    addMastWithSails(1.06, 2.08, 0.96, 0.88, mats.brass, false);
    // Aft mizzen mast & triangular lateen spanker sail
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.03, 0.046, 1.58, 7), d), mats.timberDark, [0, 1.68, -0.96]);
    addPart(ship, trackGeo(new THREE.ConeGeometry(0.36, 0.96, 3), d), mats.sailCanvas, [0, 1.82, -1.06], [0.45, Math.PI / 2, 0], [0.08, 1, 1.35]);
    addPart(ship, trackGeo(new THREE.BoxGeometry(0.03, 0.14, 0.36), d), mats.terracottaRoof, [0, 2.42, -1.14]);
  } else {
    addMastWithSails(0.12, 2.32, 1.18, 0.98, mats.modernPoleGreen, true);
    addMastWithSails(0.95, 1.66, 0.84, 0.72, mats.brass, false);
  }

  // 3. Deck Ship's Boat & Cargo Load Stack (optionally articulated separately for loading/unloading)
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.38, 0.14, 0.62), d), mats.timberWarm, [0, 0.56, 0.56]);
  const cargoParent = withDynamicCargo ? new THREE.Group() : ship;
  addPart(cargoParent, trackGeo(new THREE.BoxGeometry(0.38, 0.28, 0.38), d), mats.timberWarm, [-0.22, 0.64, -0.32], [0, 0.2, 0]);
  addPart(cargoParent, trackGeo(new THREE.CylinderGeometry(0.14, 0.13, 0.32, 8), d), mats.timberDark, [0.24, 0.65, -0.3]);
  addPart(cargoParent, trackGeo(new THREE.SphereGeometry(0.17, 8, 6), d), mats.thatchRoof, [0.22, 0.6, 0.18], [0, 0, 0], [1.1, 0.78, 1.0]);
  addPart(cargoParent, trackGeo(new THREE.BoxGeometry(0.34, 0.26, 0.34), d), mats.terracottaRoof, [-0.22, 0.62, 0.16]);
  addPart(cargoParent, trackGeo(new THREE.BoxGeometry(0.28, 0.22, 0.28), d), mats.brass, [0.02, 0.86, -0.14], [0, -0.3, 0]);

  if (withDynamicCargo) {
    mergeStaticGroupByMaterial(cargoParent, d);
    ship.add(cargoParent);
    mergeStaticGroupByMaterial(ship, d, { skipObjects: new Set([cargoParent]) });
    return { root: ship, deckCargo: cargoParent };
  }

  mergeStaticGroupByMaterial(ship, d);
  return { root: ship };
}

function buildFishingTrawler(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): {
  root: THREE.Group;
  trawlBoom: THREE.Group;
  catchPile: THREE.Group;
  fishermen: PortFishermanAnim[];
} {
  const root = new THREE.Group();
  root.scale.setScalar(1.18);

  // Sturdy wooden trawler hull, dark keel strake, raised foredeck & cozy aft cabin wheelhouse
  addPart(root, trackGeo(new THREE.BoxGeometry(0.92, 0.38, 2.05), d), mats.timberWarm, [0, 0.18, -0.02]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.76, 0.16, 1.94), d), mats.timberDark, [0, 0.04, -0.02]);
  addPart(root, trackGeo(new THREE.ConeGeometry(0.52, 0.88, 4), d), mats.timberWarm, [0, 0.22, 1.38], [Math.PI / 2, Math.PI / 4, 0], [0.92, 1, 0.62]);
  addPart(root, trackGeo(new THREE.ConeGeometry(0.48, 0.56, 4), d), mats.timberDark, [0, 0.2, -1.26], [-Math.PI / 2, Math.PI / 4, 0], [0.94, 1, 0.56]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.84, 0.05, 1.95), d), mats.sailCanvas, [0, 0.39, 0.0]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.98, 0.06, 1.96), d), mats.terracottaRoof, [0, 0.34, -0.02]);

  // Aft wheelhouse cabin + glowing amber windows & fishing lantern mast
  addPart(root, trackGeo(new THREE.BoxGeometry(0.68, 0.56, 0.64), d), mats.warmOchreWall, [0, 0.68, -0.68]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.76, 0.08, 0.72), d), mats.terracottaRoof, [0, 0.99, -0.68]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.52, 0.2, 0.05), d), mats.windowGlow, [0, 0.74, -0.35]);
  addPart(root, trackGeo(new THREE.CylinderGeometry(0.038, 0.055, 1.65, 7), d), mats.timberDark, [0, 1.22, 0.22]);
  addPart(root, trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 6), d), mats.timberWarm, [0, 1.56, 0.25], [0, 0, Math.PI / 2]);
  addPart(root, trackGeo(new THREE.ConeGeometry(0.32, 0.85, 3), d), mats.sailCanvas, [0, 1.44, -0.18], [0.22, Math.PI / 2, 0], [0.06, 1, 1.2]);
  addPart(root, trackGeo(new THREE.OctahedronGeometry(0.085, 0), d), mats.windowGlow, [0, 2.08, 0.22]);

  // Buoy floats hanging along bulwark
  for (const bz of [-0.15, 0.35, 0.78]) {
    addPart(root, trackGeo(new THREE.SphereGeometry(0.075, 7, 6), d), mats.terracottaRoof, [-0.49, 0.34, bz]);
    addPart(root, trackGeo(new THREE.SphereGeometry(0.075, 7, 6), d), mats.brass, [0.49, 0.34, bz]);
  }

  // Articulated Starboard Trawl Boom + Suspended Fishing Net (lowers into the ocean during 'fishing')
  const trawlBoom = new THREE.Group();
  trawlBoom.position.set(0.42, 0.56, 0.25);
  addPart(trawlBoom, trackGeo(new THREE.CylinderGeometry(0.024, 0.032, 1.32, 6), d), mats.timberDark, [0.52, 0.24, 0], [0, 0, -1.12]);
  addPart(trawlBoom, trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.92, 5), d), mats.sailCanvas, [1.02, -0.05, 0]);
  addPart(trawlBoom, trackGeo(new THREE.ConeGeometry(0.34, 0.65, 8, 1, true), d), mats.thatchRoof, [1.02, -0.58, 0]);
  mergeStaticGroupByMaterial(trawlBoom, d);
  root.add(trawlBoom);

  // Shimmering Silver Fish Catch Pile inside Deck Wicker Baskets (grows dynamically as catch fills!)
  const catchPile = new THREE.Group();
  catchPile.position.set(-0.14, 0.42, 0.28);
  addPart(catchPile, trackGeo(new THREE.CylinderGeometry(0.22, 0.18, 0.2, 8), d), mats.thatchRoof, [0, 0.1, 0]);
  addPart(catchPile, trackGeo(new THREE.CylinderGeometry(0.19, 0.15, 0.18, 8), d), mats.thatchRoof, [0.28, 0.09, -0.22]);
  addPart(catchPile, trackGeo(new THREE.SphereGeometry(0.16, 7, 6), d), mats.fishSilver, [0, 0.22, 0], [0, 0, 0], [1.2, 0.72, 1.1]);
  addPart(catchPile, trackGeo(new THREE.SphereGeometry(0.14, 7, 6), d), mats.fishOrange, [0.28, 0.2, -0.22], [0, 0, 0], [1.15, 0.72, 1.05]);
  mergeStaticGroupByMaterial(catchPile, d);
  root.add(catchPile);

  // 2 Working Fishermen on deck (Net Hauler facing boom + Catch Sorter/Helmsman)
  const netFisher = buildArticulatedFisherman(
    mats,
    d,
    { jacket: mats.walkerJacket, pants: mats.walkerPants, hatMat: mats.thatchRoof, hasHat: true },
    false,
  );
  netFisher.root.position.set(0.22, 0.4, 0.32);
  netFisher.root.rotation.y = Math.PI * 0.48;
  root.add(netFisher.root);

  const deckSorter = buildArticulatedFisherman(
    mats,
    d,
    { jacket: mats.warmOchreWall, pants: mats.walkerPants, hatMat: mats.brass, hasHat: true },
    false,
  );
  deckSorter.root.position.set(-0.2, 0.4, -0.18);
  deckSorter.root.rotation.y = 0.25;
  root.add(deckSorter.root);

  mergeStaticGroupByMaterial(root, d, {
    skipObjects: new Set<THREE.Object3D>([trawlBoom, catchPile, netFisher.root, deckSorter.root]),
  });

  const fishermen: PortFishermanAnim[] = [
    { era: 'day', kind: 'net', ...netFisher, phase: 0.4 },
    { era: 'day', kind: 'sort', ...deckSorter, phase: 1.9 },
  ];
  return { root, trawlBoom, catchPile, fishermen };
}

function buildPilotGuideVessel(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): {
  root: THREE.Group;
  beamMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
  pilotActor: PortFishermanAnim;
} {
  const root = new THREE.Group();
  root.scale.setScalar(1.16);

  // Crisp White-and-Brass High-Visibility Harbor Pilot Cutter
  addPart(root, trackGeo(new THREE.BoxGeometry(0.84, 0.36, 1.95), d), mats.plasterWall, [0, 0.18, -0.02]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.9, 0.08, 1.88), d), mats.terracottaRoof, [0, 0.32, -0.02]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.68, 0.16, 1.82), d), mats.timberDark, [0, 0.04, -0.02]);
  addPart(root, trackGeo(new THREE.ConeGeometry(0.48, 0.88, 4), d), mats.plasterWall, [0, 0.22, 1.32], [Math.PI / 2, Math.PI / 4, 0], [0.9, 1, 0.6]);
  addPart(root, trackGeo(new THREE.ConeGeometry(0.42, 0.5, 4), d), mats.navyHull, [0, 0.2, -1.2], [-Math.PI / 2, Math.PI / 4, 0], [0.92, 1, 0.56]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.76, 0.05, 1.86), d), mats.timberWarm, [0, 0.37, 0.0]);

  // Pilot Wheelhouse + Brass Signal Bell + Tall Signal Flag Mast
  addPart(root, trackGeo(new THREE.BoxGeometry(0.62, 0.54, 0.68), d), mats.navyHull, [0, 0.65, -0.35]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.68, 0.08, 0.76), d), mats.brass, [0, 0.95, -0.35]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.48, 0.18, 0.05), d), mats.windowGlow, [0, 0.72, 0.0]);
  addPart(root, trackGeo(new THREE.CylinderGeometry(0.032, 0.046, 1.55, 7), d), mats.timberDark, [0, 1.55, -0.35]);
  // Crisp International Harbor Pilot Signal Flag (Red & White)
  addPart(root, trackGeo(new THREE.BoxGeometry(0.03, 0.28, 0.46), d), mats.terracottaRoof, [0, 2.15, -0.58]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.032, 0.14, 0.46), d), mats.plasterWall, [0, 2.22, -0.58]);

  // Rotating Brass Harbor Beacon Lantern on Pilot Masthead
  const beaconMesh = addPart(root, trackGeo(new THREE.OctahedronGeometry(0.12, 0), d), mats.windowGlow, [0, 2.38, -0.35]);

  // Translucent Golden Harbor Guiding Light Beam pointing forward (+Z) when escorting ships
  const beamGeo = trackGeo(new THREE.ConeGeometry(0.82, 4.4, 12, 1, true), d);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(0, 0, 2.2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffd273,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mats.materials.push(beamMat);
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.set(0, 1.08, 0.05);
  beamMesh.visible = false;
  root.add(beamMesh);

  // Bow Harbor Pilot Officer holding signal lantern
  const pilotOfficer = buildArticulatedFisherman(
    mats,
    d,
    { jacket: mats.navyHull, pants: mats.walkerPants, hatMat: mats.brass, hasHat: true },
    false,
  );
  pilotOfficer.root.position.set(0, 0.39, 0.45);
  const lanternProp = new THREE.Group();
  lanternProp.position.set(0.04, -0.18, 0.14);
  addPart(lanternProp, trackGeo(new THREE.OctahedronGeometry(0.075, 0), d), mats.windowGlow, [0, -0.05, 0]);
  pilotOfficer.rightArm.add(lanternProp);
  root.add(pilotOfficer.root);

  mergeStaticGroupByMaterial(root, d, {
    skipObjects: new Set<THREE.Object3D>([beaconMesh, beamMesh, pilotOfficer.root]),
  });

  const pilotActor: PortFishermanAnim = {
    era: 'day',
    kind: 'rod',
    ...pilotOfficer,
    prop: lanternProp,
    phase: 0.8,
  };
  return { root, beamMesh, beaconMesh, pilotActor };
}

function buildPassengerFerry(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): {
  root: THREE.Group;
  onboardPassengers: THREE.Group;
} {
  const root = new THREE.Group();
  root.scale.setScalar(1.22);

  // Double-ended Coastal Passenger Packet Hull with Cream Trim & Striped Canopy Deck
  addPart(root, trackGeo(new THREE.BoxGeometry(1.06, 0.38, 2.38), d), mats.warmOchreWall, [0, 0.19, 0]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.84, 0.16, 2.24), d), mats.timberDark, [0, 0.05, 0]);
  addPart(root, trackGeo(new THREE.BoxGeometry(1.12, 0.07, 2.3), d), mats.navySailAccent, [0, 0.35, 0]);
  addPart(root, trackGeo(new THREE.ConeGeometry(0.56, 0.85, 4), d), mats.warmOchreWall, [0, 0.22, 1.56], [Math.PI / 2, Math.PI / 4, 0], [0.95, 1, 0.62]);
  addPart(root, trackGeo(new THREE.ConeGeometry(0.56, 0.85, 4), d), mats.warmOchreWall, [0, 0.22, -1.56], [-Math.PI / 2, Math.PI / 4, 0], [0.95, 1, 0.62]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.98, 0.05, 2.3), d), mats.timberWarm, [0, 0.39, 0]);

  // Sun-shaded Passenger Canopy Pillars & Roof
  for (const [px, pz] of [
    [-0.44, -0.78],
    [0.44, -0.78],
    [-0.44, 0.0],
    [0.44, 0.0],
    [-0.44, 0.78],
    [0.44, 0.78],
  ]) {
    addPart(root, trackGeo(new THREE.CylinderGeometry(0.025, 0.028, 0.74, 6), d), mats.timberDark, [px, 0.76, pz]);
  }
  addPart(root, trackGeo(new THREE.BoxGeometry(1.02, 0.07, 1.78), d), mats.sailCanvas, [0, 1.15, 0]);
  addPart(root, trackGeo(new THREE.BoxGeometry(1.04, 0.05, 0.42), d), mats.terracottaRoof, [0, 1.17, 0.45]);
  addPart(root, trackGeo(new THREE.BoxGeometry(1.04, 0.05, 0.42), d), mats.terracottaRoof, [0, 1.17, -0.45]);
  addPart(root, trackGeo(new THREE.OctahedronGeometry(0.075, 0), d), mats.windowGlow, [0, 1.12, 0.92]);
  addPart(root, trackGeo(new THREE.OctahedronGeometry(0.075, 0), d), mats.windowGlow, [0, 1.12, -0.92]);
  // Bench seats inside passenger cabin
  addPart(root, trackGeo(new THREE.BoxGeometry(0.18, 0.14, 1.5), d), mats.timberDark, [-0.34, 0.48, 0]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.18, 0.14, 1.5), d), mats.timberDark, [0.34, 0.48, 0]);

  // Visible Passenger Crowd standing/sitting aboard deck (toggles clearly on dock transfer!)
  const onboardPassengers = new THREE.Group();
  const coatMats = [mats.terracottaRoof, mats.walkerJacket, mats.brass, mats.navySailAccent, mats.modernPoleGreen];
  const passCoords: [number, number, boolean][] = [
    [-0.26, -0.56, true],
    [0.26, -0.52, true],
    [-0.26, 0.02, true],
    [0.26, 0.08, true],
    [-0.24, 0.56, false],
    [0.22, 0.62, false],
    [0.0, 1.06, false],
  ];
  passCoords.forEach(([px, pz, seated], i) => {
    const pax = buildArticulatedFisherman(
      mats,
      d,
      {
        jacket: coatMats[i % coatMats.length],
        pants: mats.walkerPants,
        hatMat: i % 2 === 0 ? mats.thatchRoof : mats.sailCanvas,
        hasHat: i % 3 !== 0,
      },
      seated,
    );
    pax.root.position.set(px, 0.42, pz);
    pax.root.rotation.y = seated ? (px < 0 ? Math.PI / 2 : -Math.PI / 2) : 0;
    onboardPassengers.add(pax.root);
  });
  mergeStaticGroupByMaterial(onboardPassengers, d);
  root.add(onboardPassengers);

  mergeStaticGroupByMaterial(root, d, { skipObjects: new Set([onboardPassengers]) });
  return { root, onboardPassengers };
}

function buildNavyWarship(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  variant: 'man_of_war' | 'frigate',
  shipScale = 1.0,
): THREE.Group {
  const ship = new THREE.Group();
  const baseScale = variant === 'man_of_war' ? 1.7 : 1.44;
  ship.scale.setScalar(baseScale * shipScale);

  // 1. Dark Iron-Trimmed Naval Hull, Lower Timber Keel & Faction Gunwale Bands
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.14, 0.52, 2.72), d), mats.navyHull, [0, 0.27, -0.04]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.88, 0.22, 2.56), d), mats.timberDark, [0, 0.06, -0.04]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.2, 0.08, 2.6), d), mats.navySailAccent, [0, 0.44, -0.04]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.18, 0.05, 2.62), d), mats.townBannerAccent, [0, 0.53, -0.04]);

  // Broadside Naval Cannons protruding from gunports (+ two bow chaser cannons)
  const cannonGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.046, 0.34, 7), d);
  const portRimGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.12, 0.14), d);
  const gunZList =
    variant === 'man_of_war' ? [-0.92, -0.46, 0.0, 0.46, 0.92] : [-0.72, -0.24, 0.24, 0.72];
  for (const sx of [-1, 1] as const) {
    for (const gz of gunZList) {
      addPart(ship, portRimGeo, mats.brass, [sx * 0.58, 0.32, gz]);
      addPart(ship, cannonGeo, mats.castIron, [sx * 0.68, 0.32, gz], [0, 0, Math.PI / 2]);
      if (variant === 'man_of_war') {
        addPart(ship, cannonGeo, mats.castIron, [sx * 0.63, 0.49, gz], [0, 0, Math.PI / 2]);
      }
    }
  }
  // Bow chaser cannons
  addPart(ship, cannonGeo, mats.castIron, [-0.26, 0.66, 1.56], [Math.PI / 2, 0, 0]);
  addPart(ship, cannonGeo, mats.castIron, [0.26, 0.66, 1.56], [Math.PI / 2, 0, 0]);

  // Tapered Armored Prow, Forecastle Deck, Long Bowsprit & Golden Crest (+Z)
  addPart(
    ship,
    trackGeo(new THREE.ConeGeometry(0.66, 1.24, 4), d),
    mats.navyHull,
    [0, 0.3, 1.82],
    [Math.PI / 2, Math.PI / 4, 0],
    [0.9, 1, 0.64],
  );
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.84, 0.22, 0.74), d), mats.navyHull, [0, 0.6, 1.3]);
  addPart(ship, trackGeo(new THREE.CylinderGeometry(0.04, 0.064, 1.42, 7), d), mats.timberDark, [0, 0.68, 2.22], [1.22, 0, 0]);
  addPart(ship, trackGeo(new THREE.SphereGeometry(0.11, 8, 8), d), mats.brass, [0, 0.52, 2.38]);
  addPart(ship, trackGeo(new THREE.ConeGeometry(0.36, 1.12, 3), d), mats.sailCanvas, [0, 1.08, 1.86], [-0.62, Math.PI / 2, 0], [0.06, 1, 1.38]);
  addPart(ship, trackGeo(new THREE.ConeGeometry(0.24, 0.82, 3), d), mats.sailCanvas, [0, 0.94, 2.28], [-0.58, Math.PI / 2, 0], [0.05, 1, 1.25]);

  // Raised Admiral's Quarterdeck, Poop Cabin, Glowing Gallery Windows & Twin Stern Lanterns (-Z)
  addPart(
    ship,
    trackGeo(new THREE.ConeGeometry(0.62, 0.88, 4), d),
    mats.navyHull,
    [0, 0.28, -1.78],
    [-Math.PI / 2, Math.PI / 4, 0],
    [0.94, 1, 0.6],
  );
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.08, 0.56, 1.12), d), mats.navyHull, [0, 0.72, -1.16]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.14, 0.1, 1.18), d), mats.townBannerAccent, [0, 1.02, -1.16]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.88, 0.3, 0.64), d), mats.navySailAccent, [0, 1.18, -1.32]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.94, 0.08, 0.7), d), mats.navyHull, [0, 1.35, -1.32]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.7, 0.22, 0.06), d), mats.windowGlow, [0, 0.78, -1.73]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.56, 0.15, 0.06), d), mats.windowGlow, [0, 1.18, -1.65]);
  for (const lx of [-0.34, 0.34]) {
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6), d), mats.brass, [lx, 1.5, -1.56]);
    addPart(ship, trackGeo(new THREE.OctahedronGeometry(0.095, 0), d), mats.windowGlow, [lx, 1.66, -1.56]);
  }

  // Planked Deck, Reinforced Bulwarks, Helm Wheel, Capstan & Cannonball Pyramids
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.02, 0.05, 2.64), d), mats.timberWarm, [0, 0.54, 0.02]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.09, 0.22, 2.58), d), mats.navyHull, [-0.53, 0.64, -0.02]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.09, 0.22, 2.58), d), mats.navyHull, [0.53, 0.64, -0.02]);
  addPart(ship, trackGeo(new THREE.TorusGeometry(0.13, 0.022, 5, 10), d), mats.brass, [0, 1.2, -0.88]);
  addPart(ship, trackGeo(new THREE.CylinderGeometry(0.12, 0.15, 0.24, 8), d), mats.timberDark, [0, 0.66, -0.22]);
  addPart(ship, trackGeo(new THREE.ConeGeometry(0.14, 0.16, 4), d), mats.castIron, [-0.26, 0.64, 0.52]);
  addPart(ship, trackGeo(new THREE.ConeGeometry(0.14, 0.16, 4), d), mats.castIron, [0.26, 0.64, 0.52]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.08, 0.28, 0.06), d), mats.castIron, [0.58, 0.44, 1.28]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.08, 0.28, 0.06), d), mats.castIron, [-0.58, 0.44, 1.28]);

  // 2. Stepped Naval Masts, Armored Crow's Nests, Faction Insignia Sails & Pennants
  const addNavyMast = (
    mz: number,
    mastH: number,
    sailW: number,
    sailH: number,
    doubleTier: boolean,
  ) => {
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.042, 0.068, mastH, 8), d), mats.timberDark, [0, 0.54 + mastH * 0.5, mz]);
    const nestY = 0.54 + mastH * 0.72;
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.16, 0.12, 0.12, 8), d), mats.navyHull, [0, nestY, mz]);

    const yardY = 0.54 + mastH * (doubleTier ? 0.44 : 0.52);
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.028, 0.028, sailW + 0.24, 6), d), mats.timberDark, [0, yardY + sailH * 0.46, mz + 0.04], [0, 0, Math.PI / 2]);
    const sailGeo = trackGeo(new THREE.CylinderGeometry(sailW * 0.65, sailW * 0.65, sailH, 10, 1, true, -0.82, 1.64), d);
    addPart(ship, sailGeo, mats.sailCanvas, [0, yardY, mz - sailW * 0.34]);
    // Bold faction naval battle stripe + cross badge
    addPart(ship, trackGeo(new THREE.BoxGeometry(sailW * 0.78, 0.14, 0.03), d), mats.navySailAccent, [0, yardY, mz + 0.19]);
    addPart(ship, trackGeo(new THREE.BoxGeometry(0.14, sailH * 0.55, 0.035), d), mats.navySailAccent, [0, yardY, mz + 0.2]);

    if (doubleTier) {
      const topW = sailW * 0.74;
      const topH = sailH * 0.64;
      const topY = 0.54 + mastH * 0.78;
      addPart(ship, trackGeo(new THREE.CylinderGeometry(0.022, 0.022, topW + 0.18, 6), d), mats.timberDark, [0, topY + topH * 0.45, mz + 0.03], [0, 0, Math.PI / 2]);
      const topGeo = trackGeo(new THREE.CylinderGeometry(topW * 0.65, topW * 0.65, topH, 9, 1, true, -0.8, 1.6), d);
      addPart(ship, topGeo, mats.sailCanvas, [0, topY, mz - topW * 0.34]);
      addPart(ship, trackGeo(new THREE.BoxGeometry(topW * 0.72, 0.11, 0.03), d), mats.townBannerAccent, [0, topY, mz + 0.14]);
    }

    // Long Naval Admiral Pennant
    addPart(ship, trackGeo(new THREE.BoxGeometry(0.035, 0.18, 0.54), d), mats.navySailAccent, [0, 0.54 + mastH - 0.08, mz - 0.27]);
  };

  if (variant === 'man_of_war') {
    addNavyMast(0.16, 2.95, 1.38, 1.1, true);
    addNavyMast(1.12, 2.25, 1.02, 0.92, true);
    // Mizzen mast & faction-trimmed spanker sail
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.032, 0.05, 1.72, 7), d), mats.timberDark, [0, 1.8, -1.04]);
    addPart(ship, trackGeo(new THREE.ConeGeometry(0.38, 1.02, 3), d), mats.sailCanvas, [0, 1.94, -1.14], [0.45, Math.PI / 2, 0], [0.08, 1, 1.38]);
    addPart(ship, trackGeo(new THREE.BoxGeometry(0.035, 0.24, 0.48), d), mats.navySailAccent, [0, 2.58, -1.28]);
  } else {
    addNavyMast(0.16, 2.42, 1.2, 1.0, true);
    addNavyMast(0.98, 1.78, 0.88, 0.76, false);
  }

  // Stern Royal Navy Ensign Flagpole (-Z)
  addPart(ship, trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 0.72, 6), d), mats.timberDark, [0, 1.66, -1.78], [-0.32, 0, 0]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.03, 0.28, 0.52), d), mats.navySailAccent, [0, 1.88, -2.06]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.035, 0.09, 0.52), d), mats.townBannerAccent, [0, 1.88, -2.06]);

  mergeStaticGroupByMaterial(ship, d);
  return ship;
}

export function buildPirateShip(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  variant: 'flagship' | 'brig',
  shipScale = 1.0,
): THREE.Group {
  const ship = new THREE.Group();
  const baseScale = variant === 'flagship' ? 1.72 : 1.42;
  ship.scale.setScalar(baseScale * shipScale);

  // Charred dark hull, blood-crimson gunwale trim, iron ram & skull figurehead
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.12, 0.5, 2.68), d), mats.pirateHull, [0, 0.26, -0.04]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.86, 0.22, 2.52), d), mats.castIron, [0, 0.06, -0.04]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.18, 0.08, 2.58), d), mats.pirateCrimson, [0, 0.43, -0.04]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.16, 0.05, 2.6), d), mats.castIron, [0, 0.52, -0.04]);

  // Broadside heavy cannons & bow chasers
  const cannonGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.048, 0.36, 7), d);
  const gunZList = variant === 'flagship' ? [-0.88, -0.44, 0.0, 0.44, 0.88] : [-0.66, 0.0, 0.66];
  for (const sx of [-1, 1] as const) {
    for (const gz of gunZList) {
      addPart(ship, cannonGeo, mats.castIron, [sx * 0.66, 0.32, gz], [0, 0, Math.PI / 2]);
      if (variant === 'flagship') {
        addPart(ship, cannonGeo, mats.castIron, [sx * 0.62, 0.48, gz], [0, 0, Math.PI / 2]);
      }
    }
  }
  addPart(ship, cannonGeo, mats.castIron, [-0.25, 0.65, 1.54], [Math.PI / 2, 0, 0]);
  addPart(ship, cannonGeo, mats.castIron, [0.25, 0.65, 1.54], [Math.PI / 2, 0, 0]);

  // Menacing Prow & Skull Bowsprit
  addPart(
    ship,
    trackGeo(new THREE.ConeGeometry(0.65, 1.24, 4), d),
    mats.pirateHull,
    [0, 0.29, 1.8],
    [Math.PI / 2, Math.PI / 4, 0],
    [0.9, 1, 0.64],
  );
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.82, 0.22, 0.72), d), mats.pirateHull, [0, 0.59, 1.28]);
  addPart(ship, trackGeo(new THREE.CylinderGeometry(0.042, 0.066, 1.44, 7), d), mats.timberDark, [0, 0.68, 2.2], [1.22, 0, 0]);
  addPart(ship, trackGeo(new THREE.SphereGeometry(0.11, 8, 8), d), mats.sailCanvas, [0, 0.52, 2.38]);
  addPart(ship, trackGeo(new THREE.ConeGeometry(0.36, 1.1, 3), d), mats.pirateSail, [0, 1.06, 1.84], [-0.62, Math.PI / 2, 0], [0.06, 1, 1.38]);

  // Stern Pirate Captain Quarterdeck & Amber-Red Gallery Lanterns
  addPart(
    ship,
    trackGeo(new THREE.ConeGeometry(0.6, 0.86, 4), d),
    mats.pirateHull,
    [0, 0.27, -1.76],
    [-Math.PI / 2, Math.PI / 4, 0],
    [0.94, 1, 0.6],
  );
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.06, 0.54, 1.1), d), mats.pirateHull, [0, 0.7, -1.14]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.12, 0.09, 1.16), d), mats.pirateCrimson, [0, 1.0, -1.14]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.84, 0.3, 0.62), d), mats.pirateCrimson, [0, 1.16, -1.3]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.92, 0.08, 0.68), d), mats.pirateHull, [0, 1.33, -1.3]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.66, 0.2, 0.06), d), mats.fireFlame, [0, 0.76, -1.7]);
  for (const lx of [-0.32, 0.32]) {
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6), d), mats.castIron, [lx, 1.48, -1.54]);
    addPart(ship, trackGeo(new THREE.OctahedronGeometry(0.095, 0), d), mats.fireFlame, [lx, 1.64, -1.54]);
  }

  // Planked Deck, Bulwarks & Helm
  addPart(ship, trackGeo(new THREE.BoxGeometry(1.0, 0.05, 2.6), d), mats.timberDark, [0, 0.53, 0.02]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.09, 0.22, 2.54), d), mats.pirateHull, [-0.52, 0.63, -0.02]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.09, 0.22, 2.54), d), mats.pirateHull, [0.52, 0.63, -0.02]);
  addPart(ship, trackGeo(new THREE.TorusGeometry(0.12, 0.02, 5, 10), d), mats.brass, [0, 1.18, -0.86]);

  // Stepped Black Sails + Jolly Roger Emblem & Flying Skull Pennants
  const addPirateMast = (mz: number, mastH: number, sailW: number, sailH: number, doubleTier: boolean) => {
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.042, 0.068, mastH, 8), d), mats.timberDark, [0, 0.53 + mastH * 0.5, mz]);
    const nestY = 0.53 + mastH * 0.72;
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.16, 0.12, 0.12, 8), d), mats.pirateHull, [0, nestY, mz]);

    const yardY = 0.53 + mastH * (doubleTier ? 0.44 : 0.52);
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.028, 0.028, sailW + 0.24, 6), d), mats.timberDark, [0, yardY + sailH * 0.46, mz + 0.04], [0, 0, Math.PI / 2]);
    const sailGeo = trackGeo(new THREE.CylinderGeometry(sailW * 0.65, sailW * 0.65, sailH, 10, 1, true, -0.82, 1.64), d);
    addPart(ship, sailGeo, mats.pirateSail, [0, yardY, mz - sailW * 0.34]);
    // Bold crimson pirate slash & skull-and-crossbones crest on sail
    addPart(ship, trackGeo(new THREE.BoxGeometry(sailW * 0.76, 0.13, 0.03), d), mats.pirateCrimson, [0, yardY, mz + 0.19]);
    addPart(ship, trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.035), d), mats.pirateFlagMat, [0, yardY, mz + 0.22]);

    if (doubleTier) {
      const topW = sailW * 0.74;
      const topH = sailH * 0.62;
      const topY = 0.53 + mastH * 0.78;
      addPart(ship, trackGeo(new THREE.CylinderGeometry(0.022, 0.022, topW + 0.18, 6), d), mats.timberDark, [0, topY + topH * 0.45, mz + 0.03], [0, 0, Math.PI / 2]);
      const topGeo = trackGeo(new THREE.CylinderGeometry(topW * 0.65, topW * 0.65, topH, 9, 1, true, -0.8, 1.6), d);
      addPart(ship, topGeo, mats.pirateSail, [0, topY, mz - topW * 0.34]);
    }

    // Masthead Jolly Roger Battle Flag
    addPart(ship, trackGeo(new THREE.BoxGeometry(0.035, 0.36, 0.54), d), mats.pirateFlagMat, [0, 0.53 + mastH - 0.12, mz - 0.27]);
  };

  if (variant === 'flagship') {
    addPirateMast(0.16, 2.95, 1.38, 1.1, true);
    addPirateMast(1.12, 2.25, 1.02, 0.92, true);
    addPart(ship, trackGeo(new THREE.CylinderGeometry(0.032, 0.05, 1.72, 7), d), mats.timberDark, [0, 1.78, -1.02]);
    addPart(ship, trackGeo(new THREE.ConeGeometry(0.38, 1.0, 3), d), mats.pirateSail, [0, 1.92, -1.12], [0.45, Math.PI / 2, 0], [0.08, 1, 1.36]);
    addPart(ship, trackGeo(new THREE.BoxGeometry(0.035, 0.3, 0.46), d), mats.pirateFlagMat, [0, 2.56, -1.26]);
  } else {
    addPirateMast(0.16, 2.42, 1.2, 1.0, true);
    addPirateMast(0.98, 1.78, 0.88, 0.76, false);
  }

  // Stern Jolly Roger Ensign
  addPart(ship, trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 0.74, 6), d), mats.timberDark, [0, 1.66, -1.76], [-0.32, 0, 0]);
  addPart(ship, trackGeo(new THREE.BoxGeometry(0.035, 0.36, 0.56), d), mats.pirateFlagMat, [0, 1.92, -2.05]);

  mergeStaticGroupByMaterial(ship, d);
  return ship;
}

export function buildRiverPorts(
  scene: THREE.Scene,
  streamCurve: THREE.CatmullRomCurve3,
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  useShadows: boolean,
  eraContainers: Record<TownEra, THREE.Object3D[]>,
): BuiltRiverPorts {
  const fishermen: PortFishermanAnim[] = [];
  const vessels: RiverVesselAnim[] = [];
  const cranes: PortCraneAnim[] = [];

  // Anchor Grand Coastal Sea Harbor along the southeast seawall (~x=15.8, z=12.2)
  const portT = 0.695;
  const pt = streamCurve.getPointAt(portT);
  const tan = streamCurve.getTangentAt(portT).normalize();
  const landNx = tan.z;
  const landNz = -tan.x;
  const waterNx = -landNx;
  const waterNz = -landNz;
  const quayAngle = Math.atan2(waterNx, waterNz); // local +Z faces open sea, +X runs along shore

  const quayX = pt.x + landNx * 2.48;
  const quayZ = pt.z + landNz * 2.48;

  // Dredged Deep-Sea Harbor Basin overlay ensuring crisp water depth around piers
  const coveWater = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(5.6, 32), d), mats.water);
  coveWater.rotation.x = -Math.PI / 2;
  coveWater.position.set(pt.x + waterNx * 1.45, 0.052, pt.z + waterNz * 1.45);
  coveWater.scale.set(1.75, 1.0, 1.28);
  coveWater.rotation.z = Math.atan2(tan.x, tan.z) - Math.PI / 2;
  scene.add(coveWater);

  const attachRoot = (grp: THREE.Group, era: TownEra) => {
    grp.position.set(quayX, 0, quayZ);
    grp.rotation.y = quayAngle;
    grp.visible = era === 'day';
    grp.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = useShadows;
        obj.receiveShadow = useShadows;
      }
    });
    scene.add(grp);
    eraContainers[era].push(grp);
  };

  // =========================================================================
  // GRAND COASTAL SEA PORT: SEAWALL WHARF, DEEP-SEA BREAKWATER, LIGHTHOUSE & BIG SHIPS
  // =========================================================================
  const dayPort = new THREE.Group();

  // Broad cobblestone coastal wharf + long deep-water sea timber pier & breakwater jetty
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(9.4, 0.28, 2.8), d), mats.cobbleStone, [0, 0.14, -0.55]);
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(8.8, 0.14, 1.65), d), mats.timberWarm, [0, 0.3, 1.1]);
  // Twin extended deep-water ocean shipping piers jutting far into the sea (+Z)
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(1.55, 0.14, 3.65), d), mats.timberWarm, [-3.1, 0.3, 3.15]);
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(1.65, 0.14, 3.95), d), mats.timberWarm, [3.25, 0.3, 3.3]);
  // Stone breakwater mole supporting the tall Coastal Lighthouse
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(1.95, 0.44, 1.95), d), mats.darkStone, [3.25, 0.22, 4.75]);

  const pileGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.11, 0.85, 7), d);
  for (const [px, pz] of [
    [-4.1, 0.45],
    [-2.1, 0.45],
    [0, 0.45],
    [2.1, 0.45],
    [4.1, 0.45],
    [-3.7, 2.2],
    [-2.5, 2.2],
    [-3.7, 4.6],
    [-2.5, 4.6],
    [2.6, 2.2],
    [3.9, 2.2],
    [2.6, 3.8],
    [3.9, 3.8],
  ]) {
    addPart(dayPort, pileGeo, mats.timberDark, [px, 0.12, pz]);
  }

  // Grand Harbor Customs House & Maritime Warehouse (west end of seawall apron)
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(3.15, 0.24, 2.05), d), mats.darkStone, [-2.35, 0.38, -0.72]);
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(2.85, 1.52, 1.78), d), mats.warmOchreWall, [-2.35, 1.24, -0.72]);
  addPart(dayPort, trackGeo(new THREE.ConeGeometry(2.1, 1.05, 4), d), mats.terracottaRoof, [-2.35, 2.48, -0.72], [0, Math.PI / 4, 0], [1.28, 1, 0.9]);
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(0.88, 1.08, 0.09), d), mats.timberDark, [-2.35, 0.96, 0.19]);
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(0.38, 0.42, 0.08), d), mats.windowGlow, [-3.15, 1.35, 0.19]);
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(0.38, 0.42, 0.08), d), mats.windowGlow, [-1.55, 1.35, 0.19]);
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(0.12, 0.12, 0.78), d), mats.timberDark, [-2.35, 2.15, 0.36]);

  // Port Master's Shade Gazebo & Maritime Tally Exchange (east end of quay apron)
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.072, 1.35, 6), d);
  for (const [gx, gz] of [
    [1.35, -1.18],
    [2.85, -1.18],
    [1.35, 0.08],
    [2.85, 0.08],
  ]) {
    addPart(dayPort, postGeo, mats.timberDark, [gx, 0.96, gz]);
  }
  addPart(dayPort, trackGeo(new THREE.ConeGeometry(1.38, 0.82, 4), d), mats.slateRoof, [2.1, 1.98, -0.55], [0, Math.PI / 4, 0]);

  // Tall Coastal Sea Lighthouse Beacon Tower on East Stone Mole Head
  addPart(dayPort, trackGeo(new THREE.CylinderGeometry(0.54, 0.72, 0.65, 12), d), mats.darkStone, [3.25, 0.72, 4.75]);
  addPart(dayPort, trackGeo(new THREE.CylinderGeometry(0.42, 0.56, 2.65, 12), d), mats.plasterWall, [3.25, 2.25, 4.75]);
  addPart(dayPort, trackGeo(new THREE.CylinderGeometry(0.52, 0.5, 0.24, 12), d), mats.terracottaRoof, [3.25, 1.85, 4.75]);
  addPart(dayPort, trackGeo(new THREE.CylinderGeometry(0.58, 0.52, 0.18, 12), d), mats.darkStone, [3.25, 3.62, 4.75]);
  addPart(dayPort, trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.48, 10), d), mats.windowGlow, [3.25, 3.92, 4.75]);
  addPart(dayPort, trackGeo(new THREE.ConeGeometry(0.54, 0.62, 12), d), mats.terracottaRoof, [3.25, 4.44, 4.75]);
  addPart(dayPort, trackGeo(new THREE.CylinderGeometry(0.03, 0.04, 0.45, 6), d), mats.brass, [3.25, 4.86, 4.75]);

  // Heavy Mooring Bollards, Pier Lanterns & Sea Cargo Stacks
  const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.1, 0.38, 8), d);
  for (const [bx, bz] of [
    [-3.7, 1.65],
    [-1.8, 1.65],
    [0.2, 1.65],
    [2.1, 1.65],
    [-3.65, 4.4],
    [2.65, 4.4],
  ]) {
    addPart(dayPort, bollardGeo, mats.castIron, [bx, 0.48, bz]);
  }
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(0.52, 0.42, 0.52), d), mats.timberWarm, [-0.15, 0.52, 0.52], [0, 0.18, 0]);
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(0.44, 0.38, 0.44), d), mats.timberDark, [0.42, 0.5, 0.44], [0, -0.25, 0]);
  addPart(dayPort, trackGeo(new THREE.CylinderGeometry(0.2, 0.18, 0.44, 8), d), mats.timberDark, [1.55, 0.54, 0.62]);
  addPart(dayPort, trackGeo(new THREE.CylinderGeometry(0.2, 0.18, 0.44, 8), d), mats.timberWarm, [1.96, 0.54, 0.68]);
  addPart(dayPort, trackGeo(new THREE.SphereGeometry(0.24, 8, 6), d), mats.thatchRoof, [-0.72, 0.46, 0.92], [0, 0, 0], [1.2, 0.85, 1.0]);

  for (const [lx, lz] of [
    [-2.5, 1.62],
    [0.95, 1.62],
    [-2.5, 4.25],
  ]) {
    addPart(dayPort, trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 1.38, 6), d), mats.timberDark, [lx, 0.98, lz]);
    addPart(dayPort, trackGeo(new THREE.OctahedronGeometry(0.115, 0), d), mats.windowGlow, [lx, 1.74, lz]);
  }

  // Merge all static quay masonry, customs house, gazebo, lighthouse, bollards, crates & lanterns
  mergeStaticGroupByMaterial(dayPort, d);

  // Twin Working Pivoting Harbor Cargo Cranes
  const addHarborCrane = (cx: number, cz: number, phase: number) => {
    const craneBase = new THREE.Group();
    craneBase.position.set(cx, 0.36, cz);
    addPart(craneBase, trackGeo(new THREE.CylinderGeometry(0.36, 0.46, 0.36, 8), d), mats.darkStone, [0, 0.18, 0]);
    const cranePivot = new THREE.Group();
    cranePivot.position.set(0, 0.36, 0);
    addPart(cranePivot, trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 2.25, 8), d), mats.timberDark, [0, 1.12, 0]);
    addPart(cranePivot, trackGeo(new THREE.BoxGeometry(0.16, 0.16, 2.1), d), mats.timberWarm, [0, 2.38, 0.82], [-0.32, 0, 0]);
    addPart(cranePivot, trackGeo(new THREE.BoxGeometry(0.11, 0.11, 1.32), d), mats.timberDark, [0, 1.56, 0.52], [-0.72, 0, 0]);
    const craneHoist = new THREE.Group();
    craneHoist.position.set(0, 2.02, 1.62);
    addPart(craneHoist, trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 1.2, 5), d), mats.castIron, [0, 0.35, 0]);
    addPart(craneHoist, trackGeo(new THREE.BoxGeometry(0.48, 0.42, 0.48), d), mats.timberWarm, [0, -0.34, 0]);
    addPart(craneHoist, trackGeo(new THREE.BoxGeometry(0.5, 0.07, 0.5), d), mats.brass, [0, -0.34, 0]);
    cranePivot.add(craneHoist);
    craneBase.add(cranePivot);
    dayPort.add(craneBase);
    cranes.push({ era: 'day', pivot: cranePivot, hoist: craneHoist, phase });
  };
  addHarborCrane(-1.35, 1.48, 0.4);
  addHarborCrane(1.45, 1.48, 2.1);

  // Dockworkers & Sea Anglers on Wharf
  const rodFisher = buildArticulatedFisherman(
    mats,
    d,
    { jacket: mats.walkerJacket, pants: mats.walkerPants, hatMat: mats.thatchRoof, hasHat: true },
    true,
  );
  rodFisher.root.position.set(-3.1, 0.36, 4.78);
  const rodProp = new THREE.Group();
  rodProp.position.set(0.2, 0.3, 0.2);
  addPart(rodProp, trackGeo(new THREE.CylinderGeometry(0.012, 0.022, 1.55, 5), d), mats.timberWarm, [0, 0.42, 0.48], [0.82, 0, 0]);
  rodFisher.torso.add(rodProp);
  dayPort.add(rodFisher.root);
  fishermen.push({ era: 'day', kind: 'rod', ...rodFisher, prop: rodProp, phase: 0.3 });

  const craneOperator = buildArticulatedFisherman(
    mats,
    d,
    { jacket: mats.warmOchreWall, pants: mats.walkerPants, hatMat: mats.thatchRoof, hasHat: true },
    false,
  );
  craneOperator.root.position.set(-0.48, 0.36, 1.28);
  craneOperator.root.rotation.y = -0.5;
  dayPort.add(craneOperator.root);
  fishermen.push({ era: 'day', kind: 'sort', ...craneOperator, phase: 1.8 });

  const cargoLoader = buildArticulatedFisherman(
    mats,
    d,
    { jacket: mats.terracottaRoof, pants: mats.walkerPants, hasHat: false },
    false,
  );
  cargoLoader.root.position.set(1.05, 0.36, 0.92);
  cargoLoader.root.rotation.y = 0.65;
  dayPort.add(cargoLoader.root);
  fishermen.push({ era: 'day', kind: 'net', ...cargoLoader, phase: 3.1 });

  const dockTally = buildArticulatedFisherman(
    mats,
    d,
    { jacket: mats.brass, pants: mats.walkerPants, hatMat: mats.sailCanvas, hasHat: true },
    false,
  );
  dockTally.root.position.set(2.1, 0.36, -0.35);
  dockTally.root.rotation.y = -0.2;
  dayPort.add(dockTally.root);
  fishermen.push({ era: 'day', kind: 'sort', ...dockTally, phase: 4.2 });

  // Giant Moored Ocean Trading Galleon berthed at the deep-water outer wharf
  const mooredGalleon = buildTradingShip(mats, d, 'galleon', 1.05);
  mooredGalleon.root.position.set(-0.05, 0.055, 3.65);
  mooredGalleon.root.rotation.y = Math.PI / 2 - 0.06;
  dayPort.add(mooredGalleon.root);
  vessels.push({
    era: 'day',
    root: mooredGalleon.root,
    t: portT,
    tMin: portT,
    tMax: portT,
    speed: 0,
    direction: 1,
    lateralOffset: 0,
    phase: 0.6,
    isBobbingOnly: true,
  });

  // Helper transforming dock local (lx, lz) into exact world coordinates
  const cosQ = Math.cos(quayAngle);
  const sinQ = Math.sin(quayAngle);
  const quayToWorld = (lx: number, lz: number): THREE.Vector3 =>
    new THREE.Vector3(quayX + lx * cosQ + lz * sinQ, 0.055, quayZ - lx * sinQ + lz * cosQ);

  // Mainland Ferry Boarding Apron + Waiting Crowd on West Wharf Quay
  const ferrySlipWall = new THREE.Group();
  addPart(ferrySlipWall, trackGeo(new THREE.BoxGeometry(2.5, 0.22, 1.5), d), mats.timberWarm, [-5.65, 0.26, 0.85]);
  addPart(ferrySlipWall, trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.75, 6), d), mats.timberDark, [-6.5, 0.45, 1.35]);
  addPart(ferrySlipWall, trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.75, 6), d), mats.timberDark, [-4.8, 0.45, 1.35]);
  mergeStaticGroupByMaterial(ferrySlipWall, d);
  dayPort.add(ferrySlipWall);

  const mainlandPassengers = new THREE.Group();
  mainlandPassengers.position.set(-5.65, 0.37, 1.05);
  [
    [-0.45, 0.08, mats.terracottaRoof],
    [0.05, -0.04, mats.walkerJacket],
    [0.52, 0.1, mats.navySailAccent],
  ].forEach(([px, pz, mat], i) => {
    const p = buildArticulatedFisherman(mats, d, {
      jacket: mat as THREE.Material,
      pants: mats.walkerPants,
      hatMat: mats.thatchRoof,
      hasHat: i !== 1,
    });
    p.root.position.set(px as number, 0, pz as number);
    mainlandPassengers.add(p.root);
  });
  mergeStaticGroupByMaterial(mainlandPassengers, d);
  dayPort.add(mainlandPassengers);

  // Pirate Harbor Occupation Overlay (Jolly Rogers, rum casks, treasure chests & pier skull torches)
  const piratePortGroup = new THREE.Group();
  piratePortGroup.visible = false;
  const addPortJollyFlag = (px: number, py: number, pz: number, sc = 1) => {
    addPart(piratePortGroup, trackGeo(new THREE.CylinderGeometry(0.032 * sc, 0.04 * sc, 1.15 * sc, 6), d), mats.pirateHull, [px, py + 0.58 * sc, pz]);
    addPart(piratePortGroup, trackGeo(new THREE.BoxGeometry(0.04 * sc, 0.46 * sc, 0.68 * sc), d), mats.pirateFlagMat, [px, py + 0.96 * sc, pz + 0.34 * sc]);
    addPart(piratePortGroup, trackGeo(new THREE.SphereGeometry(0.075 * sc, 6, 6), d), mats.sailCanvas, [px, py + 1.18 * sc, pz]);
  };
  addPortJollyFlag(-2.35, 2.95, -0.72, 1.25); // Customs House peak
  addPortJollyFlag(3.25, 4.7, 4.75, 1.15);   // Sea Lighthouse top
  addPortJollyFlag(-3.1, 0.36, 4.7, 0.95);   // West Pier head
  // Stacked pirate rum barrels & overflowing gold chests on wharf
  addPart(piratePortGroup, trackGeo(new THREE.BoxGeometry(0.62, 0.34, 0.42), d), mats.pirateHull, [0.65, 0.54, 1.05], [0, 0.35, 0]);
  addPart(piratePortGroup, trackGeo(new THREE.BoxGeometry(0.54, 0.08, 0.34), d), mats.brass, [0.65, 0.72, 1.05], [0, 0.35, 0]);
  addPart(piratePortGroup, trackGeo(new THREE.CylinderGeometry(0.22, 0.2, 0.48, 8), d), mats.pirateCrimson, [-1.55, 0.6, 0.65]);
  addPart(piratePortGroup, trackGeo(new THREE.CylinderGeometry(0.22, 0.2, 0.48, 8), d), mats.pirateHull, [-1.15, 0.6, 0.85]);
  mergeStaticGroupByMaterial(piratePortGroup, d);
  dayPort.add(piratePortGroup);

  attachRoot(dayPort, 'day');

  // Southern Harbor Island Ferry Landing Pier (x=7.8, z=20.9 facing mainland harbor sound)
  const islandPierGroup = new THREE.Group();
  islandPierGroup.position.set(7.8, 0, 21.0);
  addPart(islandPierGroup, trackGeo(new THREE.BoxGeometry(2.1, 0.24, 2.2), d), mats.cobbleStone, [0, 0.14, -0.4]);
  addPart(islandPierGroup, trackGeo(new THREE.BoxGeometry(1.75, 0.14, 1.95), d), mats.timberWarm, [0, 0.28, -1.65]);
  addPart(islandPierGroup, trackGeo(new THREE.CylinderGeometry(0.085, 0.1, 0.8, 7), d), mats.timberDark, [-0.72, 0.18, -2.35]);
  addPart(islandPierGroup, trackGeo(new THREE.CylinderGeometry(0.085, 0.1, 0.8, 7), d), mats.timberDark, [0.72, 0.18, -2.35]);
  addPart(islandPierGroup, trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 1.25, 6), d), mats.timberDark, [0.72, 0.86, -2.35]);
  addPart(islandPierGroup, trackGeo(new THREE.OctahedronGeometry(0.11, 0), d), mats.windowGlow, [0.72, 1.54, -2.35]);
  addPart(islandPierGroup, trackGeo(new THREE.BoxGeometry(0.55, 0.2, 0.35), d), mats.timberWarm, [-0.5, 0.44, -0.6]);

  const islandPassengers = new THREE.Group();
  islandPassengers.position.set(0, 0.35, -1.45);
  islandPassengers.visible = false; // starts ashore on mainland until first ferry crosses
  [
    [-0.36, 0.12, mats.brass],
    [0.14, -0.08, mats.terracottaRoof],
    [0.48, 0.18, mats.modernPoleGreen],
  ].forEach(([px, pz, mat], i) => {
    const p = buildArticulatedFisherman(mats, d, {
      jacket: mat as THREE.Material,
      pants: mats.walkerPants,
      hatMat: mats.sailCanvas,
      hasHat: i % 2 === 0,
    });
    p.root.position.set(px as number, 0, pz as number);
    p.root.rotation.y = Math.PI;
    islandPassengers.add(p.root);
  });
  mergeStaticGroupByMaterial(islandPassengers, d);
  islandPierGroup.add(islandPassengers);
  mergeStaticGroupByMaterial(islandPierGroup, d, { skipObjects: new Set([islandPassengers]) });
  islandPierGroup.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = useShadows;
      o.receiveShadow = useShadows;
    }
  });
  scene.add(islandPierGroup);
  eraContainers.day.push(islandPierGroup);

  // Channel Navigation Buoys & Crab-Trap Fishing Buoy
  const channelBuoys: { root: THREE.Group; phase: number }[] = [];
  const buoySpecs: [number, number, THREE.Material, number][] = [
    [22.4, 15.8, mats.terracottaRoof, 0.0],   // Port-hand channel fairway buoy outside Lighthouse
    [23.8, 18.6, mats.modernPoleGreen, 1.3],  // Starboard-hand fairway buoy
    [27.8, 17.0, mats.brass, 2.4],            // Outer Pilot Rendezvous Station Buoy
    [10.8, 17.2, mats.terracottaRoof, 3.6],   // Harbor Trap Skiff crab/net buoy
  ];
  buoySpecs.forEach(([bx, bz, topMat, phase]) => {
    const buoy = new THREE.Group();
    buoy.position.set(bx, 0.05, bz);
    addPart(buoy, trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 10), d), mats.timberDark, [0, 0.06, 0]);
    addPart(buoy, trackGeo(new THREE.ConeGeometry(0.16, 0.42, 8), d), topMat, [0, 0.32, 0]);
    addPart(buoy, trackGeo(new THREE.OctahedronGeometry(0.075, 0), d), mats.windowGlow, [0, 0.56, 0]);
    mergeStaticGroupByMaterial(buoy, d);
    scene.add(buoy);
    eraContainers.day.push(buoy);
    channelBuoys.push({ root: buoy, phase });
  });

  // =========================================================================
  // PURPOSEFUL MARITIME FLEET: CARGO, PILOT GUIDE, FISHING, PASSENGER FERRY, NAVY
  // =========================================================================

  // 1. Purposeful Harbor Cargo Merchant Cog (inbound horizon -> Pilot escort -> Crane Berth unload/load -> outbound)
  const cargoBerthPos = quayToWorld(-0.05, 3.35);
  const cargoBerthYaw = quayAngle + Math.PI / 2;
  const pilotMeetPos = new THREE.Vector3(27.2, 0.055, 17.0);
  const cargoInboundCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(46.0, 0.055, 13.8),
    new THREE.Vector3(36.5, 0.055, 15.5),
    pilotMeetPos.clone(),
    new THREE.Vector3(22.2, 0.055, 17.0),
    cargoBerthPos.clone(),
  ]);
  const cargoOutboundCurve = new THREE.CatmullRomCurve3([
    cargoBerthPos.clone(),
    quayToWorld(4.8, 6.2),
    new THREE.Vector3(25.2, 0.055, 18.2),
    new THREE.Vector3(35.0, 0.055, 17.2),
    new THREE.Vector3(46.0, 0.055, 14.2),
  ]);

  const builtCargoShip = buildTradingShip(mats, d, 'merchant_cog', 1.02, true);
  builtCargoShip.root.visible = true;
  builtCargoShip.root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = useShadows;
  });
  builtCargoShip.root.position.copy(cargoInboundCurve.getPointAt(0.45));
  scene.add(builtCargoShip.root);
  eraContainers.day.push(builtCargoShip.root);
  const cargoAnim: RiverVesselAnim = {
    era: 'day',
    root: builtCargoShip.root,
    t: 0.45,
    tMin: 0,
    tMax: 1,
    speed: 0.036,
    direction: 1,
    lateralOffset: 0,
    phase: 0.6,
    overrideControl: true,
    customCurve: cargoInboundCurve,
  };
  vessels.push(cargoAnim);

  // 2. Ocean Trade Galleon cruising Deep Southern Shipping Horizon (carrying export crates)
  const southHorizonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-36, 0.055, 42.5),
    new THREE.Vector3(-16, 0.055, 45.8),
    new THREE.Vector3(4, 0.055, 47.0),
    new THREE.Vector3(24, 0.055, 45.4),
    new THREE.Vector3(42, 0.055, 42.2),
  ]);
  const southHorizonShip = buildTradingShip(mats, d, 'galleon', 1.15, false);
  southHorizonShip.root.visible = true;
  southHorizonShip.root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = useShadows;
  });
  scene.add(southHorizonShip.root);
  eraContainers.day.push(southHorizonShip.root);
  vessels.push({
    era: 'day',
    root: southHorizonShip.root,
    t: 0.38,
    tMin: 0.04,
    tMax: 0.96,
    speed: 0.011,
    direction: 1,
    lateralOffset: 0,
    phase: 2.1,
    customCurve: southHorizonCurve,
  });

  // 3. Port Pilot Guide Cutter ("the one guiding port should guide port")
  const pilotStationPos = new THREE.Vector3(24.0, 0.055, 16.4);
  const pilotPatrolCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(22.6, 0.055, 16.8),
    new THREE.Vector3(26.2, 0.055, 16.0),
    new THREE.Vector3(28.5, 0.055, 18.0),
    new THREE.Vector3(24.8, 0.055, 19.2),
    new THREE.Vector3(21.4, 0.055, 18.2),
  ], true);
  const pilotBuilt = buildPilotGuideVessel(mats, d);
  pilotBuilt.root.position.copy(pilotStationPos);
  pilotBuilt.root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = useShadows;
  });
  scene.add(pilotBuilt.root);
  eraContainers.day.push(pilotBuilt.root);
  const pilotAnim: RiverVesselAnim = {
    era: 'day',
    root: pilotBuilt.root,
    t: 0,
    tMin: 0,
    tMax: 1,
    speed: 0,
    direction: 1,
    lateralOffset: 0,
    phase: 0.3,
    overrideControl: true,
    customCurve: pilotPatrolCurve,
  };
  vessels.push(pilotAnim);

  // 4. Offshore Fishing Trawler ("the one fishing should fish")
  const fishingBerthPos = quayToWorld(-4.6, 4.15);
  const fishingBerthYaw = quayAngle - Math.PI / 2;
  const fishingBuilt = buildFishingTrawler(mats, d);
  fishingBuilt.root.position.copy(fishingBerthPos);
  fishingBuilt.root.rotation.y = fishingBerthYaw;
  fishingBuilt.root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = useShadows;
  });
  scene.add(fishingBuilt.root);
  eraContainers.day.push(fishingBuilt.root);

  const netRippleMat = new THREE.MeshBasicMaterial({
    color: 0xe3f6ff,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mats.materials.push(netRippleMat);
  const netRippleGeo = trackGeo(new THREE.RingGeometry(0.42, 0.72, 18), d);
  netRippleGeo.rotateX(-Math.PI / 2);
  const netRippleRing = new THREE.Mesh(netRippleGeo, netRippleMat);
  netRippleRing.visible = false;
  scene.add(netRippleRing);
  eraContainers.day.push(netRippleRing);

  const fishingAnim: RiverVesselAnim = {
    era: 'day',
    root: fishingBuilt.root,
    t: 0,
    tMin: 0,
    tMax: 1,
    speed: 0,
    direction: 1,
    lateralOffset: 0,
    phase: 1.4,
    overrideControl: true,
  };
  vessels.push(fishingAnim);

  // 5. Harbor Crab-Trap Rowing Skiff (rows purposefully to buoy #4 & hauls traps)
  const harborCanoe = buildWoodenCanoe(mats, d, true);
  const skiffDockPos = quayToWorld(-6.8, 4.2);
  const skiffBuoyPos = new THREE.Vector3(10.8, 0.055, 17.2);
  harborCanoe.root.position.copy(skiffDockPos);
  harborCanoe.root.visible = true;
  harborCanoe.root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = useShadows;
  });
  scene.add(harborCanoe.root);
  eraContainers.day.push(harborCanoe.root);
  const skiffAnim: RiverVesselAnim = {
    era: 'day',
    root: harborCanoe.root,
    t: 0.15,
    tMin: 0,
    tMax: 1,
    speed: 0.11,
    direction: 1,
    lateralOffset: 0,
    phase: 1.5,
    overrideControl: true,
    paddler: harborCanoe.paddler,
  };
  vessels.push(skiffAnim);

  // 6. Coastal Passenger Ferry Liner ("the one carrying people should do so with purpose")
  const mainlandDockPos = quayToWorld(-5.65, 2.55);
  const mainlandDockYaw = quayAngle + Math.PI / 2;
  const islandDockPos = new THREE.Vector3(7.8, 0.055, 18.45);
  const islandDockYaw = -Math.PI / 2;
  const ferryMainlandToIslandCurve = new THREE.CatmullRomCurve3([
    mainlandDockPos.clone(),
    quayToWorld(-5.2, 4.8),
    new THREE.Vector3(9.4, 0.055, 17.6),
    islandDockPos.clone(),
  ]);
  const ferryIslandToMainlandCurve = new THREE.CatmullRomCurve3([
    islandDockPos.clone(),
    new THREE.Vector3(9.0, 0.055, 17.2),
    quayToWorld(-5.0, 4.4),
    mainlandDockPos.clone(),
  ]);

  const ferryBuilt = buildPassengerFerry(mats, d);
  ferryBuilt.root.position.copy(mainlandDockPos);
  ferryBuilt.root.rotation.y = mainlandDockYaw;
  ferryBuilt.root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = useShadows;
  });
  scene.add(ferryBuilt.root);
  eraContainers.day.push(ferryBuilt.root);
  const ferryAnim: RiverVesselAnim = {
    era: 'day',
    root: ferryBuilt.root,
    t: 0,
    tMin: 0,
    tMax: 1,
    speed: 0.16,
    direction: 1,
    lateralOffset: 0,
    phase: 2.2,
    overrideControl: true,
    customCurve: ferryMainlandToIslandCurve,
  };
  vessels.push(ferryAnim);

  // 7. Royal Navy Fleet (clear of bridge & shores; rallies for wide Open-Sea battles)
  const navyFlagshipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-34.0, 0.055, 34.0),
    new THREE.Vector3(-22.0, 0.055, 39.2),
    new THREE.Vector3(2.0, 0.055, 41.2),
    new THREE.Vector3(24.0, 0.055, 38.4),
    new THREE.Vector3(38.0, 0.055, 29.0),
    new THREE.Vector3(34.5, 0.055, 18.0),
  ]);
  const navyFlagship = buildNavyWarship(mats, d, 'man_of_war', 1.16);
  navyFlagship.visible = true;
  navyFlagship.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = useShadows;
  });
  scene.add(navyFlagship);
  eraContainers.day.push(navyFlagship);
  const flagshipAnim: RiverVesselAnim = {
    era: 'day',
    root: navyFlagship,
    t: 0.36,
    tMin: 0.04,
    tMax: 0.96,
    speed: 0.011,
    direction: 1,
    lateralOffset: 0,
    phase: 1.3,
    customCurve: navyFlagshipCurve,
  };
  vessels.push(flagshipAnim);

  const navyEscortCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-38.0, 0.055, 24.5),
    new THREE.Vector3(-28.0, 0.055, 23.2),
    new THREE.Vector3(-16.0, 0.055, 21.8),
    new THREE.Vector3(-8.5, 0.055, 20.6),
  ]);
  const navyEscort = buildNavyWarship(mats, d, 'frigate', 1.04);
  navyEscort.visible = true;
  navyEscort.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = useShadows;
  });
  scene.add(navyEscort);
  eraContainers.day.push(navyEscort);
  const escortAnim: RiverVesselAnim = {
    era: 'day',
    root: navyEscort,
    t: 0.62,
    tMin: 0.05,
    tMax: 0.95,
    speed: 0.015,
    direction: -1,
    lateralOffset: 0,
    phase: 2.9,
    customCurve: navyEscortCurve,
  };
  vessels.push(escortAnim);

  // Navy Guard Frigate standing watch off Harbor Approach East
  const navyGuardShip = buildNavyWarship(mats, d, 'frigate', 1.0);
  navyGuardShip.position.set(17.5, 0.055, 19.6);
  navyGuardShip.rotation.y = Math.PI * 0.65;
  navyGuardShip.visible = true;
  navyGuardShip.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = useShadows;
  });
  scene.add(navyGuardShip);
  eraContainers.day.push(navyGuardShip);
  const guardAnim: RiverVesselAnim = {
    era: 'day',
    root: navyGuardShip,
    t: 0.5,
    tMin: 0.5,
    tMax: 0.5,
    speed: 0,
    direction: 1,
    lateralOffset: 0,
    phase: 0.4,
    isBobbingOnly: true,
  };
  vessels.push(guardAnim);

  return {
    fishermen,
    vessels,
    cranes,
    piratePortGroup,
    channelBuoys,
    missions: {
      cargo: {
        vessel: cargoAnim,
        deckCargo: builtCargoShip.deckCargo!,
        inboundCurve: cargoInboundCurve,
        outboundCurve: cargoOutboundCurve,
        berthPos: cargoBerthPos,
        berthYaw: cargoBerthYaw,
        pilotMeetPos,
        stage: 'inbound_horizon',
        stageTimer: 0,
      },
      fishing: {
        vessel: fishingAnim,
        trawlBoom: fishingBuilt.trawlBoom,
        catchPile: fishingBuilt.catchPile,
        rippleRing: netRippleRing,
        fishermen: fishingBuilt.fishermen,
        groundsPoints: [
          new THREE.Vector3(28.5, 0.055, 19.2),
          new THREE.Vector3(33.2, 0.055, 24.4),
        ],
        channelWaypoints: [quayToWorld(-4.2, 6.2), new THREE.Vector3(24.0, 0.055, 17.6)],
        berthPos: fishingBerthPos,
        berthYaw: fishingBerthYaw,
        stage: 'sailing_out',
        stageTimer: 0,
        groundIdx: 0,
        catchRatio: 0.15,
        x: fishingBerthPos.x,
        z: fishingBerthPos.z,
        yaw: fishingBerthYaw,
      },
      ferry: {
        vessel: ferryAnim,
        onboardPassengers: ferryBuilt.onboardPassengers,
        mainlandPassengers,
        islandPassengers,
        mainlandToIslandCurve: ferryMainlandToIslandCurve,
        islandToMainlandCurve: ferryIslandToMainlandCurve,
        mainlandDockPos,
        mainlandDockYaw,
        islandDockPos,
        islandDockYaw,
        stage: 'docked_mainland',
        stageTimer: 1.5,
      },
      pilot: {
        vessel: pilotAnim,
        beamMesh: pilotBuilt.beamMesh,
        beaconMesh: pilotBuilt.beaconMesh,
        pilotActor: pilotBuilt.pilotActor,
        stationPos: pilotStationPos,
        patrolCurve: pilotPatrolCurve,
        stage: 'patrol_channel',
        patrolT: 0.0,
        x: pilotStationPos.x,
        z: pilotStationPos.z,
        yaw: Math.PI * 0.4,
      },
      skiff: {
        vessel: skiffAnim,
        trapBuoyPos: skiffBuoyPos,
        dockPos: skiffDockPos,
        stage: 'rowing_out',
        stageTimer: 0,
      },
    },
    royalNavyVessels: {
      flagship: flagshipAnim,
      escort: escortAnim,
      guard: guardAnim,
    },
  };
}
