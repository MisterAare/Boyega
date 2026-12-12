import * as THREE from 'three';
import { TownEra } from '../data/villageData';
import { VillageMaterials } from './materials';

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
  paddler?: PortFishermanAnim;
}

export interface PortCraneAnim {
  era: TownEra;
  pivot: THREE.Group;
  hoist: THREE.Group;
  phase: number;
}

export interface BuiltRiverPorts {
  fishermen: PortFishermanAnim[];
  vessels: RiverVesselAnim[];
  cranes: PortCraneAnim[];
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

  // Legs (standing or seated on dock edge/canoe bench)
  const legGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.36, 0.11), d);
  if (seated) {
    addPart(root, legGeo, style.pants, [-0.08, 0.16, 0.16], [1.2, 0, 0]);
    addPart(root, legGeo, style.pants, [0.08, 0.16, 0.16], [1.2, 0, 0]);
  } else {
    addPart(root, legGeo, style.pants, [-0.08, 0.22, 0]);
    addPart(root, legGeo, style.pants, [0.08, 0.22, 0]);
  }

  // Torso jacket
  addPart(torso, trackGeo(new THREE.BoxGeometry(0.32, 0.4, 0.2), d), style.jacket, [0, 0.2, 0]);

  // Head & straw/cap hat
  addPart(torso, trackGeo(new THREE.SphereGeometry(0.12, 10, 8), d), mats.skin, [0, 0.52, 0]);
  if (style.hasHat && style.hatMat) {
    addPart(torso, trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.03, 10), d), style.hatMat, [0, 0.59, 0]);
    addPart(torso, trackGeo(new THREE.ConeGeometry(0.15, 0.14, 10), d), style.hatMat, [0, 0.67, 0]);
  } else {
    addPart(
      torso,
      trackGeo(new THREE.SphereGeometry(0.128, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), d),
      mats.walkerHair,
      [0, 0.53, 0],
    );
  }

  const armGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.3, 0.09), d);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.21, 0.36, 0);
  addPart(leftArm, armGeo, style.jacket, [0, -0.13, 0]);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.21, 0.36, 0);
  addPart(rightArm, armGeo, style.jacket, [0, -0.13, 0]);
  torso.add(rightArm);

  return { root, torso, leftArm, rightArm };
}

function buildWoodenCanoe(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  withPaddler: boolean,
): { root: THREE.Group; paddler?: PortFishermanAnim } {
  const root = new THREE.Group();

  // Tapered dugout wooden canoe hull (composite sculpted multi-segment timber hull)
  addPart(root, trackGeo(new THREE.BoxGeometry(0.46, 0.18, 1.38), d), mats.timberWarm, [0, 0.1, 0]);
  addPart(root, trackGeo(new THREE.ConeGeometry(0.25, 0.56, 6), d), mats.timberWarm, [0, 0.11, 0.96], [Math.PI / 2, 0, 0], [1, 1, 0.68]);
  addPart(root, trackGeo(new THREE.ConeGeometry(0.25, 0.56, 6), d), mats.timberWarm, [0, 0.11, -0.96], [-Math.PI / 2, 0, 0], [1, 1, 0.68]);
  // Darkened gunwale trim & cross thwarts
  addPart(root, trackGeo(new THREE.BoxGeometry(0.38, 0.04, 1.34), d), mats.timberDark, [0, 0.2, 0]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.42, 0.05, 0.16), d), mats.timberDark, [0, 0.18, -0.15]);
  // Catch basket in bow
  addPart(root, trackGeo(new THREE.CylinderGeometry(0.13, 0.1, 0.16, 8), d), mats.thatchRoof, [0, 0.24, 0.38]);
  addPart(root, trackGeo(new THREE.SphereGeometry(0.055, 6, 6), d), mats.fishSilver, [0.03, 0.33, 0.38]);

  let paddler: PortFishermanAnim | undefined;
  if (withPaddler) {
    const f = buildArticulatedFisherman(
      mats,
      d,
      { jacket: mats.warmOchreWall, pants: mats.walkerPants, hatMat: mats.thatchRoof, hasHat: true },
      true,
    );
    f.root.position.set(0, 0.08, -0.15);
    root.add(f.root);

    // Wooden oar held cleanly by paddler arms
    const oarGroup = new THREE.Group();
    oarGroup.position.set(0.22, 0.28, 0.14);
    addPart(oarGroup, trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 1.05, 6), d), mats.timberDark, [0, -0.08, 0.05], [0.42, 0, -0.2]);
    addPart(oarGroup, trackGeo(new THREE.BoxGeometry(0.11, 0.26, 0.02), d), mats.timberWarm, [0.08, -0.52, -0.16], [0.42, 0, -0.2]);
    f.torso.add(oarGroup);

    paddler = {
      era: 'day',
      kind: 'paddle',
      torso: f.torso,
      leftArm: f.leftArm,
      rightArm: f.rightArm,
      prop: oarGroup,
      phase: Math.random() * 6,
    };
  }

  return { root, paddler };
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

  // Exact river quay anchor along eastern reach (clear of bridges & all stop huts)
  const portT = 0.7;
  const pt = streamCurve.getPointAt(portT);
  const tan = streamCurve.getTangentAt(portT).normalize();
  // North bank (town-side) normal & water-side normal
  const landNx = tan.z;
  const landNz = -tan.x;
  const waterNx = -landNx;
  const waterNz = -landNz;
  const quayAngle = Math.atan2(waterNx, waterNz); // local +Z points out over water, +X runs downstream

  const quayX = pt.x + landNx * 1.48;
  const quayZ = pt.z + landNz * 1.48;

  // Gentle harbor lagoon cove extension in water right beside the dock so ships/canoes sit cleanly in water
  const coveWater = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(2.55, 24), d), mats.water);
  coveWater.rotation.x = -Math.PI / 2;
  coveWater.position.set(pt.x + waterNx * 0.32, 0.051, pt.z + waterNz * 0.32);
  coveWater.scale.set(1.65, 1.0, 1.05);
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
  // 1. DAY VILLAGE: WOODEN RIVER PORT, CANOES & FISHERMEN
  // =========================================================================
  const dayPort = new THREE.Group();
  // Timber dock deck on pilings + protruding fishing jetty
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(3.8, 0.12, 1.65), d), mats.timberWarm, [0, 0.24, 0.35]);
  addPart(dayPort, trackGeo(new THREE.BoxGeometry(1.1, 0.12, 1.55), d), mats.timberWarm, [-1.1, 0.24, 1.5]);
  const pileGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.55, 6), d);
  for (const [px, pz] of [
    [-1.7, -0.3],
    [0, -0.3],
    [1.7, -0.3],
    [-1.7, 1.05],
    [1.7, 1.05],
    [-1.5, 2.15],
    [-0.7, 2.15],
  ]) {
    addPart(dayPort, pileGeo, mats.timberDark, [px, 0.1, pz]);
  }
  // Open thatched fisherman boathouse gazebo on wharf
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 1.15, 6), d);
  for (const [gx, gz] of [
    [0.55, -0.3],
    [1.65, -0.3],
    [0.55, 0.72],
    [1.65, 0.72],
  ]) {
    addPart(dayPort, postGeo, mats.timberDark, [gx, 0.84, gz]);
  }
  addPart(dayPort, trackGeo(new THREE.ConeGeometry(1.05, 0.72, 4), d), mats.thatchRoof, [1.1, 1.72, 0.21], [0, Math.PI / 4, 0]);
  // Timber crates, barrels, drying net rack & fish baskets
  addPart(dayPort, trackGeo(new THREE.CylinderGeometry(0.18, 0.16, 0.36, 8), d), mats.timberDark, [0.85, 0.48, 0.2]);
  addPart(dayPort, trackGeo(new THREE.CylinderGeometry(0.2, 0.16, 0.24, 8), d), mats.thatchRoof, [0.15, 0.42, 0.85]);
  addPart(dayPort, trackGeo(new THREE.SphereGeometry(0.07, 6, 6), d), mats.fishOrange, [0.14, 0.55, 0.85]);
  addPart(dayPort, trackGeo(new THREE.SphereGeometry(0.06, 6, 6), d), mats.fishSilver, [0.22, 0.54, 0.82]);
  addPart(dayPort, trackGeo(new THREE.CylinderGeometry(0.035, 0.045, 1.2, 6), d), mats.timberDark, [1.75, 0.82, 0.98]);
  addPart(dayPort, trackGeo(new THREE.OctahedronGeometry(0.1, 0), d), mats.windowGlow, [1.75, 1.46, 0.98]);

  // Fisherman 1: Seated angler with bamboo fishing rod on end of timber jetty
  const dayRodFisher = buildArticulatedFisherman(
    mats,
    d,
    { jacket: mats.walkerJacket, pants: mats.walkerPants, hatMat: mats.thatchRoof, hasHat: true },
    true,
  );
  dayRodFisher.root.position.set(-1.12, 0.3, 2.08);
  const rodProp = new THREE.Group();
  rodProp.position.set(0.2, 0.3, 0.2);
  addPart(rodProp, trackGeo(new THREE.CylinderGeometry(0.012, 0.022, 1.45, 5), d), mats.timberWarm, [0, 0.4, 0.45], [0.82, 0, 0]);
  dayRodFisher.torso.add(rodProp);
  dayPort.add(dayRodFisher.root);
  fishermen.push({ era: 'day', kind: 'rod', ...dayRodFisher, prop: rodProp, phase: 0.3 });

  // Fisherman 2: Net caster standing on right wharf apron
  const dayNetFisher = buildArticulatedFisherman(
    mats,
    d,
    { jacket: mats.warmOchreWall, pants: mats.walkerPants, hasHat: false },
    false,
  );
  dayNetFisher.root.position.set(1.22, 0.3, 0.98);
  const netMesh = new THREE.Group();
  addPart(netMesh, trackGeo(new THREE.ConeGeometry(0.28, 0.42, 7), d), mats.sailCanvas, [0, -0.02, 0.36], [1.2, 0, 0]);
  dayNetFisher.torso.add(netMesh);
  dayPort.add(dayNetFisher.root);
  fishermen.push({ era: 'day', kind: 'net', ...dayNetFisher, prop: netMesh, phase: 2.0 });

  // Fisherman 3: Catch sorter working by fish baskets & barrels
  const daySortFisher = buildArticulatedFisherman(
    mats,
    d,
    { jacket: mats.plasterWall, pants: mats.walkerPants, hatMat: mats.thatchRoof, hasHat: true },
    false,
  );
  daySortFisher.root.position.set(-0.08, 0.3, 0.48);
  daySortFisher.root.rotation.y = 0.65;
  dayPort.add(daySortFisher.root);
  fishermen.push({ era: 'day', kind: 'sort', ...daySortFisher, phase: 3.7 });

  // Moored wooden dugout canoe bobbing beside jetty
  const mooredCanoe = buildWoodenCanoe(mats, d, false);
  mooredCanoe.root.position.set(0.55, 0.04, 1.92);
  mooredCanoe.root.rotation.y = Math.PI / 2 - 0.12;
  dayPort.add(mooredCanoe.root);

  attachRoot(dayPort, 'day');

  // Cruising Wooden Canoes along East & West river channels (Day Village)
  const eastCanoe = buildWoodenCanoe(mats, d, true);
  eastCanoe.root.visible = true;
  eastCanoe.root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = useShadows;
  });
  scene.add(eastCanoe.root);
  eraContainers.day.push(eastCanoe.root);
  vessels.push({
    era: 'day',
    root: eastCanoe.root,
    t: 0.78,
    tMin: 0.54,
    tMax: 0.94,
    speed: 0.024,
    direction: 1,
    lateralOffset: -0.22,
    phase: 0.5,
    paddler: eastCanoe.paddler,
  });

  const westCanoe = buildWoodenCanoe(mats, d, true);
  westCanoe.root.visible = true;
  westCanoe.root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = useShadows;
  });
  scene.add(westCanoe.root);
  eraContainers.day.push(westCanoe.root);
  vessels.push({
    era: 'day',
    root: westCanoe.root,
    t: 0.24,
    tMin: 0.07,
    tMax: 0.35,
    speed: 0.021,
    direction: -1,
    lateralOffset: 0.2,
    phase: 2.2,
    paddler: westCanoe.paddler,
  });

  return { fishermen, vessels, cranes };
}
