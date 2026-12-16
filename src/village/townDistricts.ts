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

function setShadow(obj: THREE.Object3D, cast: boolean, receive: boolean) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

export interface ExclusionZone {
  x: number;
  z: number;
  radius: number;
}

export interface AnimatedTownNpc {
  kind:
    | 'merchant'
    | 'villager'
    | 'performer'
    | 'smith'
    | 'soldier_spar'
    | 'guard'
    | 'patrol'
    | 'walker'
    | 'hunter';
  root: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  phase: number;
  waypoints?: [number, number][];
  wpIdx?: number;
  speed?: number;
}

export interface ArticulatedHorseRig {
  root: THREE.Group;
  neckPivot: THREE.Group;
  tailPivot: THREE.Group;
  legs: THREE.Group[];
}

export interface AnimatedCarriage {
  root: THREE.Group;
  wheels: { mesh: THREE.Group; radius: number }[];
  horses: ArticulatedHorseRig[];
  waypoints: [number, number][];
  wpIdx: number;
  speed: number;
  phase: number;
}

export interface BuiltTownDistricts {
  npcs: AnimatedTownNpc[];
  carriages: AnimatedCarriage[];
  exclusionZones: ExclusionZone[];
  extraRoadSegments: [number, number, number, number][];
  pirateTownGroup: THREE.Group;
  royalGuardObjects: THREE.Object3D[];
}

interface PersonOutfit {
  tunic: THREE.Material;
  pants: THREE.Material;
  hat?: THREE.Material;
  helmet?: boolean;
  shield?: boolean;
  spear?: boolean;
  hammer?: boolean;
  basket?: boolean;
  lute?: boolean;
  bow?: boolean;
}

function buildTownPerson(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  outfit: PersonOutfit,
  seated = false,
): {
  root: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
} {
  const root = new THREE.Group();
  const thighGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.044, 0.19, 8), d);
  const shinGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.036, 0.14, 8), d);
  const bootFootGeo = trackGeo(new THREE.CapsuleGeometry(0.038, 0.08, 4, 6), d);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.08, seated ? 0.2 : 0.35, 0);
  if (seated) {
    addPart(leftLeg, thighGeo, outfit.pants, [0, -0.02, 0.09], [Math.PI / 2, 0, 0]);
    addPart(leftLeg, shinGeo, outfit.pants, [0, -0.1, 0.17]);
    addPart(leftLeg, bootFootGeo, mats.walkerBoots, [0, -0.17, 0.2], [Math.PI / 2, 0, 0]);
  } else {
    addPart(leftLeg, thighGeo, outfit.pants, [0, -0.09, 0]);
    addPart(leftLeg, shinGeo, mats.walkerBoots, [0, -0.24, 0]);
    addPart(leftLeg, bootFootGeo, mats.walkerBoots, [0, -0.32, 0.03], [Math.PI / 2, 0, 0]);
  }
  root.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.08, seated ? 0.2 : 0.35, 0);
  if (seated) {
    addPart(rightLeg, thighGeo, outfit.pants, [0, -0.02, 0.09], [Math.PI / 2, 0, 0]);
    addPart(rightLeg, shinGeo, outfit.pants, [0, -0.1, 0.17]);
    addPart(rightLeg, bootFootGeo, mats.walkerBoots, [0, -0.17, 0.2], [Math.PI / 2, 0, 0]);
  } else {
    addPart(rightLeg, thighGeo, outfit.pants, [0, -0.09, 0]);
    addPart(rightLeg, shinGeo, mats.walkerBoots, [0, -0.24, 0]);
    addPart(rightLeg, bootFootGeo, mats.walkerBoots, [0, -0.32, 0.03], [Math.PI / 2, 0, 0]);
  }
  root.add(rightLeg);

  const torso = new THREE.Group();
  torso.position.set(0, seated ? 0.22 : 0.38, 0);
  root.add(torso);

  addPart(torso, trackGeo(new THREE.SphereGeometry(0.115, 8, 6), d), outfit.pants, [0, 0.02, 0], [0, 0, 0], [1.1, 0.6, 0.8]);
  addPart(torso, trackGeo(new THREE.CylinderGeometry(0.148, 0.122, 0.36, 10), d), outfit.tunic, [0, 0.2, 0], [0, 0, 0], [1.06, 1.0, 0.72]);
  addPart(torso, trackGeo(new THREE.CylinderGeometry(0.128, 0.13, 0.05, 10), d), mats.walkerBoots, [0, 0.06, 0], [0, 0, 0], [1.06, 1.0, 0.74]);
  addPart(torso, trackGeo(new THREE.CylinderGeometry(0.044, 0.055, 0.07, 8), d), mats.skin, [0, 0.4, 0]);
  addPart(torso, trackGeo(new THREE.SphereGeometry(0.115, 12, 10), d), mats.skin, [0, 0.51, 0], [0, 0, 0], [0.92, 1.08, 0.96]);
  addPart(torso, trackGeo(new THREE.ConeGeometry(0.016, 0.04, 5), d), mats.skin, [0, 0.505, 0.11], [Math.PI / 2.2, 0, 0]);
  const pEyeGeo = trackGeo(new THREE.SphereGeometry(0.012, 5, 5), d);
  addPart(torso, pEyeGeo, mats.castIron, [-0.038, 0.53, 0.095]);
  addPart(torso, pEyeGeo, mats.castIron, [0.038, 0.53, 0.095]);

  if (outfit.helmet) {
    addPart(torso, trackGeo(new THREE.SphereGeometry(0.128, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), d), mats.modernSteel, [0, 0.525, 0], [0, 0, 0], [0.94, 1.06, 0.98]);
    addPart(torso, trackGeo(new THREE.TorusGeometry(0.08, 0.022, 5, 10, Math.PI), d), mats.terracottaRoof, [0, 0.61, -0.01], [0, Math.PI / 2, 0]);
  } else if (outfit.hat) {
    addPart(torso, trackGeo(new THREE.CylinderGeometry(0.21, 0.23, 0.024, 12), d), outfit.hat, [0, 0.58, 0]);
    addPart(torso, trackGeo(new THREE.ConeGeometry(0.12, 0.13, 10), d), outfit.hat, [0, 0.65, 0]);
  } else {
    addPart(
      torso,
      trackGeo(new THREE.SphereGeometry(0.122, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), d),
      mats.walkerHair,
      [0, 0.52, -0.005],
      [-0.08, 0, 0],
      [0.94, 1.04, 0.98],
    );
  }

  const shoulderGeo = trackGeo(new THREE.SphereGeometry(0.052, 8, 6), d);
  const armGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.034, 0.26, 8), d);
  const handGeo = trackGeo(new THREE.SphereGeometry(0.038, 6, 6), d);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.19, 0.35, 0);
  addPart(leftArm, shoulderGeo, outfit.tunic, [0.02, -0.01, 0]);
  addPart(leftArm, armGeo, outfit.tunic, [0, -0.13, 0]);
  addPart(leftArm, handGeo, mats.skin, [0, -0.27, 0]);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.19, 0.35, 0);
  addPart(rightArm, shoulderGeo, outfit.tunic, [-0.02, -0.01, 0]);
  addPart(rightArm, armGeo, outfit.tunic, [0, -0.13, 0]);
  addPart(rightArm, handGeo, mats.skin, [0, -0.27, 0]);
  torso.add(rightArm);

  if (outfit.shield) {
    addPart(leftArm, trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12), d), mats.terracottaRoof, [-0.05, -0.16, 0.08], [0, 0, Math.PI / 2]);
    addPart(leftArm, trackGeo(new THREE.SphereGeometry(0.05, 8, 6), d), mats.brass, [-0.075, -0.16, 0.08]);
  }
  if (outfit.spear) {
    addPart(rightArm, trackGeo(new THREE.CylinderGeometry(0.016, 0.018, 1.32, 6), d), mats.timberDark, [0, 0.15, 0.09], [0.15, 0, 0]);
    addPart(rightArm, trackGeo(new THREE.ConeGeometry(0.04, 0.16, 5), d), mats.modernSteel, [0, 0.84, 0.19], [0.15, 0, 0]);
  }
  if (outfit.hammer) {
    addPart(rightArm, trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), d), mats.timberWarm, [0, -0.24, 0.18], [Math.PI / 2, 0, 0]);
    addPart(rightArm, trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 8), d), mats.castIron, [0, -0.24, 0.38], [Math.PI / 2, 0, 0]);
  }
  if (outfit.basket) {
    addPart(leftArm, trackGeo(new THREE.CylinderGeometry(0.12, 0.09, 0.16, 10), d), mats.thatchRoof, [-0.04, -0.22, 0.08]);
  }
  if (outfit.lute) {
    addPart(torso, trackGeo(new THREE.SphereGeometry(0.14, 10, 8), d), mats.timberWarm, [0, 0.14, 0.16], [0, 0, 0], [1, 1.2, 0.5]);
    addPart(torso, trackGeo(new THREE.CylinderGeometry(0.022, 0.025, 0.38, 6), d), mats.timberDark, [0.16, 0.32, 0.16], [0, 0, -0.65]);
  }
  if (outfit.bow) {
    addPart(leftArm, trackGeo(new THREE.TorusGeometry(0.28, 0.018, 6, 12, Math.PI), d), mats.timberWarm, [0, -0.22, 0.12], [0, Math.PI / 2, -Math.PI / 2]);
    addPart(leftArm, trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.56, 4), d), mats.sailCanvas, [0, -0.22, 0.04]);
    addPart(leftArm, trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.44, 5), d), mats.timberDark, [0.02, -0.22, 0.18], [Math.PI / 2, 0, 0]);
    addPart(leftArm, trackGeo(new THREE.ConeGeometry(0.024, 0.06, 4), d), mats.modernSteel, [0.02, -0.22, 0.42], [Math.PI / 2, 0, 0]);
    addPart(torso, trackGeo(new THREE.CylinderGeometry(0.05, 0.04, 0.38, 8), d), mats.horseSaddle, [-0.04, 0.26, -0.14], [0, 0, 0.42]);
    addPart(torso, trackGeo(new THREE.ConeGeometry(0.026, 0.055, 5), d), mats.terracottaRoof, [0.04, 0.46, -0.14], [0, 0, 0.42]);
  }

  mergeStaticGroupByMaterial(leftLeg, d);
  mergeStaticGroupByMaterial(rightLeg, d);
  mergeStaticGroupByMaterial(leftArm, d);
  mergeStaticGroupByMaterial(rightArm, d);
  mergeStaticGroupByMaterial(torso, d, { skipObjects: new Set([leftArm, rightArm]) });

  return { root, torso, leftArm, rightArm, leftLeg, rightLeg };
}

function buildVillageHut(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  variant: number,
): THREE.Group {
  const g = new THREE.Group();
  const wallMat = variant % 2 === 0 ? mats.warmOchreWall : mats.plasterWall;
  const radius = 1.06 + (variant % 3) * 0.1;
  const wallH = 1.08 + (variant % 2) * 0.12;

  addPart(g, trackGeo(new THREE.CylinderGeometry(radius + 0.12, radius + 0.18, 0.2, 12), d), mats.darkStone, [0, 0.1, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(radius * 0.96, radius, wallH, 14), d), wallMat, [0, 0.2 + wallH * 0.5, 0]);

  const postGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.042, wallH + 0.06, 6), d);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    addPart(
      g,
      postGeo,
      mats.timberDark,
      [Math.sin(a) * (radius + 0.05), 0.2 + wallH * 0.5, Math.cos(a) * (radius + 0.05)],
    );
  }

  addPart(g, trackGeo(new THREE.ConeGeometry(radius + 0.52, 1.18, 16), d), mats.thatchRoof, [0, 0.2 + wallH + 0.48, 0]);
  addPart(g, trackGeo(new THREE.ConeGeometry(radius + 0.18, 0.52, 16), d), mats.thatchRoof, [0, 0.2 + wallH + 0.72, 0]);
  addPart(g, trackGeo(new THREE.ConeGeometry(0.24, 0.28, 10), d), mats.timberDark, [0, 0.2 + wallH + 1.1, 0]);

  addPart(g, trackGeo(new THREE.BoxGeometry(0.68, 0.07, 0.42), d), mats.timberWarm, [0, 1.04, radius + 0.18], [0.22, 0, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.92, 6), d), mats.timberDark, [-0.28, 0.58, radius + 0.32]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.92, 6), d), mats.timberDark, [0.28, 0.58, radius + 0.32]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.38, 0.72, 0.08), d), mats.timberDark, [0, 0.54, radius]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.22, 0.24, 0.06), d), mats.windowGlow, [radius * 0.68, 0.78, radius * 0.68], [0, Math.PI / 4, 0]);

  addPart(g, trackGeo(new THREE.SphereGeometry(0.13, 8, 8), d), mats.terracottaRoof, [-0.52, 0.22, radius + 0.16], [0, 0, 0], [0.95, 1.2, 0.95]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.14, 0.11, 0.22, 8), d), mats.thatchRoof, [0.54, 0.21, radius + 0.12]);

  mergeStaticGroupByMaterial(g, d);
  return g;
}

function buildResidentialHouse(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  variant: number,
): THREE.Group {
  const g = new THREE.Group();
  const wallMats = [mats.plasterWall, mats.warmOchreWall, mats.plasterWall, mats.warmOchreWall];
  const roofMats = [mats.terracottaRoof, mats.slateRoof, mats.terracottaRoof, mats.slateRoof];

  const wallMat = wallMats[variant % wallMats.length];
  const roofMat = roofMats[(variant + 1) % roofMats.length];
  const isTwoStory = variant % 2 === 0;
  const w = 1.65 + (variant % 3) * 0.2;
  const dep = 1.38 + (variant % 2) * 0.2;
  const h = isTwoStory ? 1.88 : 1.32;

  addPart(g, trackGeo(new THREE.BoxGeometry(w + 0.14, 0.22, dep + 0.14), d), mats.darkStone, [0, 0.11, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(w, h, dep), d), wallMat, [0, 0.22 + h * 0.5, 0]);

  const postGeo = trackGeo(new THREE.BoxGeometry(0.09, h, 0.09), d);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addPart(g, postGeo, mats.timberDark, [sx * (w * 0.49), 0.22 + h * 0.5, sz * (dep * 0.49)]);
    }
  }
  if (isTwoStory) {
    addPart(g, trackGeo(new THREE.BoxGeometry(w + 0.08, 0.09, dep + 0.08), d), mats.timberDark, [0, 1.15, 0]);
  }

  const roofH = isTwoStory ? 0.95 : 0.85;
  const roofRad = Math.max(w, dep) * 0.78;
  addPart(
    g,
    trackGeo(new THREE.ConeGeometry(roofRad, roofH, 4), d),
    roofMat,
    [0, 0.22 + h + roofH * 0.46, 0],
    [0, Math.PI / 4, 0],
    [w / Math.max(w, dep) + 0.08, 1, dep / Math.max(w, dep) + 0.08],
  );

  addPart(g, trackGeo(new THREE.BoxGeometry(0.24, 0.72, 0.24), d), mats.darkStone, [w * 0.28, 0.22 + h + 0.42, -dep * 0.16]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.36, 0.66, 0.06), d), mats.timberDark, [0, 0.55, dep * 0.5 + 0.02]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.56, 0.08, 0.26), d), mats.cobbleStone, [0, 0.04, dep * 0.5 + 0.14]);

  const winGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.28, 0.05), d);
  addPart(g, winGeo, mats.windowGlow, [-w * 0.28, 0.72, dep * 0.5 + 0.02]);
  addPart(g, winGeo, mats.windowGlow, [w * 0.28, 0.72, dep * 0.5 + 0.02]);
  if (isTwoStory) {
    addPart(g, winGeo, mats.windowGlow, [-w * 0.24, 1.52, dep * 0.5 + 0.02]);
    addPart(g, winGeo, mats.windowGlow, [w * 0.24, 1.52, dep * 0.5 + 0.02]);
  }

  addPart(g, trackGeo(new THREE.BoxGeometry(0.34, 0.14, 0.14), d), mats.timberWarm, [-w * 0.28, 0.5, dep * 0.5 + 0.08]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.12, 0.11, 0.26, 8), d), mats.timberDark, [w * 0.36, 0.13, dep * 0.5 + 0.18]);

  mergeStaticGroupByMaterial(g, d);
  return g;
}

function buildMarketStall(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  awningMat: THREE.Material,
  goodsKind: number,
): THREE.Group {
  const g = new THREE.Group();
  addPart(g, trackGeo(new THREE.BoxGeometry(1.44, 0.58, 0.66), d), mats.timberWarm, [0, 0.29, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.52, 0.06, 0.74), d), mats.timberDark, [0, 0.6, 0]);

  const postGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 1.32, 6), d);
  for (const px of [-0.65, 0.65]) {
    for (const pz of [-0.3, 0.3]) {
      addPart(g, postGeo, mats.timberDark, [px, 0.66, pz]);
    }
  }
  addPart(g, trackGeo(new THREE.BoxGeometry(1.62, 0.07, 1.0), d), awningMat, [0, 1.32, 0.04], [0.22, 0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.62, 0.12, 0.04), d), mats.sailCanvas, [0, 1.19, 0.5]);

  if (goodsKind % 4 === 0) {
    addPart(g, trackGeo(new THREE.BoxGeometry(0.38, 0.12, 0.36), d), mats.timberDark, [-0.36, 0.69, 0]);
    addPart(g, trackGeo(new THREE.SphereGeometry(0.085, 6, 6), d), mats.fishOrange, [-0.42, 0.78, 0.04]);
    addPart(g, trackGeo(new THREE.SphereGeometry(0.085, 6, 6), d), mats.terracottaRoof, [-0.3, 0.78, -0.04]);
    addPart(g, trackGeo(new THREE.SphereGeometry(0.085, 6, 6), d), mats.brass, [0.2, 0.71, 0.04]);
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.14, 0.11, 0.22, 8), d), mats.thatchRoof, [0.46, 0.74, 0]);
  } else if (goodsKind % 4 === 1) {
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.46, 8), d), mats.terracottaRoof, [-0.32, 0.7, 0], [0, 0, Math.PI / 2]);
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.46, 8), d), mats.modernGoldTrim, [-0.32, 0.7, 0.19], [0, 0, Math.PI / 2]);
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.46, 8), d), mats.sailCanvas, [0.28, 0.7, 0.06], [0, 0, Math.PI / 2]);
  } else if (goodsKind % 4 === 2) {
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.12, 0.09, 0.24, 8), d), mats.terracottaRoof, [-0.38, 0.75, 0]);
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.1, 0.08, 0.2, 8), d), mats.warmOchreWall, [-0.12, 0.73, 0.06]);
    addPart(g, trackGeo(new THREE.SphereGeometry(0.11, 8, 6), d), mats.thatchRoof, [0.24, 0.69, 0], [0, 0, 0], [1.3, 0.65, 0.9]);
    addPart(g, trackGeo(new THREE.SphereGeometry(0.1, 8, 6), d), mats.thatchRoof, [0.48, 0.69, -0.06], [0, 0, 0], [1.2, 0.65, 0.9]);
  } else {
    addPart(g, trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.34), d), mats.timberDark, [-0.28, 0.68, 0]);
    addPart(g, trackGeo(new THREE.SphereGeometry(0.065, 6, 5), d), mats.fishSilver, [-0.36, 0.75, 0], [0, 0.3, 0], [1.8, 0.6, 0.8]);
    addPart(g, trackGeo(new THREE.SphereGeometry(0.065, 6, 5), d), mats.fishSilver, [-0.18, 0.75, 0.06], [0, -0.2, 0], [1.8, 0.6, 0.8]);
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 0.2, 8), d), mats.brass, [0.32, 0.72, 0]);
    addPart(g, trackGeo(new THREE.OctahedronGeometry(0.08, 0), d), mats.windowGlow, [0.32, 0.87, 0]);
  }
  return g;
}

export function buildArticulatedEquine(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  coatMat: THREE.Material,
  options: { saddled?: boolean; harnessed?: boolean; blanketMat?: THREE.Material } = {},
): ArticulatedHorseRig {
  const root = new THREE.Group();

  addPart(root, trackGeo(new THREE.CapsuleGeometry(0.19, 0.5, 6, 12), d), coatMat, [0, 0.68, -0.02], [Math.PI / 2, 0, 0], [0.95, 1.0, 1.0]);
  addPart(root, trackGeo(new THREE.SphereGeometry(0.205, 10, 8), d), coatMat, [0, 0.7, 0.3], [0, 0, 0], [0.94, 1.04, 1.04]);
  addPart(root, trackGeo(new THREE.SphereGeometry(0.135, 8, 8), d), coatMat, [0, 0.82, 0.22], [0, 0, 0], [0.9, 0.9, 1.1]);
  addPart(root, trackGeo(new THREE.SphereGeometry(0.2, 10, 8), d), coatMat, [0, 0.71, -0.31], [0, 0, 0], [0.95, 1.04, 1.08]);

  if (options.saddled) {
    addPart(
      root,
      trackGeo(new THREE.CylinderGeometry(0.21, 0.215, 0.42, 10, 1, false, -Math.PI * 0.65, Math.PI * 1.3), d),
      options.blanketMat ?? mats.navyCrimson,
      [0, 0.7, -0.03],
      [Math.PI / 2, 0, 0],
    );
    addPart(root, trackGeo(new THREE.SphereGeometry(0.2, 10, 8), d), mats.horseSaddle, [0, 0.84, -0.03], [0, 0, 0], [0.96, 0.44, 1.06]);
    addPart(root, trackGeo(new THREE.TorusGeometry(0.195, 0.018, 5, 14), d), mats.horseSaddle, [0, 0.69, 0.04]);
  } else if (options.harnessed) {
    addPart(root, trackGeo(new THREE.TorusGeometry(0.18, 0.034, 6, 12), d), mats.horseSaddle, [0, 0.76, 0.34], [0.35, 0, 0]);
    addPart(root, trackGeo(new THREE.TorusGeometry(0.195, 0.02, 5, 14), d), mats.brass, [0, 0.69, 0.04]);
  }

  const upperGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.048, 0.24, 8), d);
  const cannonGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.034, 0.22, 8), d);
  const hoofGeo = trackGeo(new THREE.CylinderGeometry(0.038, 0.052, 0.07, 8), d);
  const legs: THREE.Group[] = [];
  const makeLeg = (x: number, z: number, isBack: boolean) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.54, z);
    addPart(leg, upperGeo, coatMat, [0, -0.12, 0], [isBack ? 0.08 : -0.04, 0, 0]);
    addPart(leg, cannonGeo, coatMat, [0, -0.34, 0], [isBack ? -0.06 : 0.02, 0, 0]);
    addPart(leg, hoofGeo, mats.horseMane, [0, -0.49, 0.015]);
    root.add(leg);
    legs.push(leg);
  };
  makeLeg(-0.135, 0.34, false);
  makeLeg(0.135, 0.34, false);
  makeLeg(-0.135, -0.34, true);
  makeLeg(0.135, -0.34, true);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.78, 0.38);
  root.add(neckPivot);

  addPart(neckPivot, trackGeo(new THREE.CylinderGeometry(0.095, 0.155, 0.48, 10), d), coatMat, [0, 0.19, 0.11], [0.54, 0, 0]);
  const maneGeo = trackGeo(new THREE.ConeGeometry(0.048, 0.15, 5), d);
  for (let m = 0; m < 4; m++) {
    const frac = m / 3;
    addPart(neckPivot, maneGeo, mats.horseMane, [0, 0.12 + frac * 0.28, -0.01 + frac * 0.16], [-0.85, 0, 0]);
  }
  addPart(neckPivot, trackGeo(new THREE.CapsuleGeometry(0.092, 0.16, 5, 10), d), coatMat, [0, 0.4, 0.28], [Math.PI / 2 + 0.42, 0, 0]);
  addPart(neckPivot, trackGeo(new THREE.CylinderGeometry(0.055, 0.082, 0.18, 8), d), coatMat, [0, 0.3, 0.41], [Math.PI / 2 + 0.44, 0, 0]);
  addPart(neckPivot, trackGeo(new THREE.SphereGeometry(0.058, 8, 6), d), mats.horseMane, [0, 0.26, 0.49]);
  const earGeo = trackGeo(new THREE.ConeGeometry(0.032, 0.12, 6), d);
  addPart(neckPivot, earGeo, coatMat, [-0.062, 0.52, 0.21], [0.18, 0, 0.16]);
  addPart(neckPivot, earGeo, coatMat, [0.062, 0.52, 0.21], [0.18, 0, -0.16]);
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.018, 6, 6), d);
  addPart(neckPivot, eyeGeo, mats.castIron, [-0.08, 0.43, 0.31]);
  addPart(neckPivot, eyeGeo, mats.castIron, [0.08, 0.43, 0.31]);
  addPart(neckPivot, trackGeo(new THREE.TorusGeometry(0.068, 0.01, 5, 10), d), mats.horseSaddle, [0, 0.3, 0.41], [0.44, 0, 0]);
  addPart(neckPivot, trackGeo(new THREE.TorusGeometry(0.02, 0.005, 5, 8), d), mats.brass, [-0.066, 0.27, 0.45], [0, Math.PI / 2, 0]);
  addPart(neckPivot, trackGeo(new THREE.TorusGeometry(0.02, 0.005, 5, 8), d), mats.brass, [0.066, 0.27, 0.45], [0, Math.PI / 2, 0]);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.8, -0.48);
  addPart(tailPivot, trackGeo(new THREE.CylinderGeometry(0.046, 0.016, 0.46, 7), d), mats.horseMane, [0, -0.19, -0.08], [0.44, 0, 0]);
  root.add(tailPivot);

  for (const leg of legs) mergeStaticGroupByMaterial(leg, d);
  mergeStaticGroupByMaterial(neckPivot, d);
  mergeStaticGroupByMaterial(root, d, { skipObjects: new Set([...legs, neckPivot, tailPivot]) });

  return { root, neckPivot, tailPivot, legs };
}

function buildTownCarriageRig(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  variant: 'royal_coach' | 'merchant_wagon' | 'town_phaeton',
): Omit<AnimatedCarriage, 'waypoints' | 'wpIdx' | 'speed' | 'phase'> {
  const root = new THREE.Group();
  const wheels: { mesh: THREE.Group; radius: number }[] = [];
  const horses: ArticulatedHorseRig[] = [];
  const dynamicSkips = new Set<THREE.Object3D>();

  const addWheel = (wx: number, wy: number, wz: number, radius: number) => {
    const w = new THREE.Group();
    w.position.set(wx, wy, wz);
    addPart(w, trackGeo(new THREE.TorusGeometry(radius, 0.036, 6, 14), d), mats.timberDark, [0, 0, 0], [0, Math.PI / 2, 0]);
    addPart(w, trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 8), d), mats.brass, [0, 0, 0], [0, 0, Math.PI / 2]);
    const spokeGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.014, radius * 1.9, 5), d);
    for (let s = 0; s < 4; s++) {
      addPart(w, spokeGeo, mats.timberWarm, [0, 0, 0], [(s * Math.PI) / 4, 0, 0]);
    }
    mergeStaticGroupByMaterial(w, d);
    root.add(w);
    wheels.push({ mesh: w, radius });
    dynamicSkips.add(w);
  };

  if (variant === 'royal_coach') {
    // Ornate Closed Noble Coach with twin white/dapple horses
    addWheel(-0.62, 0.25, 0.15, 0.25);
    addWheel(0.62, 0.25, 0.15, 0.25);
    addWheel(-0.64, 0.34, -0.95, 0.34);
    addWheel(0.64, 0.34, -0.95, 0.34);

    // Undercarriage chassis & axles
    addPart(root, trackGeo(new THREE.BoxGeometry(1.18, 0.08, 1.56), d), mats.timberDark, [0, 0.32, -0.4]);
    // Enclosed gilded crimson/navy cabin
    addPart(root, trackGeo(new THREE.BoxGeometry(1.08, 0.96, 1.38), d), mats.navyHull, [0, 0.84, -0.58]);
    addPart(root, trackGeo(new THREE.BoxGeometry(1.12, 0.16, 1.42), d), mats.navyCrimson, [0, 0.56, -0.58]);
    addPart(root, trackGeo(new THREE.BoxGeometry(1.16, 0.07, 1.48), d), mats.brass, [0, 1.34, -0.58]);
    // Arched roof + luggage rail
    addPart(root, trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 1.38, 10, 1, false, 0, Math.PI), d), mats.slateRoof, [0, 1.36, -0.58], [Math.PI / 2, 0, -Math.PI / 2], [0.42, 1, 1.0]);
    // Glowing coach windows & side carriage lanterns
    addPart(root, trackGeo(new THREE.BoxGeometry(1.1, 0.34, 0.52), d), mats.windowGlow, [0, 1.0, -0.58]);
    addPart(root, trackGeo(new THREE.BoxGeometry(0.54, 0.32, 0.06), d), mats.windowGlow, [0, 1.0, -1.28]);
    addPart(root, trackGeo(new THREE.OctahedronGeometry(0.08, 0), d), mats.windowGlow, [-0.58, 1.18, 0.05]);
    addPart(root, trackGeo(new THREE.OctahedronGeometry(0.08, 0), d), mats.windowGlow, [0.58, 1.18, 0.05]);

    // Coachman box & seated liveried driver
    addPart(root, trackGeo(new THREE.BoxGeometry(0.92, 0.24, 0.42), d), mats.timberDark, [0, 0.88, 0.28]);
    const driver = buildTownPerson(mats, d, { tunic: mats.navyCrimson, pants: mats.modernCharcoal, hat: mats.modernCharcoal }, true);
    driver.root.position.set(0, 0.96, 0.22);
    root.add(driver.root);
    dynamicSkips.add(driver.root);

    // Center hitch pole + twin white horses
    addPart(root, trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 1.65, 6), d), mats.timberDark, [0, 0.48, 1.2], [Math.PI / 2, 0, 0]);
    addPart(root, trackGeo(new THREE.BoxGeometry(0.98, 0.04, 0.05), d), mats.timberWarm, [0, 0.48, 0.72]);
    for (const hx of [-0.36, 0.36]) {
      const h = buildArticulatedEquine(mats, d, mats.horseWhiteCoat, { harnessed: true });
      h.root.position.set(hx, 0, 1.48);
      root.add(h.root);
      horses.push(h);
      dynamicSkips.add(h.root);
    }
  } else if (variant === 'merchant_wagon') {
    // Covered Supply Wagon pulled by heavy chestnut draft horse
    addWheel(-0.56, 0.24, 0.32, 0.24);
    addWheel(0.56, 0.24, 0.32, 0.24);
    addWheel(-0.58, 0.28, -0.68, 0.28);
    addWheel(0.58, 0.28, -0.68, 0.28);

    addPart(root, trackGeo(new THREE.BoxGeometry(0.96, 0.12, 1.48), d), mats.timberDark, [0, 0.32, -0.18]);
    addPart(root, trackGeo(new THREE.BoxGeometry(0.92, 0.36, 1.44), d), mats.timberWarm, [0, 0.56, -0.18]);
    addPart(root, trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 1.32, 10, 1, false, 0, Math.PI), d), mats.sailCanvas, [0, 0.74, -0.22], [Math.PI / 2, 0, -Math.PI / 2]);
    addPart(root, trackGeo(new THREE.CylinderGeometry(0.14, 0.13, 0.32, 8), d), mats.timberDark, [-0.22, 0.58, -0.78]);
    addPart(root, trackGeo(new THREE.BoxGeometry(0.28, 0.24, 0.26), d), mats.thatchRoof, [0.22, 0.56, -0.76]);

    // Front driver plank + wagon driver
    addPart(root, trackGeo(new THREE.BoxGeometry(0.88, 0.08, 0.3), d), mats.timberDark, [0, 0.72, 0.44]);
    const driver = buildTownPerson(mats, d, { tunic: mats.warmOchreWall, pants: mats.walkerPants, hat: mats.thatchRoof }, true);
    driver.root.position.set(0, 0.72, 0.36);
    root.add(driver.root);
    dynamicSkips.add(driver.root);

    // Dual shafts & chestnut horse
    addPart(root, trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 1.12, 5), d), mats.timberDark, [-0.24, 0.5, 1.04], [Math.PI / 2, 0, 0]);
    addPart(root, trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 1.12, 5), d), mats.timberDark, [0.24, 0.5, 1.04], [Math.PI / 2, 0, 0]);
    const h = buildArticulatedEquine(mats, d, mats.horseCoat, { harnessed: true });
    h.root.position.set(0, 0, 1.42);
    root.add(h.root);
    horses.push(h);
    dynamicSkips.add(h.root);
  } else {
    // Sleek Open Promenade Phaeton Carriage pulled by dark bay horse
    addWheel(-0.52, 0.22, 0.22, 0.22);
    addWheel(0.52, 0.22, 0.22, 0.22);
    addWheel(-0.54, 0.28, -0.62, 0.28);
    addWheel(0.54, 0.28, -0.62, 0.28);

    addPart(root, trackGeo(new THREE.BoxGeometry(0.92, 0.1, 1.24), d), mats.timberDark, [0, 0.29, -0.2]);
    addPart(root, trackGeo(new THREE.BoxGeometry(0.88, 0.34, 1.18), d), mats.timberWarm, [0, 0.51, -0.2]);
    addPart(root, trackGeo(new THREE.BoxGeometry(0.9, 0.08, 1.22), d), mats.brass, [0, 0.68, -0.2]);
    // Folded rear canopy hood & cushioned seat
    addPart(root, trackGeo(new THREE.BoxGeometry(0.86, 0.42, 0.44), d), mats.horseSaddle, [0, 0.88, -0.58], [-0.22, 0, 0]);
    addPart(root, trackGeo(new THREE.OctahedronGeometry(0.065, 0), d), mats.windowGlow, [-0.46, 0.8, 0.3]);
    addPart(root, trackGeo(new THREE.OctahedronGeometry(0.065, 0), d), mats.windowGlow, [0.46, 0.8, 0.3]);

    const driver = buildTownPerson(mats, d, { tunic: mats.walkerJacket, pants: mats.walkerPants, hat: mats.timberDark }, true);
    driver.root.position.set(-0.18, 0.62, 0.06);
    root.add(driver.root);
    dynamicSkips.add(driver.root);

    const passenger = buildTownPerson(mats, d, { tunic: mats.brass, pants: mats.walkerPants }, true);
    passenger.root.position.set(0.18, 0.62, -0.35);
    root.add(passenger.root);
    dynamicSkips.add(passenger.root);

    addPart(root, trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 1.05, 5), d), mats.timberDark, [-0.23, 0.48, 0.9], [Math.PI / 2, 0, 0]);
    addPart(root, trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 1.05, 5), d), mats.timberDark, [0.23, 0.48, 0.9], [Math.PI / 2, 0, 0]);
    const h = buildArticulatedEquine(mats, d, mats.horseBayCoat, { harnessed: true });
    h.root.position.set(0, 0, 1.26);
    root.add(h.root);
    horses.push(h);
    dynamicSkips.add(h.root);
  }

  mergeStaticGroupByMaterial(root, d, { skipObjects: dynamicSkips });
  root.scale.setScalar(0.88);
  return { root, wheels, horses };
}

function buildMerchantWagon(mats: VillageMaterials, d: THREE.BufferGeometry[], hitchedHorse = true): THREE.Group {
  const g = new THREE.Group();
  const wheelGeo = trackGeo(new THREE.TorusGeometry(0.24, 0.036, 6, 12), d);
  const spokeGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.44, 5), d);
  for (const wx of [-0.54, 0.54]) {
    for (const wz of [-0.46, 0.46]) {
      const w = new THREE.Group();
      w.position.set(wx, 0.26, wz);
      addPart(w, wheelGeo, mats.timberDark, [0, 0, 0], [0, Math.PI / 2, 0]);
      addPart(w, spokeGeo, mats.timberWarm, [0, 0, 0]);
      addPart(w, spokeGeo, mats.timberWarm, [0, 0, 0], [Math.PI / 2, 0, 0]);
      g.add(w);
    }
  }
  addPart(g, trackGeo(new THREE.BoxGeometry(0.95, 0.12, 1.42), d), mats.timberDark, [0, 0.32, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.92, 0.34, 1.38), d), mats.timberWarm, [0, 0.54, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 1.34, 10, 1, false, 0, Math.PI), d), mats.sailCanvas, [0, 0.72, 0], [Math.PI / 2, 0, -Math.PI / 2]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.14, 0.13, 0.32, 8), d), mats.timberDark, [-0.22, 0.58, -0.58]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.28, 0.24, 0.26), d), mats.thatchRoof, [0.2, 0.56, -0.56]);

  if (hitchedHorse) {
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 5), d), mats.timberDark, [-0.24, 0.48, 1.08], [Math.PI / 2, 0, 0]);
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 5), d), mats.timberDark, [0.24, 0.48, 1.08], [Math.PI / 2, 0, 0]);
    const h = buildArticulatedEquine(mats, d, mats.horseCoat, { harnessed: true });
    h.root.position.set(0, 0, 1.35);
    g.add(h.root);
  }
  return g;
}

function buildTownGateArchway(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  for (const sx of [-1.62, 1.62]) {
    addPart(g, trackGeo(new THREE.BoxGeometry(0.68, 3.05, 0.78), d), mats.darkStone, [sx, 1.525, 0]);
    addPart(g, trackGeo(new THREE.BoxGeometry(0.76, 0.22, 0.86), d), mats.cobbleStone, [sx, 0.11, 0]);
    addPart(g, trackGeo(new THREE.BoxGeometry(0.78, 0.24, 0.88), d), mats.cobbleStone, [sx, 3.12, 0]);
    addPart(g, trackGeo(new THREE.ConeGeometry(0.56, 0.86, 4), d), mats.terracottaRoof, [sx, 3.66, 0], [0, Math.PI / 4, 0]);
    addPart(g, trackGeo(new THREE.BoxGeometry(0.16, 0.05, 0.05), d), mats.castIron, [sx - Math.sign(sx) * 0.4, 1.82, 0.3]);
    addPart(g, trackGeo(new THREE.OctahedronGeometry(0.09, 0), d), mats.windowGlow, [sx - Math.sign(sx) * 0.44, 1.68, 0.3]);
  }
  addPart(g, trackGeo(new THREE.BoxGeometry(2.7, 0.56, 0.64), d), mats.darkStone, [0, 3.16, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.86, 0.16, 0.74), d), mats.timberDark, [0, 2.88, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.8, 0.12, 0.76), d), mats.cobbleStone, [0, 3.5, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12), d), mats.townBannerAccent, [0, 3.22, 0.35], [Math.PI / 2, 0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.32, 0.54, 0.04), d), mats.townBannerPrimary, [-0.72, 3.22, 0.35]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.32, 0.54, 0.04), d), mats.townBannerPrimary, [0.72, 3.22, 0.35]);
  mergeStaticGroupByMaterial(g, d);
  return g;
}

export function buildTownDistricts(
  scene: THREE.Scene,
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  useShadows: boolean,
  eraContainers: Record<TownEra, THREE.Object3D[]>,
): BuiltTownDistricts {
  const npcs: AnimatedTownNpc[] = [];
  const carriages: AnimatedCarriage[] = [];
  const exclusionZones: ExclusionZone[] = [];
  const extraRoadSegments: [number, number, number, number][] = [];
  const royalGuardObjects: THREE.Object3D[] = [];
  const roadSpurGroup = new THREE.Group();

  const registerGroup = (
    grp: THREE.Group,
    cx: number,
    cz: number,
    radius: number,
    skipObjects?: Set<THREE.Object3D>,
  ) => {
    if (skipObjects) {
      mergeStaticGroupByMaterial(grp, d, { skipObjects });
    }
    for (const child of grp.children) {
      if (skipObjects && skipObjects.has(child)) continue;
      setShadow(child, useShadows, useShadows);
    }
    scene.add(grp);
    eraContainers.day.push(grp);
    exclusionZones.push({ x: cx, z: cz, radius });
  };

  const addRoadSpur = (ax: number, az: number, bx: number, bz: number, width = 0.92) => {
    const len = Math.hypot(bx - ax, bz - az);
    const angle = Math.atan2(bx - ax, bz - az);
    const strip = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width, len), d), mats.dirtPath);
    strip.position.set((ax + bx) * 0.5, 0.011, (az + bz) * 0.5);
    strip.rotation.order = 'YXZ';
    strip.rotation.y = angle;
    strip.rotation.x = -Math.PI / 2;
    strip.receiveShadow = useShadows;
    roadSpurGroup.add(strip);
    extraRoadSegments.push([ax, az, bx, bz]);
  };

  // =========================================================================
  // 1. GRAND CENTRAL BAZAAR & MARKET SQUARE (6.4, -4.6) + PLAZA KIOSKS
  // =========================================================================
  const market = new THREE.Group();
  market.position.set(6.4, 0, -4.6);

  const marketPlaza = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.4, 0.048, 7.6), d), mats.cobbleStone);
  marketPlaza.position.set(0, 0.024, 0);
  market.add(marketPlaza);

  // Grand Central Market Fountain-Clock Obelisk Monument
  addPart(market, trackGeo(new THREE.CylinderGeometry(0.76, 0.9, 0.26, 12), d), mats.darkStone, [0, 0.15, 0]);
  addPart(market, trackGeo(new THREE.CylinderGeometry(0.64, 0.64, 0.06, 12), d), mats.water, [0, 0.26, 0]);
  addPart(market, trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 1.85, 8), d), mats.timberDark, [0, 1.12, 0]);
  addPart(market, trackGeo(new THREE.OctahedronGeometry(0.2, 0), d), mats.windowGlow, [0, 2.12, 0]);
  addPart(market, trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 12), d), mats.brass, [0, 1.72, 0.13], [Math.PI / 2, 0, 0]);

  // North Covered Spice & Produce Arcade (4.8m wide)
  addPart(market, trackGeo(new THREE.BoxGeometry(4.8, 0.09, 1.25), d), mats.darkStone, [0, 0.07, -3.12]);
  for (const ax of [-2.1, -0.7, 0.7, 2.1]) {
    addPart(market, trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 1.62, 6), d), mats.timberDark, [ax, 0.88, -2.58]);
    addPart(market, trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 1.62, 6), d), mats.timberDark, [ax, 0.88, -3.58]);
  }
  addPart(market, trackGeo(new THREE.BoxGeometry(5.2, 0.09, 1.5), d), mats.terracottaRoof, [0, 1.78, -3.08]);
  addPart(market, trackGeo(new THREE.ConeGeometry(3.05, 0.85, 4), d), mats.terracottaRoof, [0, 2.22, -3.08], [0, Math.PI / 4, 0], [1.28, 1, 0.52]);
  addPart(market, trackGeo(new THREE.BoxGeometry(4.2, 0.54, 0.6), d), mats.timberWarm, [0, 0.36, -3.08]);

  // East Textile & Silk Market Arcade (3.6m long)
  const eastArcade = new THREE.Group();
  eastArcade.position.set(3.85, 0, -0.15);
  eastArcade.rotation.y = -Math.PI / 2;
  addPart(eastArcade, trackGeo(new THREE.BoxGeometry(3.5, 0.09, 1.15), d), mats.darkStone, [0, 0.07, 0]);
  for (const ax of [-1.45, 0, 1.45]) {
    addPart(eastArcade, trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 1.55, 6), d), mats.timberDark, [ax, 0.84, -0.45]);
    addPart(eastArcade, trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 1.55, 6), d), mats.timberDark, [ax, 0.84, 0.45]);
  }
  addPart(eastArcade, trackGeo(new THREE.BoxGeometry(3.8, 0.08, 1.38), d), mats.slateRoof, [0, 1.7, 0]);
  addPart(eastArcade, trackGeo(new THREE.ConeGeometry(2.2, 0.72, 4), d), mats.slateRoof, [0, 2.08, 0], [0, Math.PI / 4, 0], [1.22, 1, 0.5]);
  addPart(eastArcade, trackGeo(new THREE.BoxGeometry(3.1, 0.52, 0.56), d), mats.timberWarm, [0, 0.35, 0]);
  market.add(eastArcade);

  // 4 Corner Market Lantern Posts + Crisscross Overhead Festive Bunting Garlands
  const corners: [number, number][] = [
    [-4.35, -3.45],
    [4.35, -3.45],
    [-4.35, 3.45],
    [4.35, 3.45],
  ];
  for (const [cx, cz] of corners) {
    addPart(market, trackGeo(new THREE.CylinderGeometry(0.05, 0.062, 2.45, 6), d), mats.timberDark, [cx, 1.24, cz]);
    addPart(market, trackGeo(new THREE.OctahedronGeometry(0.125, 0), d), mats.windowGlow, [cx, 2.52, cz]);
  }
  const pennantMats = [
    mats.townBannerPrimary,
    mats.townBannerAccent,
    mats.sailCanvas,
    mats.townBannerPrimary,
  ];
  // East-West bunting line
  addPart(market, trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 8.8, 5), d), mats.sailCanvas, [0, 2.38, -0.45], [0, 0, Math.PI / 2]);
  for (let i = 0; i < 15; i++) {
    const px = -3.65 + i * 0.52;
    const sag = Math.sin(((i + 1) / 16) * Math.PI) * 0.28;
    addPart(market, trackGeo(new THREE.ConeGeometry(0.09, 0.24, 3), d), pennantMats[i % pennantMats.length], [px, 2.26 - sag, -0.45], [Math.PI, 0, 0]);
  }
  // North-South bunting line
  addPart(market, trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 6.8, 5), d), mats.sailCanvas, [-0.65, 2.38, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 11; i++) {
    const pz = -2.6 + i * 0.52;
    const sag = Math.sin(((i + 1) / 12) * Math.PI) * 0.22;
    addPart(market, trackGeo(new THREE.ConeGeometry(0.09, 0.24, 3), d), pennantMats[(i + 2) % pennantMats.length], [-0.65, 2.26 - sag, pz], [Math.PI, Math.PI / 2, 0]);
  }

  // 11 Vibrant Striped Market Stalls flanking the spacious square
  const stallDefs: { pos: [number, number]; rotY: number; mat: THREE.Material; goods: number }[] = [
    { pos: [-3.55, -2.05], rotY: 0.45, mat: mats.terracottaRoof, goods: 0 },
    { pos: [-1.45, -1.72], rotY: 0.12, mat: mats.modernGoldTrim, goods: 3 },
    { pos: [1.52, -1.72], rotY: -0.18, mat: mats.modernPoleGreen, goods: 1 },
    { pos: [-3.65, 0.05], rotY: 1.52, mat: mats.warmOchreWall, goods: 1 },
    { pos: [-3.52, 1.95], rotY: 1.38, mat: mats.slateRoof, goods: 2 },
    { pos: [2.35, -0.35], rotY: -1.48, mat: mats.terracottaRoof, goods: 3 },
    { pos: [2.35, 1.55], rotY: -1.62, mat: mats.modernGoldTrim, goods: 0 },
    { pos: [-1.75, 2.88], rotY: Math.PI - 0.12, mat: mats.modernPoleGreen, goods: 2 },
    { pos: [0.15, 2.94], rotY: Math.PI, mat: mats.terracottaRoof, goods: 1 },
    { pos: [2.05, 2.88], rotY: Math.PI + 0.16, mat: mats.warmOchreWall, goods: 3 },
    { pos: [3.65, 2.65], rotY: Math.PI + 0.55, mat: mats.slateRoof, goods: 0 },
  ];
  const marketSkips = new Set<THREE.Object3D>();
  stallDefs.forEach((s, i) => {
    const stall = buildMarketStall(mats, d, s.mat, s.goods);
    stall.position.set(s.pos[0], 0.048, s.pos[1]);
    stall.rotation.y = s.rotY;
    market.add(stall);

    if (i < 7) {
      const merch = buildTownPerson(mats, d, {
        tunic: i % 2 === 0 ? mats.warmOchreWall : mats.plasterWall,
        pants: mats.walkerPants,
        hat: mats.thatchRoof,
      });
      merch.root.position.set(
        s.pos[0] - Math.sin(s.rotY) * 0.54,
        0.048,
        s.pos[1] - Math.cos(s.rotY) * 0.54,
      );
      merch.root.rotation.y = s.rotY;
      market.add(merch.root);
      marketSkips.add(merch.root);
      npcs.push({ kind: 'merchant', ...merch, phase: i * 1.15 });
    }
  });

  // Two Merchant Supply Wagons bringing goods into the Bazaar
  const supplyWagonA = buildMerchantWagon(mats, d, true);
  supplyWagonA.scale.setScalar(0.86);
  supplyWagonA.position.set(-3.45, 0.048, 3.05);
  supplyWagonA.rotation.y = 0.92;
  market.add(supplyWagonA);

  const supplyWagonB = buildMerchantWagon(mats, d, false);
  supplyWagonB.scale.setScalar(0.84);
  supplyWagonB.position.set(3.55, 0.048, -2.55);
  supplyWagonB.rotation.y = -0.75;
  market.add(supplyWagonB);

  // 7 Lively Market Shoppers & Town Crier
  const shopperCoords: { x: number; z: number; rot: number; jacket: THREE.Material }[] = [
    { x: -1.65, z: -0.45, rot: 2.6, jacket: mats.walkerJacket },
    { x: 1.35, z: 0.42, rot: -0.3, jacket: mats.terracottaRoof },
    { x: -0.55, z: 1.35, rot: -2.9, jacket: mats.warmOchreWall },
    { x: 1.05, z: -0.88, rot: 2.1, jacket: mats.brass },
    { x: 0.42, z: 0.72, rot: 0.45, jacket: mats.plasterWall },
    { x: -2.25, z: 1.15, rot: 1.2, jacket: mats.modernPoleGreen },
    { x: 1.52, z: 1.85, rot: -2.4, jacket: mats.walkerJacket },
  ];
  shopperCoords.forEach((sh, i) => {
    const p = buildTownPerson(mats, d, {
      tunic: sh.jacket,
      pants: mats.walkerPants,
      basket: i % 2 === 0,
      hat: i === 3 ? mats.terracottaRoof : undefined,
    });
    p.root.position.set(sh.x, 0.048, sh.z);
    p.root.rotation.y = sh.rot;
    market.add(p.root);
    marketSkips.add(p.root);
    npcs.push({ kind: i === 3 ? 'performer' : 'villager', ...p, phase: 0.6 + i * 1.4 });
  });

  registerGroup(market, 6.4, -4.6, 5.4, marketSkips);
  addRoadSpur(6.4, -10.8, 6.4, -8.35, 1.1);
  addRoadSpur(6.4, -0.85, 6.4, 1.2, 1.1);

  // Central Plaza Kiosks right beside the central roundabout (2.95, 2.95)
  const plazaKiosk = new THREE.Group();
  plazaKiosk.position.set(2.95, 0, 2.95);
  plazaKiosk.rotation.y = -Math.PI * 0.75;
  const kStall = buildMarketStall(mats, d, mats.terracottaRoof, 0);
  kStall.scale.setScalar(0.84);
  plazaKiosk.add(kStall);
  const kVendor = buildTownPerson(mats, d, { tunic: mats.brass, pants: mats.walkerPants, hat: mats.thatchRoof });
  kVendor.root.position.set(0, 0, -0.45);
  plazaKiosk.add(kVendor.root);
  npcs.push({ kind: 'merchant', ...kVendor, phase: 2.2 });
  registerGroup(plazaKiosk, 2.95, 2.95, 1.4, new Set([kVendor.root]));

  // =========================================================================
  // 2A. WESTERN ROYAL PALACE & FORMAL GARDENS (-25.8, -4.4)
  // =========================================================================
  const palace = new THREE.Group();
  palace.position.set(-25.8, 0, -4.4);
  palace.rotation.y = Math.PI / 2;

  addPart(palace, trackGeo(new THREE.BoxGeometry(7.6, 0.08, 7.0), d), mats.cobbleStone, [0, 0.04, 0]);
  addPart(palace, trackGeo(new THREE.BoxGeometry(5.4, 0.18, 3.5), d), mats.darkStone, [0, 0.13, -0.85]);

  addPart(palace, trackGeo(new THREE.BoxGeometry(4.6, 2.55, 2.7), d), mats.plasterWall, [0, 1.46, -0.95]);
  addPart(palace, trackGeo(new THREE.BoxGeometry(4.85, 0.22, 2.9), d), mats.brass, [0, 2.76, -0.95]);
  addPart(palace, trackGeo(new THREE.SphereGeometry(1.36, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), d), mats.terracottaRoof, [0, 2.82, -0.95]);
  addPart(palace, trackGeo(new THREE.SphereGeometry(0.46, 10, 8), d), mats.brass, [0, 4.04, -0.95]);
  addPart(palace, trackGeo(new THREE.CylinderGeometry(0.05, 0.08, 0.88, 8), d), mats.brass, [0, 4.48, -0.95]);

  for (const sx of [-2.4, 2.4]) {
    addPart(palace, trackGeo(new THREE.BoxGeometry(1.25, 3.35, 1.38), d), mats.plasterWall, [sx, 1.72, -0.75]);
    addPart(palace, trackGeo(new THREE.ConeGeometry(0.95, 1.28, 4), d), mats.terracottaRoof, [sx, 3.96, -0.75], [0, Math.PI / 4, 0]);
    addPart(palace, trackGeo(new THREE.BoxGeometry(0.32, 0.78, 0.04), d), mats.townBannerPrimary, [sx, 2.32, -0.05]);
    addPart(palace, trackGeo(new THREE.BoxGeometry(0.24, 0.64, 0.045), d), mats.townBannerAccent, [sx, 2.38, -0.04]);
  }
  const colGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 2.08, 8), d);
  for (const cx of [-1.45, -0.88, -0.42, 0.42, 0.88, 1.45]) {
    addPart(palace, colGeo, mats.plasterWall, [cx, 1.25, 0.5]);
  }
  addPart(palace, trackGeo(new THREE.BoxGeometry(3.48, 0.22, 0.64), d), mats.warmOchreWall, [0, 2.34, 0.48]);
  addPart(palace, trackGeo(new THREE.BoxGeometry(0.96, 1.45, 0.1), d), mats.timberDark, [0, 0.94, 0.35]);
  addPart(palace, trackGeo(new THREE.BoxGeometry(0.45, 0.78, 0.06), d), mats.windowGlow, [-1.52, 1.54, 0.36]);
  addPart(palace, trackGeo(new THREE.BoxGeometry(0.45, 0.78, 0.06), d), mats.windowGlow, [1.52, 1.54, 0.36]);

  for (const hx of [-2.48, 2.48]) {
    addPart(palace, trackGeo(new THREE.BoxGeometry(1.38, 0.36, 1.7), d), mats.bushFoliage, [hx, 0.24, 1.98]);
    addPart(palace, trackGeo(new THREE.BoxGeometry(0.88, 0.42, 1.15), d), mats.flowerPetal, [hx, 0.26, 1.98]);
  }

  addPart(palace, trackGeo(new THREE.CylinderGeometry(0.86, 0.98, 0.26, 14), d), mats.darkStone, [0, 0.21, 1.98]);
  addPart(palace, trackGeo(new THREE.CylinderGeometry(0.76, 0.76, 0.05, 14), d), mats.water, [0, 0.33, 1.98]);
  addPart(palace, trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 0.72, 8), d), mats.plasterWall, [0, 0.58, 1.98]);
  addPart(palace, trackGeo(new THREE.CylinderGeometry(0.42, 0.22, 0.14, 12), d), mats.plasterWall, [0, 0.92, 1.98]);
  addPart(palace, trackGeo(new THREE.SphereGeometry(0.11, 8, 6), d), mats.brass, [0, 1.12, 1.98]);

  const palaceSkips = new Set<THREE.Object3D>();
  for (const gx of [-1.1, 1.1]) {
    const guard = buildTownPerson(mats, d, {
      tunic: mats.townBannerPrimary,
      pants: mats.modernCharcoal,
      helmet: true,
      shield: true,
      spear: true,
    });
    guard.root.position.set(gx, 0.08, 0.92);
    palace.add(guard.root);
    palaceSkips.add(guard.root);
    royalGuardObjects.push(guard.root);
    npcs.push({ kind: 'guard', ...guard, phase: gx + 1.5 });
  }
  for (const [nx, nz, rot, mat] of [
    [-1.42, 2.05, 0.65, mats.brass],
    [1.42, 2.2, -0.75, mats.terracottaRoof],
    [-1.15, 2.65, -2.4, mats.plasterWall],
  ] as [number, number, number, THREE.Material][]) {
    const noble = buildTownPerson(mats, d, { tunic: mat, pants: mats.walkerPants });
    noble.root.position.set(nx, 0.08, nz);
    noble.root.rotation.y = rot;
    palace.add(noble.root);
    palaceSkips.add(noble.root);
    npcs.push({ kind: 'villager', ...noble, phase: nx * 2.1 });
  }

  const royalHorse = buildArticulatedEquine(mats, d, mats.horseWhiteCoat, {
    saddled: true,
    blanketMat: mats.townBannerAccent,
  });
  royalHorse.root.position.set(2.35, 0.08, 2.35);
  royalHorse.root.rotation.y = -0.65;
  palace.add(royalHorse.root);
  palaceSkips.add(royalHorse.root);

  registerGroup(palace, -25.8, -4.4, 4.9, palaceSkips);
  addRoadSpur(-14.1, -4.4, -22.4, -4.4, 1.25);

  // =========================================================================
  // 2B. NORTHERN GOVERNOR'S PALACE & CIVIC CLOCK HALL (-6.6, -18.0)
  // =========================================================================
  const govPalace = new THREE.Group();
  govPalace.position.set(-6.6, 0, -18.0);

  addPart(govPalace, trackGeo(new THREE.BoxGeometry(6.4, 0.08, 5.4), d), mats.cobbleStone, [0, 0.04, 0]);
  addPart(govPalace, trackGeo(new THREE.BoxGeometry(4.9, 0.16, 2.9), d), mats.darkStone, [0, 0.12, -0.75]);

  addPart(govPalace, trackGeo(new THREE.BoxGeometry(3.5, 2.2, 2.25), d), mats.warmOchreWall, [0, 1.26, -0.82]);
  addPart(govPalace, trackGeo(new THREE.BoxGeometry(1.15, 1.88, 2.05), d), mats.plasterWall, [-2.2, 1.12, -0.75]);
  addPart(govPalace, trackGeo(new THREE.BoxGeometry(1.15, 1.88, 2.05), d), mats.plasterWall, [2.2, 1.12, -0.75]);
  addPart(govPalace, trackGeo(new THREE.ConeGeometry(0.95, 0.88, 4), d), mats.slateRoof, [-2.2, 2.46, -0.75], [0, Math.PI / 4, 0]);
  addPart(govPalace, trackGeo(new THREE.ConeGeometry(0.95, 0.88, 4), d), mats.slateRoof, [2.2, 2.46, -0.75], [0, Math.PI / 4, 0]);

  addPart(govPalace, trackGeo(new THREE.BoxGeometry(1.48, 1.44, 1.38), d), mats.plasterWall, [0, 3.0, -0.75]);
  addPart(govPalace, trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 14), d), mats.brass, [0, 3.1, -0.05], [Math.PI / 2, 0, 0]);
  addPart(govPalace, trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 14), d), mats.windowGlow, [0, 3.1, -0.045], [Math.PI / 2, 0, 0]);
  addPart(govPalace, trackGeo(new THREE.SphereGeometry(0.88, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), d), mats.slateRoof, [0, 3.68, -0.75]);
  addPart(govPalace, trackGeo(new THREE.CylinderGeometry(0.04, 0.06, 0.65, 6), d), mats.brass, [0, 4.72, -0.75]);

  for (const cx of [-1.05, -0.45, 0.45, 1.05]) {
    addPart(govPalace, trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 1.78, 8), d), mats.plasterWall, [cx, 1.08, 0.45]);
  }
  addPart(govPalace, trackGeo(new THREE.BoxGeometry(2.7, 0.2, 0.56), d), mats.brass, [0, 2.02, 0.43]);
  addPart(govPalace, trackGeo(new THREE.BoxGeometry(0.76, 1.26, 0.08), d), mats.timberDark, [0, 0.84, 0.29]);
  addPart(govPalace, trackGeo(new THREE.CylinderGeometry(0.68, 0.78, 0.2, 12), d), mats.darkStone, [0, 0.16, 1.78]);
  addPart(govPalace, trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 0.05, 12), d), mats.water, [0, 0.25, 1.78]);

  const govSkips = new Set<THREE.Object3D>();
  for (const gx of [-1.15, 1.15]) {
    const cg = buildTownPerson(mats, d, {
      tunic: mats.townBannerPrimary,
      pants: mats.walkerPants,
      helmet: true,
      spear: true,
    });
    cg.root.position.set(gx, 0.08, 0.94);
    govPalace.add(cg.root);
    govSkips.add(cg.root);
    royalGuardObjects.push(cg.root);
    npcs.push({ kind: 'guard', ...cg, phase: gx + 3.1 });
  }

  registerGroup(govPalace, -6.6, -18.0, 4.3, govSkips);
  addRoadSpur(-6.6, -10.8, -6.6, -15.2, 1.05);

  // =========================================================================
  // 3. FORTIFIED ARMY BARRACKS & GARRISON FORTRESS (23.2, -16.8)
  // =========================================================================
  const barracks = new THREE.Group();
  barracks.position.set(23.2, 0, -16.8);
  barracks.rotation.y = -Math.PI * 0.25;

  const paradePad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.0, 0.04, 6.0), d), mats.dirtPath);
  paradePad.position.set(0, 0.02, 0);
  barracks.add(paradePad);

  addPart(barracks, trackGeo(new THREE.BoxGeometry(4.2, 1.68, 1.88), d), mats.darkStone, [0, 0.86, -1.68]);
  addPart(barracks, trackGeo(new THREE.BoxGeometry(4.4, 0.14, 2.08), d), mats.timberDark, [0, 1.7, -1.68]);
  addPart(barracks, trackGeo(new THREE.ConeGeometry(2.85, 1.04, 4), d), mats.slateRoof, [0, 2.22, -1.68], [0, Math.PI / 4, 0], [1.18, 1, 0.65]);
  addPart(barracks, trackGeo(new THREE.BoxGeometry(0.58, 0.96, 0.08), d), mats.timberDark, [0, 0.52, -0.73]);
  addPart(barracks, trackGeo(new THREE.BoxGeometry(0.34, 0.38, 0.06), d), mats.windowGlow, [-1.45, 1.06, -0.73]);
  addPart(barracks, trackGeo(new THREE.BoxGeometry(0.34, 0.38, 0.06), d), mats.windowGlow, [1.45, 1.06, -0.73]);
  for (const sx of [-0.95, -0.52, 0.52, 0.95]) {
    addPart(barracks, trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 8), d), mats.townBannerPrimary, [sx, 1.16, -0.72], [Math.PI / 2, 0, 0]);
  }

  for (const gx of [-1.25, 1.25]) {
    addPart(barracks, trackGeo(new THREE.BoxGeometry(1.04, 2.6, 1.04), d), mats.darkStone, [gx, 1.3, 2.38]);
    addPart(barracks, trackGeo(new THREE.ConeGeometry(0.86, 0.8, 4), d), mats.terracottaRoof, [gx, 3.0, 2.38], [0, Math.PI / 4, 0]);
    addPart(barracks, trackGeo(new THREE.BoxGeometry(0.28, 0.55, 0.04), d), mats.townBannerPrimary, [gx, 1.9, 2.91]);
  }
  addPart(barracks, trackGeo(new THREE.BoxGeometry(1.68, 0.34, 0.45), d), mats.timberDark, [0, 2.18, 2.38]);

  addPart(barracks, trackGeo(new THREE.BoxGeometry(1.2, 3.1, 1.2), d), mats.darkStone, [2.62, 1.55, -1.8]);
  addPart(barracks, trackGeo(new THREE.ConeGeometry(1.0, 0.9, 4), d), mats.terracottaRoof, [2.62, 3.55, -1.8], [0, Math.PI / 4, 0]);
  addPart(barracks, trackGeo(new THREE.CylinderGeometry(0.03, 0.04, 0.78, 6), d), mats.timberDark, [2.62, 4.2, -1.8]);
  addPart(barracks, trackGeo(new THREE.BoxGeometry(0.5, 0.28, 0.03), d), mats.townBannerAccent, [2.88, 4.38, -1.8]);

  for (const fx of [-3.1, 3.1]) {
    addPart(barracks, trackGeo(new THREE.BoxGeometry(0.22, 0.94, 4.15), d), mats.timberDark, [fx, 0.48, 0.35]);
  }
  addPart(barracks, trackGeo(new THREE.BoxGeometry(1.42, 0.94, 0.22), d), mats.timberDark, [-2.45, 0.48, 2.38]);
  addPart(barracks, trackGeo(new THREE.BoxGeometry(1.42, 0.94, 0.22), d), mats.timberDark, [2.45, 0.48, 2.38]);

  addPart(barracks, trackGeo(new THREE.BoxGeometry(1.48, 0.06, 2.35), d), mats.thatchRoof, [-2.28, 0.06, -0.05]);
  const warhorseA = buildArticulatedEquine(mats, d, mats.horseBayCoat, {
    saddled: true,
    blanketMat: mats.townBannerPrimary,
  });
  warhorseA.root.position.set(-2.28, 0.08, 0.55);
  warhorseA.root.rotation.y = 0.65;
  barracks.add(warhorseA.root);

  const warhorseB = buildArticulatedEquine(mats, d, mats.horseCoat, {
    saddled: true,
    blanketMat: mats.townBannerPrimary,
  });
  warhorseB.root.position.set(-2.28, 0.08, -0.68);
  warhorseB.root.rotation.y = 0.85;
  barracks.add(warhorseB.root);

  const siege = new THREE.Group();
  siege.position.set(2.25, 0.04, 1.35);
  siege.rotation.y = -0.35;
  addPart(siege, trackGeo(new THREE.BoxGeometry(0.75, 0.16, 0.95), d), mats.timberDark, [0, 0.08, 0]);
  addPart(siege, trackGeo(new THREE.BoxGeometry(0.14, 0.55, 0.14), d), mats.timberWarm, [0, 0.38, 0.15]);
  addPart(siege, trackGeo(new THREE.BoxGeometry(0.12, 0.12, 0.85), d), mats.timberDark, [0, 0.62, 0.05], [-0.25, 0, 0]);
  addPart(siege, trackGeo(new THREE.BoxGeometry(0.95, 0.08, 0.1), d), mats.timberWarm, [0, 0.68, 0.35]);
  barracks.add(siege);

  for (let i = 0; i < 3; i++) {
    const tz = -0.5 + i * 0.68;
    addPart(barracks, trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12), d), mats.thatchRoof, [2.38, 0.66, tz], [0, 0, Math.PI / 2]);
    addPart(barracks, trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 12), d), mats.terracottaRoof, [2.37, 0.66, tz], [0, 0, Math.PI / 2]);
    addPart(barracks, trackGeo(new THREE.BoxGeometry(0.08, 0.7, 0.08), d), mats.timberDark, [2.43, 0.35, tz]);
  }

  addPart(barracks, trackGeo(new THREE.BoxGeometry(0.95, 0.75, 0.18), d), mats.timberWarm, [-1.65, 0.4, -0.55]);
  addPart(barracks, trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 1.05, 8), d), mats.thatchRoof, [-1.15, 0.56, 0.58]);
  addPart(barracks, trackGeo(new THREE.BoxGeometry(0.7, 0.12, 0.12), d), mats.timberDark, [-1.15, 0.82, 0.58]);

  const sparA = buildTownPerson(mats, d, { tunic: mats.townBannerPrimary, pants: mats.modernCharcoal, helmet: true, shield: true, spear: true });
  sparA.root.position.set(-0.45, 0.04, 0.55);
  sparA.root.rotation.y = Math.PI / 2;
  barracks.add(sparA.root);
  royalGuardObjects.push(sparA.root);
  npcs.push({ kind: 'soldier_spar', ...sparA, phase: 0.0 });

  const sparB = buildTownPerson(mats, d, { tunic: mats.modernCharcoal, pants: mats.walkerPants, helmet: true, shield: true, spear: true });
  sparB.root.position.set(0.65, 0.04, 0.55);
  sparB.root.rotation.y = -Math.PI / 2;
  barracks.add(sparB.root);
  royalGuardObjects.push(sparB.root);
  npcs.push({ kind: 'soldier_spar', ...sparB, phase: Math.PI });

  const barracksSkips = new Set<THREE.Object3D>([
    warhorseA.root,
    warhorseB.root,
    sparA.root,
    sparB.root,
  ]);
  for (const gx of [-0.62, 0.62]) {
    const sentry = buildTownPerson(mats, d, { tunic: mats.townBannerPrimary, pants: mats.modernCharcoal, helmet: true, spear: true });
    sentry.root.position.set(gx, 0.04, 2.78);
    barracks.add(sentry.root);
    barracksSkips.add(sentry.root);
    royalGuardObjects.push(sentry.root);
    npcs.push({ kind: 'guard', ...sentry, phase: gx + 2.4 });
  }

  registerGroup(barracks, 23.2, -16.8, 4.9, barracksSkips);
  addRoadSpur(11.6, -10.8, 20.6, -14.8, 1.05);

  // =========================================================================
  // 4. SOCIAL GATHERING PLACES: FESTIVAL COMMONS (-5.2, 5.2) & TAVERN (1.6, 7.4)
  // =========================================================================
  const festival = new THREE.Group();
  festival.position.set(-5.2, 0, 5.2);

  addPart(festival, trackGeo(new THREE.CylinderGeometry(2.85, 2.95, 0.05, 8), d), mats.cobbleStone, [0, 0.025, 0]);
  addPart(festival, trackGeo(new THREE.CylinderGeometry(1.18, 1.28, 0.22, 8), d), mats.timberWarm, [-0.55, 0.14, -0.35]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addPart(festival, trackGeo(new THREE.CylinderGeometry(0.04, 0.045, 1.28, 6), d), mats.timberDark, [-0.55 + Math.cos(a) * 0.95, 0.85, -0.35 + Math.sin(a) * 0.95]);
  }
  addPart(festival, trackGeo(new THREE.ConeGeometry(1.45, 0.88, 8), d), mats.terracottaRoof, [-0.55, 1.9, -0.35]);
  addPart(festival, trackGeo(new THREE.OctahedronGeometry(0.14, 0), d), mats.windowGlow, [-0.55, 2.4, -0.35]);

  const festivalSkips = new Set<THREE.Object3D>();
  const banquetDefs: { tx: number; tz: number; rot: number; tunic: THREE.Material; phase: number }[] = [
    { tx: 1.28, tz: -0.45, rot: 0.25, tunic: mats.walkerJacket, phase: 0.9 },
    { tx: 1.02, tz: 1.18, rot: -0.35, tunic: mats.plasterWall, phase: 2.6 },
  ];
  banquetDefs.forEach(({ tx, tz, rot, tunic, phase }) => {
    const tbl = new THREE.Group();
    tbl.position.set(tx, 0.05, tz);
    tbl.rotation.y = rot;
    addPart(tbl, trackGeo(new THREE.BoxGeometry(1.05, 0.07, 0.56), d), mats.timberWarm, [0, 0.42, 0]);
    addPart(tbl, trackGeo(new THREE.BoxGeometry(0.1, 0.42, 0.44), d), mats.timberDark, [-0.38, 0.21, 0]);
    addPart(tbl, trackGeo(new THREE.BoxGeometry(0.1, 0.42, 0.44), d), mats.timberDark, [0.38, 0.21, 0]);
    addPart(tbl, trackGeo(new THREE.BoxGeometry(0.95, 0.06, 0.24), d), mats.timberDark, [0, 0.22, 0.48]);
    addPart(tbl, trackGeo(new THREE.BoxGeometry(0.1, 0.22, 0.18), d), mats.timberDark, [-0.36, 0.11, 0.48]);
    addPart(tbl, trackGeo(new THREE.BoxGeometry(0.1, 0.22, 0.18), d), mats.timberDark, [0.36, 0.11, 0.48]);
    addPart(tbl, trackGeo(new THREE.BoxGeometry(0.95, 0.06, 0.24), d), mats.timberDark, [0, 0.22, -0.48]);
    addPart(tbl, trackGeo(new THREE.BoxGeometry(0.1, 0.22, 0.18), d), mats.timberDark, [-0.36, 0.11, -0.48]);
    addPart(tbl, trackGeo(new THREE.BoxGeometry(0.1, 0.22, 0.18), d), mats.timberDark, [0.36, 0.11, -0.48]);
    addPart(tbl, trackGeo(new THREE.CylinderGeometry(0.05, 0.045, 0.11, 6), d), mats.brass, [-0.24, 0.51, 0.05]);
    addPart(tbl, trackGeo(new THREE.CylinderGeometry(0.05, 0.045, 0.11, 6), d), mats.terracottaRoof, [0.22, 0.51, -0.05]);

    const guest = buildTownPerson(mats, d, { tunic, pants: mats.walkerPants }, true);
    guest.root.position.set(0, 0.23, 0.48);
    guest.root.rotation.y = Math.PI;
    tbl.add(guest.root);
    festivalSkips.add(guest.root);
    npcs.push({ kind: 'villager', ...guest, phase });

    festival.add(tbl);
  });

  const bard = buildTownPerson(mats, d, { tunic: mats.brass, pants: mats.walkerPants, hat: mats.terracottaRoof, lute: true });
  bard.root.position.set(-0.55, 0.25, -0.25);
  bard.root.rotation.y = 0.55;
  festival.add(bard.root);
  festivalSkips.add(bard.root);
  npcs.push({ kind: 'performer', ...bard, phase: 0.2 });

  const dancer = buildTownPerson(mats, d, { tunic: mats.warmOchreWall, pants: mats.walkerPants });
  dancer.root.position.set(0.15, 0.05, 0.55);
  dancer.root.rotation.y = -0.8;
  festival.add(dancer.root);
  festivalSkips.add(dancer.root);
  npcs.push({ kind: 'performer', ...dancer, phase: 1.7 });

  registerGroup(festival, -5.2, 5.2, 3.5, festivalSkips);
  addRoadSpur(-5.2, 5.2, -1.1, 5.8, 0.9);

  // Town Inn & Seaside Tavern Courtyard (1.6, 7.4)
  const tavern = new THREE.Group();
  tavern.position.set(1.6, 0, 7.4);
  tavern.rotation.y = -1.35;
  const innHouse = buildResidentialHouse(mats, d, 0);
  innHouse.scale.setScalar(1.14);
  tavern.add(innHouse);
  addPart(tavern, trackGeo(new THREE.BoxGeometry(0.07, 1.38, 0.07), d), mats.timberDark, [0.85, 0.69, 0.92]);
  addPart(tavern, trackGeo(new THREE.BoxGeometry(0.5, 0.06, 0.06), d), mats.timberDark, [1.06, 1.32, 0.92]);
  addPart(tavern, trackGeo(new THREE.BoxGeometry(0.42, 0.26, 0.04), d), mats.brass, [1.12, 1.15, 0.92]);
  addPart(tavern, trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.36, 8), d), mats.timberWarm, [-0.72, 0.18, 0.98]);
  addPart(tavern, trackGeo(new THREE.BoxGeometry(0.85, 0.06, 0.42), d), mats.timberWarm, [0.05, 0.4, 1.45]);
  addPart(tavern, trackGeo(new THREE.BoxGeometry(0.08, 0.38, 0.32), d), mats.timberDark, [-0.28, 0.19, 1.45]);
  addPart(tavern, trackGeo(new THREE.BoxGeometry(0.08, 0.38, 0.32), d), mats.timberDark, [0.38, 0.19, 1.45]);

  const innkeeper = buildTownPerson(mats, d, { tunic: mats.plasterWall, pants: mats.walkerPants });
  innkeeper.root.position.set(0.58, 0, 1.15);
  tavern.add(innkeeper.root);
  npcs.push({ kind: 'merchant', ...innkeeper, phase: 1.1 });

  registerGroup(tavern, 1.6, 7.4, 2.8, new Set([innkeeper.root]));
  addRoadSpur(1.6, 7.4, -1.1, 7.6, 0.88);

  // =========================================================================
  // 5. TOWN BLACKSMITH FORGE (5.6, -15.2) & STONE-OVEN TOWN BAKERY (0.4, -18.8)
  // =========================================================================
  const smithy = new THREE.Group();
  smithy.position.set(5.6, 0, -15.2);
  smithy.rotation.y = 0.05;
  const smithPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.9, 0.04, 2.3), d), mats.cobbleStone);
  smithPad.position.set(0, 0.02, 0);
  smithy.add(smithPad);
  addPart(smithy, trackGeo(new THREE.BoxGeometry(2.05, 1.28, 1.18), d), mats.darkStone, [0, 0.65, -0.38]);
  addPart(smithy, trackGeo(new THREE.BoxGeometry(2.3, 0.12, 1.78), d), mats.slateRoof, [0, 1.34, -0.1], [0.18, 0, 0]);
  addPart(smithy, trackGeo(new THREE.BoxGeometry(0.48, 0.4, 0.12), d), mats.fireFlame, [-0.45, 0.45, 0.22]);
  addPart(smithy, trackGeo(new THREE.BoxGeometry(0.38, 0.34, 0.22), d), mats.castIron, [0.22, 0.2, 0.45]);
  const smithNpc = buildTownPerson(mats, d, { tunic: mats.timberDark, pants: mats.walkerPants, hammer: true });
  smithNpc.root.position.set(0.22, 0.04, 0.05);
  smithy.add(smithNpc.root);
  npcs.push({ kind: 'smith', ...smithNpc, phase: 0.4 });
  registerGroup(smithy, 5.6, -15.2, 2.6, new Set([smithNpc.root]));
  addRoadSpur(5.6, -10.8, 5.6, -13.9, 0.88);

  const bakery = new THREE.Group();
  bakery.position.set(0.4, 0, -18.8);
  const bakeHouse = buildResidentialHouse(mats, d, 1);
  bakery.add(bakeHouse);
  addPart(bakery, trackGeo(new THREE.CylinderGeometry(0.48, 0.56, 0.52, 10), d), mats.darkStone, [1.02, 0.26, 0.15]);
  addPart(bakery, trackGeo(new THREE.SphereGeometry(0.48, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), d), mats.terracottaRoof, [1.02, 0.5, 0.15]);
  addPart(bakery, trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.72, 6), d), mats.darkStone, [1.02, 1.05, 0.15]);
  addPart(bakery, trackGeo(new THREE.BoxGeometry(0.26, 0.2, 0.1), d), mats.fireFlame, [1.02, 0.36, 0.58]);
  addPart(bakery, trackGeo(new THREE.BoxGeometry(0.75, 0.42, 0.38), d), mats.timberWarm, [-0.55, 0.21, 0.96]);
  addPart(bakery, trackGeo(new THREE.SphereGeometry(0.11, 8, 6), d), mats.thatchRoof, [-0.66, 0.47, 0.96], [0, 0, 0], [1.2, 0.65, 0.85]);
  addPart(bakery, trackGeo(new THREE.SphereGeometry(0.11, 8, 6), d), mats.thatchRoof, [-0.42, 0.47, 0.96], [0, 0, 0], [1.2, 0.65, 0.85]);
  const baker = buildTownPerson(mats, d, { tunic: mats.plasterWall, pants: mats.walkerPants, hat: mats.sailCanvas });
  baker.root.position.set(0.55, 0, 1.02);
  bakery.add(baker.root);
  npcs.push({ kind: 'merchant', ...baker, phase: 1.8 });
  registerGroup(bakery, 0.4, -18.8, 2.6, new Set([baker.root]));
  addRoadSpur(0.2, -10.8, 0.4, -17.3, 0.88);

  // =========================================================================
  // 6. STONE & TIMBER TOWN GATE ARCHWAYS (wide & tall for mounted rider)
  // =========================================================================
  const northGate = buildTownGateArchway(mats, d);
  northGate.position.set(0.1, 0, -6.5);
  northGate.rotation.y = -0.02;
  registerGroup(northGate, 0.1, -6.5, 2.1);

  const westRoyalGate = buildTownGateArchway(mats, d);
  westRoyalGate.position.set(-18.2, 0, -4.4);
  westRoyalGate.rotation.y = Math.PI / 2;
  registerGroup(westRoyalGate, -18.2, -4.4, 2.1);

  // =========================================================================
  // 7. SPACED-OUT DEVELOPED TOWNHOUSES + AUTHENTIC THATCHED HUTS HAMLETS
  // =========================================================================
  const dwellingSpecs: {
    x: number;
    z: number;
    rotY: number;
    kind: 'hut' | 'house';
    spurTo?: [number, number];
  }[] = [
    // North & Northwest Estates
    { x: -23.2, z: -14.8, rotY: 0.62, kind: 'house', spurTo: [-15.2, -11.8] },
    { x: -20.4, z: -21.2, rotY: 0.35, kind: 'hut' },
    { x: -13.6, z: -21.8, rotY: 0.15, kind: 'house' },
    { x: -2.8, z: -23.6, rotY: -0.2, kind: 'hut' },
    { x: 6.4, z: -22.8, rotY: -0.1, kind: 'house' },
    { x: 14.2, z: -21.6, rotY: -0.45, kind: 'hut' },

    // East Harbor & Meadow Quarter
    { x: 26.2, z: -9.8, rotY: -1.35, kind: 'house' },
    { x: 25.6, z: 1.4, rotY: -1.65, kind: 'hut' },
    { x: 21.2, z: 5.4, rotY: -1.3, kind: 'house', spurTo: [11.6, 2.6] },
    { x: 19.2, z: 7.4, rotY: -1.9, kind: 'hut' },

    // West Commons Thatched Hamlet
    { x: -24.8, z: 4.8, rotY: 1.35, kind: 'hut', spurTo: [-14.8, 4.8] },
    { x: -26.4, z: 11.2, rotY: 1.05, kind: 'hut' },
    { x: -14.8, z: 6.2, rotY: 1.15, kind: 'house' },

    // Southern Harbor Island Settlements (safely inside dry island core)
    { x: -8.2, z: 29.8, rotY: 2.85, kind: 'hut' },
    { x: -5.8, z: 27.4, rotY: 2.95, kind: 'house' },
    { x: 8.4, z: 29.6, rotY: -2.9, kind: 'hut' },
    { x: 17.2, z: 29.2, rotY: -2.4, kind: 'house' },
  ];

  dwellingSpecs.forEach((spec, idx) => {
    const model =
      spec.kind === 'hut'
        ? buildVillageHut(mats, d, idx)
        : buildResidentialHouse(mats, d, idx);
    model.position.set(spec.x, 0, spec.z);
    model.rotation.y = spec.rotY;
    registerGroup(model, spec.x, spec.z, 2.3);
    if (spec.spurTo) {
      addRoadSpur(spec.x, spec.z, spec.spurTo[0], spec.spurTo[1], 0.78);
    }
  });

  // =========================================================================
  // 8. DEDICATED NON-OVERLAPPING PATROL & PROMENADE LOOPS
  // =========================================================================
  const patrolRoutes: {
    waypoints: [number, number][];
    kind: 'patrol' | 'walker';
    tunic: THREE.Material;
    speed: number;
  }[] = [
    {
      // Loop 1: Barracks approach patrol
      kind: 'patrol',
      tunic: mats.townBannerPrimary,
      speed: 1.15,
      waypoints: [
        [15.4, -11.4],
        [17.4, -14.2],
        [15.8, -17.2],
        [14.2, -14.4],
      ],
    },
    {
      // Loop 2: Grand Market South Promenade
      kind: 'walker',
      tunic: mats.walkerJacket,
      speed: 0.98,
      waypoints: [
        [3.4, 0.2],
        [8.8, 0.2],
        [8.8, -0.75],
        [3.4, -0.75],
      ],
    },
    {
      // Loop 3: Western Royal Palace Gate promenade (glides cleanly through archway)
      kind: 'walker',
      tunic: mats.warmOchreWall,
      speed: 0.92,
      waypoints: [
        [-16.4, -3.75],
        [-20.2, -3.75],
        [-20.2, -5.05],
        [-16.4, -5.05],
      ],
    },
    {
      // Loop 4: North-West Lane garrison patrol (south shoulder clear of Royal Coach boulevard)
      kind: 'patrol',
      tunic: mats.townBannerAccent,
      speed: 1.08,
      waypoints: [
        [-12.6, -8.8],
        [-7.8, -8.8],
        [-7.8, -9.5],
        [-12.6, -9.5],
      ],
    },
    {
      // Loop 5: South Coastal Boulevard boardwalk stroller
      kind: 'walker',
      tunic: mats.plasterWall,
      speed: 0.9,
      waypoints: [
        [-7.2, 13.8],
        [-3.4, 13.8],
        [-3.4, 11.4],
        [-7.2, 11.4],
      ],
    },
    {
      // Loop 6: Civic Plaza stroller north of North Gate
      kind: 'walker',
      tunic: mats.brass,
      speed: 0.94,
      waypoints: [
        [-2.4, -11.8],
        [2.2, -11.8],
        [2.2, -14.8],
        [-2.4, -14.8],
      ],
    },
  ];

  patrolRoutes.forEach((pr, idx) => {
    const start = pr.waypoints[0];
    const p = buildTownPerson(mats, d, {
      tunic: pr.tunic,
      pants: mats.walkerPants,
      helmet: pr.kind === 'patrol',
      spear: pr.kind === 'patrol',
      basket: pr.kind === 'walker' && idx % 2 === 1,
    });
    p.root.position.set(start[0], 0, start[1]);
    scene.add(p.root);
    eraContainers.day.push(p.root);
    if (pr.kind === 'patrol') {
      royalGuardObjects.push(p.root);
    }
    npcs.push({
      kind: pr.kind,
      ...p,
      phase: idx * 1.3,
      waypoints: pr.waypoints,
      wpIdx: 1,
      speed: pr.speed,
    });
  });

  // =========================================================================
  // 9. WOODLAND HUNTERS TRACKING GAME ALONG OUTER COASTAL WOODS
  // =========================================================================
  const hunterRoutes: [number, number][][] = [
    [
      [-23.2, -18.6],
      [-20.4, -16.8],
      [-21.2, -20.2],
    ],
    [
      [21.6, -11.2],
      [24.4, -9.6],
      [22.8, -13.2],
    ],
    [
      [22.8, 1.8],
      [25.6, -0.4],
      [24.2, 3.8],
    ],
    [
      [-23.6, 13.6],
      [-25.8, 12.4],
      [-24.2, 15.2],
    ],
  ];

  hunterRoutes.forEach((wps, idx) => {
    const start = wps[0];
    const hunter = buildTownPerson(mats, d, {
      tunic: idx % 2 === 0 ? mats.mossRoof : mats.timberWarm,
      pants: mats.walkerPants,
      hat: mats.pineFoliage,
      bow: true,
    });
    hunter.root.position.set(start[0], 0, start[1]);
    scene.add(hunter.root);
    eraContainers.day.push(hunter.root);
    npcs.push({
      kind: 'hunter',
      ...hunter,
      phase: idx * 1.9,
      waypoints: wps,
      wpIdx: 1,
      speed: 0.96,
    });
  });

  // =========================================================================
  // 10. ANIMATED HORSE-DRAWN TOWN CARRIAGES (ROYAL COACH, MARKET WAGON & BRIDGE PHAETON)
  // =========================================================================
  const carriageRoutes: {
    variant: 'royal_coach' | 'merchant_wagon' | 'town_phaeton';
    waypoints: [number, number][];
    speed: number;
    phase: number;
  }[] = [
    {
      // 1. Royal Noble Twin-Horse Coach cruising the North Grand Boulevard
      variant: 'royal_coach',
      speed: 1.75,
      phase: 0.4,
      waypoints: [
        [-14.6, -11.4],
        [-6.6, -11.4],
        [0.2, -11.4],
        [11.2, -11.4],
        [11.2, -10.2],
        [0.2, -10.2],
        [-6.6, -10.2],
        [-14.6, -10.2],
      ],
    },
    {
      // 2. Covered Merchant Supply Carriage running between Sea Port, Market Intel & BI Windmill
      variant: 'merchant_wagon',
      speed: 1.5,
      phase: 1.9,
      waypoints: [
        [13.4, 11.1],
        [11.6, 10.6],
        [11.6, 2.6],
        [19.2, -3.1],
        [12.0, -9.6],
        [19.2, -3.1],
        [11.6, 2.6],
        [11.6, 10.6],
      ],
    },
    {
      // 3. Coastal Promenade Phaeton crossing the Sea-Channel Bridge onto Harbor Island
      variant: 'town_phaeton',
      speed: 1.6,
      phase: 3.2,
      waypoints: [
        [-8.4, 12.8],
        [-2.5, 12.6],
        [-2.5, 14.4],
        [-2.5, 21.2],
        [-2.5, 23.8],
        [0.4, 23.8],
        [11.2, 23.1],
        [0.4, 23.8],
        [-2.5, 23.8],
        [-9.6, 24.4],
        [-2.5, 23.8],
        [-2.5, 21.2],
        [-2.5, 14.4],
        [-2.5, 12.6],
      ],
    },
  ];

  carriageRoutes.forEach((cr) => {
    const built = buildTownCarriageRig(mats, d, cr.variant);
    const start = cr.waypoints[0];
    const next = cr.waypoints[1];
    built.root.position.set(start[0], 0, start[1]);
    built.root.rotation.y = Math.atan2(next[0] - start[0], next[1] - start[1]);
    setShadow(built.root, useShadows, false);
    scene.add(built.root);
    eraContainers.day.push(built.root);
    carriages.push({
      ...built,
      waypoints: cr.waypoints,
      wpIdx: 1,
      speed: cr.speed,
      phase: cr.phase,
    });
  });

  // Clear flat meadow reserve for Land Tribal Battalion battles, cavalry flanks & siege camps
  exclusionZones.push({ x: 17.2, z: -8.8, radius: 5.4 });

  // =========================================================================
  // 11. PIRATE TOWN OCCUPATION OVERLAY (visible only when Pirates rule water)
  // =========================================================================
  const pirateTownGroup = new THREE.Group();
  pirateTownGroup.visible = false;

  const addTownJollyFlag = (px: number, py: number, pz: number, sc = 1, rotY = 0) => {
    const fg = new THREE.Group();
    fg.position.set(px, py, pz);
    fg.rotation.y = rotY;
    addPart(fg, trackGeo(new THREE.CylinderGeometry(0.036 * sc, 0.048 * sc, 1.75 * sc, 6), d), mats.pirateHull, [0, 0.88 * sc, 0]);
    addPart(fg, trackGeo(new THREE.BoxGeometry(0.045 * sc, 0.54 * sc, 0.84 * sc), d), mats.pirateFlagMat, [0, 1.44 * sc, 0.42 * sc]);
    addPart(fg, trackGeo(new THREE.SphereGeometry(0.08 * sc, 6, 6), d), mats.sailCanvas, [0, 1.78 * sc, 0]);
    addPart(fg, trackGeo(new THREE.BoxGeometry(0.24 * sc, 0.05 * sc, 0.24 * sc), d), mats.pirateCrimson, [0, 1.12 * sc, 0]);
    pirateTownGroup.add(fg);
  };

  // Landmark Pirate Banners & Skull Standards across the whole town
  addTownJollyFlag(1.35, 0, -1.35, 1.05, 0.6);    // Central Plaza East
  addTownJollyFlag(-1.35, 0, 1.35, 1.05, -0.6);   // Central Plaza West
  addTownJollyFlag(6.4, 2.15, -4.6, 1.25, 0.2);   // Grand Market Obelisk
  addTownJollyFlag(2.15, 0, -1.25, 1.0, 0.8);     // Grand Market Entrance
  addTownJollyFlag(-25.8, 4.9, -3.45, 1.4, 0.0);  // Western Royal Palace Dome
  addTownJollyFlag(-21.6, 0, -6.4, 1.05, 0.4);    // Royal Palace Courtyard
  addTownJollyFlag(-6.6, 4.8, -18.75, 1.35, 0.1); // Governor's Palace Dome
  addTownJollyFlag(23.2, 4.2, -16.8, 1.3, -0.5);  // Barracks Garrison Tower
  addTownJollyFlag(20.6, 0, -14.2, 1.0, -0.4);    // Barracks Gate
  addTownJollyFlag(0.1, 3.55, -6.5, 1.05, 0);     // North Gate Archway
  addTownJollyFlag(-18.2, 3.55, -4.4, 1.05, 1.57); // West Royal Gate Archway
  addTownJollyFlag(-12.6, 4.85, 25.0, 1.35, 0);   // Island Castle Keep

  // Pirate Loot Caches (Treasure Chests, Rum Barrels & Skull Pikes)
  const addLootCache = (lx: number, lz: number, rotY = 0) => {
    const lc = new THREE.Group();
    lc.position.set(lx, 0, lz);
    lc.rotation.y = rotY;
    addPart(lc, trackGeo(new THREE.BoxGeometry(0.56, 0.34, 0.38), d), mats.pirateHull, [0, 0.17, 0]);
    addPart(lc, trackGeo(new THREE.BoxGeometry(0.58, 0.09, 0.4), d), mats.brass, [0, 0.34, 0]);
    addPart(lc, trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.42, 8), d), mats.pirateCrimson, [-0.48, 0.21, 0.1]);
    addPart(lc, trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.42, 8), d), mats.timberDark, [0.46, 0.21, -0.08]);
    addPart(lc, trackGeo(new THREE.CylinderGeometry(0.024, 0.03, 0.95, 5), d), mats.timberDark, [0.35, 0.48, 0.26]);
    addPart(lc, trackGeo(new THREE.SphereGeometry(0.085, 7, 7), d), mats.sailCanvas, [0.35, 0.98, 0.26]);
    pirateTownGroup.add(lc);
  };
  addLootCache(1.6, 1.4, 0.5);      // Central Plaza loot
  addLootCache(5.4, -2.3, -0.4);    // Market loot
  addLootCache(-22.2, -3.2, 0.8);   // Royal Palace loot
  addLootCache(19.6, -13.4, -0.6);  // Barracks gate loot

  // Batch static pirate skull banners, crates & treasure chests before adding animated buccaneers
  mergeStaticGroupByMaterial(pirateTownGroup, d);
  setShadow(pirateTownGroup, useShadows, useShadows);

  // Batch district spur roads into a single dirt surface draw call
  mergeStaticGroupByMaterial(roadSpurGroup, d, { castShadow: false, receiveShadow: useShadows });
  scene.add(roadSpurGroup);
  eraContainers.day.push(roadSpurGroup);

  // 8 Animated Pirate Buccaneer Enforcers stationed at key town posts
  const pirateGuardPosts: { x: number; z: number; rot: number; phase: number }[] = [
    { x: -1.15, z: -1.15, rot: 0.75, phase: 0.2 },
    { x: 1.15, z: 1.15, rot: -2.4, phase: 1.4 },
    { x: 4.8, z: -3.2, rot: 0.35, phase: 2.1 },
    { x: -0.65, z: -5.8, rot: 0.1, phase: 0.9 },
    { x: 0.85, z: -5.8, rot: -0.1, phase: 2.8 },
    { x: -17.4, z: -3.7, rot: 1.55, phase: 1.7 },
    { x: 20.1, z: -14.8, rot: -0.7, phase: 3.1 },
    { x: -5.4, z: -16.8, rot: 0.2, phase: 2.5 },
  ];
  pirateGuardPosts.forEach((pg, idx) => {
    const buccaneer = buildTownPerson(mats, d, {
      tunic: idx % 2 === 0 ? mats.pirateHull : mats.pirateCrimson,
      pants: mats.modernCharcoal,
      hat: idx % 2 === 0 ? mats.pirateHull : mats.pirateCrimson,
      spear: true,
    });
    buccaneer.root.position.set(pg.x, 0, pg.z);
    buccaneer.root.rotation.y = pg.rot;
    pirateTownGroup.add(buccaneer.root);
    npcs.push({ kind: 'guard', ...buccaneer, phase: pg.phase });
  });

  scene.add(pirateTownGroup);
  eraContainers.day.push(pirateTownGroup);

  return {
    npcs,
    carriages,
    exclusionZones,
    extraRoadSegments,
    pirateTownGroup,
    royalGuardObjects,
  };
}
