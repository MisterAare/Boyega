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
  kind: 'merchant' | 'villager' | 'performer' | 'smith' | 'soldier_spar' | 'guard' | 'patrol' | 'walker';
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

export interface BuiltTownDistricts {
  npcs: AnimatedTownNpc[];
  exclusionZones: ExclusionZone[];
  extraRoadSegments: [number, number, number, number][];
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
  const legGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.34, 0.11), d);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.08, seated ? 0.22 : 0.34, 0);
  addPart(leftLeg, legGeo, outfit.pants, [0, -0.15, seated ? 0.12 : 0], [seated ? -1.35 : 0, 0, 0]);
  root.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.08, seated ? 0.22 : 0.34, 0);
  addPart(rightLeg, legGeo, outfit.pants, [0, -0.15, seated ? 0.12 : 0], [seated ? -1.35 : 0, 0, 0]);
  root.add(rightLeg);

  const torso = new THREE.Group();
  torso.position.set(0, seated ? 0.24 : 0.38, 0);
  root.add(torso);

  addPart(torso, trackGeo(new THREE.BoxGeometry(0.32, 0.4, 0.2), d), outfit.tunic, [0, 0.2, 0]);
  addPart(torso, trackGeo(new THREE.SphereGeometry(0.115, 10, 8), d), mats.skin, [0, 0.51, 0]);

  if (outfit.helmet) {
    addPart(torso, trackGeo(new THREE.SphereGeometry(0.132, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), d), mats.modernSteel, [0, 0.52, 0]);
    addPart(torso, trackGeo(new THREE.BoxGeometry(0.05, 0.12, 0.14), d), mats.terracottaRoof, [0, 0.64, -0.02]);
  } else if (outfit.hat) {
    addPart(torso, trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.03, 10), d), outfit.hat, [0, 0.58, 0]);
    addPart(torso, trackGeo(new THREE.ConeGeometry(0.13, 0.13, 10), d), outfit.hat, [0, 0.66, 0]);
  } else {
    addPart(
      torso,
      trackGeo(new THREE.SphereGeometry(0.122, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), d),
      mats.walkerHair,
      [0, 0.52, 0],
    );
  }

  const armGeo = trackGeo(new THREE.BoxGeometry(0.085, 0.28, 0.085), d);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.21, 0.36, 0);
  addPart(leftArm, armGeo, outfit.tunic, [0, -0.12, 0]);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.21, 0.36, 0);
  addPart(rightArm, armGeo, outfit.tunic, [0, -0.12, 0]);
  torso.add(rightArm);

  if (outfit.shield) {
    addPart(leftArm, trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 10), d), mats.terracottaRoof, [-0.05, -0.16, 0.08], [0, 0, Math.PI / 2]);
    addPart(leftArm, trackGeo(new THREE.SphereGeometry(0.05, 6, 6), d), mats.brass, [-0.075, -0.16, 0.08]);
  }
  if (outfit.spear) {
    addPart(rightArm, trackGeo(new THREE.CylinderGeometry(0.016, 0.018, 1.32, 6), d), mats.timberDark, [0, 0.15, 0.09], [0.15, 0, 0]);
    addPart(rightArm, trackGeo(new THREE.ConeGeometry(0.04, 0.16, 4), d), mats.modernSteel, [0, 0.84, 0.19], [0.15, 0, 0]);
  }
  if (outfit.hammer) {
    addPart(rightArm, trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), d), mats.timberWarm, [0, -0.24, 0.18], [Math.PI / 2, 0, 0]);
    addPart(rightArm, trackGeo(new THREE.BoxGeometry(0.12, 0.12, 0.2), d), mats.castIron, [0, -0.24, 0.38]);
  }
  if (outfit.basket) {
    addPart(leftArm, trackGeo(new THREE.CylinderGeometry(0.12, 0.09, 0.16, 8), d), mats.thatchRoof, [-0.04, -0.22, 0.08]);
  }
  if (outfit.lute) {
    addPart(torso, trackGeo(new THREE.SphereGeometry(0.14, 8, 6), d), mats.timberWarm, [0, 0.14, 0.16], [0, 0, 0], [1, 1.2, 0.5]);
    addPart(torso, trackGeo(new THREE.BoxGeometry(0.04, 0.38, 0.04), d), mats.timberDark, [0.16, 0.32, 0.16], [0, 0, -0.65]);
  }

  return { root, torso, leftArm, rightArm, leftLeg, rightLeg };
}

function buildResidentialHouse(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  variant: number,
): THREE.Group {
  const g = new THREE.Group();
  const wallMats = [mats.plasterWall, mats.warmOchreWall, mats.plasterWall, mats.warmOchreWall];
  const roofMats = [mats.terracottaRoof, mats.thatchRoof, mats.slateRoof, mats.terracottaRoof];

  const wallMat = wallMats[variant % wallMats.length];
  const roofMat = roofMats[(variant + 1) % roofMats.length];
  const isTwoStory = variant % 3 === 0;
  const w = 1.65 + (variant % 3) * 0.22;
  const dep = 1.38 + (variant % 2) * 0.22;
  const h = isTwoStory ? 1.85 : 1.28;

  // Stone foundation plinth
  addPart(g, trackGeo(new THREE.BoxGeometry(w + 0.14, 0.22, dep + 0.14), d), mats.darkStone, [0, 0.11, 0]);
  // Main timber-framed body
  addPart(g, trackGeo(new THREE.BoxGeometry(w, h, dep), d), wallMat, [0, 0.22 + h * 0.5, 0]);

  // Timber corner & mid-beam framing
  const postGeo = trackGeo(new THREE.BoxGeometry(0.09, h, 0.09), d);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addPart(g, postGeo, mats.timberDark, [sx * (w * 0.49), 0.22 + h * 0.5, sz * (dep * 0.49)]);
    }
  }
  if (isTwoStory) {
    addPart(g, trackGeo(new THREE.BoxGeometry(w + 0.06, 0.09, dep + 0.06), d), mats.timberDark, [0, 1.15, 0]);
  }

  // Pitched roof (4-sided steep cottage/townhouse roof)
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

  // Chimney on side
  addPart(g, trackGeo(new THREE.BoxGeometry(0.24, 0.72, 0.24), d), mats.darkStone, [w * 0.28, 0.22 + h + 0.42, -dep * 0.16]);

  // Front oak door + stone doorstep + warm glowing windows
  addPart(g, trackGeo(new THREE.BoxGeometry(0.36, 0.66, 0.06), d), mats.timberDark, [0, 0.55, dep * 0.5 + 0.02]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.56, 0.08, 0.26), d), mats.cobbleStone, [0, 0.04, dep * 0.5 + 0.14]);

  const winGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.28, 0.05), d);
  addPart(g, winGeo, mats.windowGlow, [-w * 0.28, 0.72, dep * 0.5 + 0.02]);
  addPart(g, winGeo, mats.windowGlow, [w * 0.28, 0.72, dep * 0.5 + 0.02]);
  if (isTwoStory) {
    addPart(g, winGeo, mats.windowGlow, [-w * 0.24, 1.52, dep * 0.5 + 0.02]);
    addPart(g, winGeo, mats.windowGlow, [w * 0.24, 1.52, dep * 0.5 + 0.02]);
  }

  // Porch flower box / barrel prop
  addPart(g, trackGeo(new THREE.BoxGeometry(0.34, 0.14, 0.14), d), mats.timberWarm, [-w * 0.28, 0.5, dep * 0.5 + 0.08]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.12, 0.11, 0.26, 8), d), mats.timberDark, [w * 0.36, 0.13, dep * 0.5 + 0.18]);

  return g;
}

function buildMarketStall(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  awningMat: THREE.Material,
  goodsKind: number,
): THREE.Group {
  const g = new THREE.Group();
  // Wooden counter + 4 corner awning posts
  addPart(g, trackGeo(new THREE.BoxGeometry(1.38, 0.56, 0.62), d), mats.timberWarm, [0, 0.28, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.46, 0.06, 0.7), d), mats.timberDark, [0, 0.58, 0]);

  const postGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 1.28, 6), d);
  for (const px of [-0.62, 0.62]) {
    for (const pz of [-0.28, 0.28]) {
      addPart(g, postGeo, mats.timberDark, [px, 0.64, pz]);
    }
  }
  // Sloped striped market canopy
  addPart(g, trackGeo(new THREE.BoxGeometry(1.56, 0.07, 0.96), d), awningMat, [0, 1.28, 0.04], [0.22, 0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.56, 0.12, 0.04), d), mats.sailCanvas, [0, 1.15, 0.48]);

  // Display goods on counter
  if (goodsKind % 3 === 0) {
    // Fruit & produce crates
    addPart(g, trackGeo(new THREE.BoxGeometry(0.36, 0.12, 0.34), d), mats.timberDark, [-0.36, 0.67, 0]);
    addPart(g, trackGeo(new THREE.SphereGeometry(0.08, 6, 6), d), mats.fishOrange, [-0.42, 0.76, 0.04]);
    addPart(g, trackGeo(new THREE.SphereGeometry(0.08, 6, 6), d), mats.terracottaRoof, [-0.3, 0.76, -0.04]);
    addPart(g, trackGeo(new THREE.SphereGeometry(0.08, 6, 6), d), mats.brass, [0.2, 0.69, 0.04]);
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.14, 0.11, 0.22, 8), d), mats.thatchRoof, [0.46, 0.72, 0]);
  } else if (goodsKind % 3 === 1) {
    // Cloth bolts & woven baskets
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.44, 8), d), mats.terracottaRoof, [-0.32, 0.68, 0], [0, 0, Math.PI / 2]);
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.44, 8), d), mats.modernGoldTrim, [-0.32, 0.68, 0.19], [0, 0, Math.PI / 2]);
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.44, 8), d), mats.sailCanvas, [0.28, 0.68, 0.06], [0, 0, Math.PI / 2]);
  } else {
    // Bakery loaves & ceramic spice jars
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.12, 0.09, 0.24, 8), d), mats.terracottaRoof, [-0.38, 0.73, 0]);
    addPart(g, trackGeo(new THREE.CylinderGeometry(0.1, 0.08, 0.2, 8), d), mats.warmOchreWall, [-0.12, 0.71, 0.06]);
    addPart(g, trackGeo(new THREE.SphereGeometry(0.11, 8, 6), d), mats.thatchRoof, [0.24, 0.67, 0], [0, 0, 0], [1.3, 0.65, 0.9]);
    addPart(g, trackGeo(new THREE.SphereGeometry(0.1, 8, 6), d), mats.thatchRoof, [0.48, 0.67, -0.06], [0, 0, 0], [1.2, 0.65, 0.9]);
  }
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
  const exclusionZones: ExclusionZone[] = [];
  const extraRoadSegments: [number, number, number, number][] = [];

  const registerGroup = (grp: THREE.Group, cx: number, cz: number, radius: number) => {
    setShadow(grp, useShadows, useShadows);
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
    scene.add(strip);
    eraContainers.day.push(strip);
    extraRoadSegments.push([ax, az, bx, bz]);
  };

  // =========================================================================
  // 1. GRAND TOWN MARKET SQUARE (4.4, -3.8)
  // =========================================================================
  const market = new THREE.Group();
  market.position.set(4.4, 0, -3.8);
  const marketPlaza = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.04, 4.6), d), mats.cobbleStone);
  marketPlaza.position.set(0, 0.02, 0);
  market.add(marketPlaza);

  // Market cross monument + lantern in center
  addPart(market, trackGeo(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 8), d), mats.darkStone, [0, 0.1, 0]);
  addPart(market, trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 1.45, 6), d), mats.timberDark, [0, 0.86, 0]);
  addPart(market, trackGeo(new THREE.OctahedronGeometry(0.14, 0), d), mats.windowGlow, [0, 1.66, 0]);

  const stallDefs: { pos: [number, number]; rotY: number; mat: THREE.Material; goods: number }[] = [
    { pos: [-1.7, -1.5], rotY: 0.15, mat: mats.terracottaRoof, goods: 0 },
    { pos: [0.1, -1.6], rotY: 0, mat: mats.modernPoleGreen, goods: 1 },
    { pos: [1.8, -1.4], rotY: -0.22, mat: mats.warmOchreWall, goods: 2 },
    { pos: [-1.75, 1.45], rotY: Math.PI - 0.15, mat: mats.modernGoldTrim, goods: 2 },
    { pos: [0.15, 1.55], rotY: Math.PI, mat: mats.terracottaRoof, goods: 0 },
    { pos: [1.85, 1.45], rotY: Math.PI + 0.2, mat: mats.slateRoof, goods: 1 },
  ];
  stallDefs.forEach((s, i) => {
    const stall = buildMarketStall(mats, d, s.mat, s.goods);
    stall.position.set(s.pos[0], 0.04, s.pos[1]);
    stall.rotation.y = s.rotY;
    market.add(stall);

    // Merchant behind selected stalls
    if (i % 2 === 0) {
      const merch = buildTownPerson(mats, d, {
        tunic: i === 0 ? mats.warmOchreWall : mats.plasterWall,
        pants: mats.walkerPants,
        hat: mats.thatchRoof,
      });
      merch.root.position.set(
        s.pos[0] - Math.sin(s.rotY) * 0.52,
        0.04,
        s.pos[1] - Math.cos(s.rotY) * 0.52,
      );
      merch.root.rotation.y = s.rotY;
      market.add(merch.root);
      npcs.push({ kind: 'merchant', ...merch, phase: i * 1.4 });
    }
  });

  // Animated shoppers browsing the market square
  const shopperCoords: { x: number; z: number; rot: number; jacket: THREE.Material }[] = [
    { x: -1.1, z: -0.65, rot: 2.8, jacket: mats.walkerJacket },
    { x: 1.2, z: 0.72, rot: 0.2, jacket: mats.terracottaRoof },
    { x: -0.4, z: 0.62, rot: -2.9, jacket: mats.warmOchreWall },
  ];
  shopperCoords.forEach((sh, i) => {
    const p = buildTownPerson(mats, d, {
      tunic: sh.jacket,
      pants: mats.walkerPants,
      basket: i % 2 === 0,
    });
    p.root.position.set(sh.x, 0.04, sh.z);
    p.root.rotation.y = sh.rot;
    market.add(p.root);
    npcs.push({ kind: 'villager', ...p, phase: 0.7 + i * 1.9 });
  });

  registerGroup(market, 4.4, -3.8, 3.8);
  addRoadSpur(4.4, -8.4, 4.4, -6.1, 0.96);
  addRoadSpur(4.4, -1.5, 4.4, 0.85, 0.96);

  // =========================================================================
  // 2. ROYAL PALACE & CIVIC COURTYARD (-17.8, -3.5)
  // =========================================================================
  const palace = new THREE.Group();
  palace.position.set(-17.8, 0, -3.5);
  palace.rotation.y = Math.PI / 2; // Facade faces East toward town

  // Paved limestone royal terrace & approach steps
  addPart(palace, trackGeo(new THREE.BoxGeometry(6.6, 0.08, 6.4), d), mats.cobbleStone, [0, 0.04, 0]);
  addPart(palace, trackGeo(new THREE.BoxGeometry(4.8, 0.18, 3.2), d), mats.darkStone, [0, 0.13, -0.85]);

  // Grand Palace central hall + arched portico columns
  addPart(palace, trackGeo(new THREE.BoxGeometry(4.2, 2.25, 2.55), d), mats.plasterWall, [0, 1.32, -0.95]);
  addPart(palace, trackGeo(new THREE.BoxGeometry(4.45, 0.18, 2.75), d), mats.brass, [0, 2.46, -0.95]);
  // Royal Dome + Spire
  addPart(palace, trackGeo(new THREE.SphereGeometry(1.18, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), d), mats.terracottaRoof, [0, 2.52, -0.95]);
  addPart(palace, trackGeo(new THREE.CylinderGeometry(0.05, 0.07, 0.75, 8), d), mats.brass, [0, 3.88, -0.95]);

  // Twin flanked palace wing towers + banners
  for (const sx of [-2.15, 2.15]) {
    addPart(palace, trackGeo(new THREE.BoxGeometry(1.15, 3.0, 1.25), d), mats.plasterWall, [sx, 1.54, -0.75]);
    addPart(palace, trackGeo(new THREE.ConeGeometry(0.86, 1.15, 4), d), mats.terracottaRoof, [sx, 3.58, -0.75], [0, Math.PI / 4, 0]);
    addPart(palace, trackGeo(new THREE.BoxGeometry(0.28, 0.65, 0.04), d), mats.brass, [sx, 2.15, -0.1]);
  }
  // Colonnade pillars & royal palace doors
  const colGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 1.85, 8), d);
  for (const cx of [-1.2, -0.5, 0.5, 1.2]) {
    addPart(palace, colGeo, mats.plasterWall, [cx, 1.12, 0.45]);
  }
  addPart(palace, trackGeo(new THREE.BoxGeometry(3.1, 0.2, 0.55), d), mats.warmOchreWall, [0, 2.12, 0.42]);
  addPart(palace, trackGeo(new THREE.BoxGeometry(0.85, 1.32, 0.1), d), mats.timberDark, [0, 0.88, 0.32]);
  addPart(palace, trackGeo(new THREE.BoxGeometry(0.45, 0.72, 0.06), d), mats.windowGlow, [-1.45, 1.4, 0.34]);
  addPart(palace, trackGeo(new THREE.BoxGeometry(0.45, 0.72, 0.06), d), mats.windowGlow, [1.45, 1.4, 0.34]);

  // Ornamental courtyard fountain in palace forecourt
  addPart(palace, trackGeo(new THREE.CylinderGeometry(0.75, 0.85, 0.24, 12), d), mats.darkStone, [0, 0.2, 1.85]);
  addPart(palace, trackGeo(new THREE.CylinderGeometry(0.66, 0.66, 0.05, 12), d), mats.water, [0, 0.31, 1.85]);
  addPart(palace, trackGeo(new THREE.CylinderGeometry(0.12, 0.18, 0.68, 8), d), mats.darkStone, [0, 0.55, 1.85]);

  // 2 Palace Guards + 2 Courtiers
  for (const gx of [-1.05, 1.05]) {
    const guard = buildTownPerson(mats, d, {
      tunic: mats.terracottaRoof,
      pants: mats.modernCharcoal,
      helmet: true,
      shield: true,
      spear: true,
    });
    guard.root.position.set(gx, 0.08, 0.85);
    palace.add(guard.root);
    npcs.push({ kind: 'guard', ...guard, phase: gx + 1.5 });
  }
  for (const [nx, nz, rot, mat] of [
    [-1.4, 2.05, 0.8, mats.brass],
    [-0.75, 2.25, -2.2, mats.plasterWall],
  ] as [number, number, number, THREE.Material][]) {
    const noble = buildTownPerson(mats, d, { tunic: mat, pants: mats.walkerPants });
    noble.root.position.set(nx, 0.08, nz);
    noble.root.rotation.y = rot;
    palace.add(noble.root);
    npcs.push({ kind: 'villager', ...noble, phase: nx * 2.1 });
  }

  registerGroup(palace, -17.8, -3.5, 4.4);
  addRoadSpur(-10.5, -3.5, -14.6, -3.5, 1.15);

  // =========================================================================
  // 3. TOWN ARMY BARRACKS & GARRISON TRAINING YARD (16.2, -12.4)
  // =========================================================================
  const barracks = new THREE.Group();
  barracks.position.set(16.2, 0, -12.4);
  barracks.rotation.y = -Math.PI * 0.25;

  // Packed-earth parade ground
  const paradePad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 0.04, 5.4), d), mats.dirtPath);
  paradePad.position.set(0, 0.02, 0);
  barracks.add(paradePad);

  // Long stone & timber Garrison Barracks Hall
  addPart(barracks, trackGeo(new THREE.BoxGeometry(3.8, 1.55, 1.75), d), mats.darkStone, [0, 0.8, -1.55]);
  addPart(barracks, trackGeo(new THREE.BoxGeometry(4.0, 0.12, 1.95), d), mats.timberDark, [0, 1.58, -1.55]);
  addPart(barracks, trackGeo(new THREE.ConeGeometry(2.65, 0.95, 4), d), mats.slateRoof, [0, 2.08, -1.55], [0, Math.PI / 4, 0], [1.15, 1, 0.65]);
  addPart(barracks, trackGeo(new THREE.BoxGeometry(0.54, 0.92, 0.08), d), mats.timberDark, [0, 0.5, -0.66]);
  // Mounted garrison shields on barracks wall
  for (const sx of [-1.15, -0.65, 0.65, 1.15]) {
    addPart(barracks, trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 8), d), mats.terracottaRoof, [sx, 1.12, -0.65], [Math.PI / 2, 0, 0]);
  }

  // Corner Sentry Lookout Tower + Battlement Flag
  addPart(barracks, trackGeo(new THREE.BoxGeometry(1.15, 2.8, 1.15), d), mats.darkStone, [2.45, 1.4, -1.7]);
  addPart(barracks, trackGeo(new THREE.ConeGeometry(0.95, 0.85, 4), d), mats.terracottaRoof, [2.45, 3.22, -1.7], [0, Math.PI / 4, 0]);
  addPart(barracks, trackGeo(new THREE.CylinderGeometry(0.03, 0.04, 0.7, 6), d), mats.timberDark, [2.45, 3.85, -1.7]);
  addPart(barracks, trackGeo(new THREE.BoxGeometry(0.45, 0.24, 0.03), d), mats.terracottaRoof, [2.68, 4.02, -1.7]);

  // Palisade fence wings
  for (const fx of [-2.85, 2.85]) {
    addPart(barracks, trackGeo(new THREE.BoxGeometry(0.22, 0.85, 3.6), d), mats.timberDark, [fx, 0.44, 0.45]);
  }
  addPart(barracks, trackGeo(new THREE.BoxGeometry(1.9, 0.85, 0.22), d), mats.timberDark, [-1.95, 0.44, 2.25]);
  addPart(barracks, trackGeo(new THREE.BoxGeometry(1.9, 0.85, 0.22), d), mats.timberDark, [1.95, 0.44, 2.25]);

  // 3 Archery Targets along right training range
  for (let i = 0; i < 3; i++) {
    const tz = -0.3 + i * 0.72;
    addPart(barracks, trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12), d), mats.thatchRoof, [2.15, 0.66, tz], [0, 0, Math.PI / 2]);
    addPart(barracks, trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 12), d), mats.terracottaRoof, [2.14, 0.66, tz], [0, 0, Math.PI / 2]);
    addPart(barracks, trackGeo(new THREE.BoxGeometry(0.08, 0.7, 0.08), d), mats.timberDark, [2.2, 0.35, tz]);
  }

  // Weapon rack & Training Dummy
  addPart(barracks, trackGeo(new THREE.BoxGeometry(0.95, 0.75, 0.18), d), mats.timberWarm, [-2.05, 0.4, -0.6]);
  addPart(barracks, trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 1.05, 8), d), mats.thatchRoof, [-1.4, 0.56, 0.65]);
  addPart(barracks, trackGeo(new THREE.BoxGeometry(0.7, 0.12, 0.12), d), mats.timberDark, [-1.4, 0.82, 0.65]);

  // 2 Sparring Soldiers in parade center + 1 Garrison Guard at gate
  const sparA = buildTownPerson(mats, d, { tunic: mats.terracottaRoof, pants: mats.modernCharcoal, helmet: true, shield: true, spear: true });
  sparA.root.position.set(-0.55, 0.04, 0.65);
  sparA.root.rotation.y = Math.PI / 2;
  barracks.add(sparA.root);
  npcs.push({ kind: 'soldier_spar', ...sparA, phase: 0.0 });

  const sparB = buildTownPerson(mats, d, { tunic: mats.modernCharcoal, pants: mats.walkerPants, helmet: true, shield: true, spear: true });
  sparB.root.position.set(0.55, 0.04, 0.65);
  sparB.root.rotation.y = -Math.PI / 2;
  barracks.add(sparB.root);
  npcs.push({ kind: 'soldier_spar', ...sparB, phase: Math.PI });

  const gateGuard = buildTownPerson(mats, d, { tunic: mats.terracottaRoof, pants: mats.modernCharcoal, helmet: true, spear: true });
  gateGuard.root.position.set(-0.95, 0.04, 2.2);
  barracks.add(gateGuard.root);
  npcs.push({ kind: 'guard', ...gateGuard, phase: 2.1 });

  registerGroup(barracks, 16.2, -12.4, 4.3);
  addRoadSpur(7.6, -8.4, 13.6, -11.4, 0.96);

  // =========================================================================
  // 4. SOCIAL GATHERING PLACES: FESTIVAL PAVILION (-4.4, 4.4) & TAVERN (1.6, 11.6)
  // =========================================================================
  const festival = new THREE.Group();
  festival.position.set(-4.4, 0, 4.4);

  // Paved octagonal commons square
  addPart(festival, trackGeo(new THREE.CylinderGeometry(2.75, 2.85, 0.05, 8), d), mats.cobbleStone, [0, 0.025, 0]);
  // Raised wooden festival bandstand gazebo
  addPart(festival, trackGeo(new THREE.CylinderGeometry(1.15, 1.25, 0.22, 8), d), mats.timberWarm, [-0.55, 0.14, -0.35]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addPart(festival, trackGeo(new THREE.CylinderGeometry(0.04, 0.045, 1.25, 6), d), mats.timberDark, [-0.55 + Math.cos(a) * 0.95, 0.85, -0.35 + Math.sin(a) * 0.95]);
  }
  addPart(festival, trackGeo(new THREE.ConeGeometry(1.42, 0.85, 8), d), mats.terracottaRoof, [-0.55, 1.88, -0.35]);
  addPart(festival, trackGeo(new THREE.OctahedronGeometry(0.14, 0), d), mats.windowGlow, [-0.55, 2.38, -0.35]);

  // Outdoor social banquet tables & benches
  for (const [tx, tz, rot] of [
    [1.25, -0.45, 0.25],
    [1.0, 1.15, -0.35],
  ] as [number, number, number][]) {
    const tbl = new THREE.Group();
    tbl.position.set(tx, 0.05, tz);
    tbl.rotation.y = rot;
    addPart(tbl, trackGeo(new THREE.BoxGeometry(1.05, 0.07, 0.56), d), mats.timberWarm, [0, 0.42, 0]);
    addPart(tbl, trackGeo(new THREE.BoxGeometry(0.95, 0.06, 0.22), d), mats.timberDark, [0, 0.22, 0.48]);
    addPart(tbl, trackGeo(new THREE.BoxGeometry(0.95, 0.06, 0.22), d), mats.timberDark, [0, 0.22, -0.48]);
    // Mugs & platter
    addPart(tbl, trackGeo(new THREE.CylinderGeometry(0.05, 0.045, 0.11, 6), d), mats.brass, [-0.24, 0.51, 0.05]);
    addPart(tbl, trackGeo(new THREE.CylinderGeometry(0.05, 0.045, 0.11, 6), d), mats.terracottaRoof, [0.22, 0.51, -0.05]);
    festival.add(tbl);
  }

  // Musicians on gazebo + seated/chatting villagers
  const bard = buildTownPerson(mats, d, { tunic: mats.brass, pants: mats.walkerPants, hat: mats.terracottaRoof, lute: true });
  bard.root.position.set(-0.55, 0.25, -0.25);
  bard.root.rotation.y = 0.55;
  festival.add(bard.root);
  npcs.push({ kind: 'performer', ...bard, phase: 0.2 });

  const dancer = buildTownPerson(mats, d, { tunic: mats.warmOchreWall, pants: mats.walkerPants });
  dancer.root.position.set(0.15, 0.05, 0.55);
  dancer.root.rotation.y = -0.8;
  festival.add(dancer.root);
  npcs.push({ kind: 'performer', ...dancer, phase: 1.7 });

  const guestA = buildTownPerson(mats, d, { tunic: mats.walkerJacket, pants: mats.walkerPants }, true);
  guestA.root.position.set(1.25, 0.05, 0.02);
  guestA.root.rotation.y = Math.PI;
  festival.add(guestA.root);
  npcs.push({ kind: 'villager', ...guestA, phase: 0.9 });

  const guestB = buildTownPerson(mats, d, { tunic: mats.plasterWall, pants: mats.walkerPants }, true);
  guestB.root.position.set(0.92, 0.05, 1.56);
  guestB.root.rotation.y = Math.PI - 0.35;
  festival.add(guestB.root);
  npcs.push({ kind: 'villager', ...guestB, phase: 2.6 });

  registerGroup(festival, -4.4, 4.4, 3.3);
  addRoadSpur(-4.4, 4.4, -1.6, 4.6, 0.88);

  // Riverside Inn & Tavern Courtyard (1.4, 11.4)
  const tavern = new THREE.Group();
  tavern.position.set(1.4, 0, 11.4);
  tavern.rotation.y = -1.35;
  const innHouse = buildResidentialHouse(mats, d, 0);
  innHouse.scale.setScalar(1.12);
  tavern.add(innHouse);
  // Hanging tavern signboard + outdoor ale barrels & bench
  addPart(tavern, trackGeo(new THREE.BoxGeometry(0.06, 0.65, 0.06), d), mats.timberDark, [0.68, 1.12, 0.92]);
  addPart(tavern, trackGeo(new THREE.BoxGeometry(0.45, 0.28, 0.04), d), mats.brass, [0.92, 1.25, 0.92]);
  addPart(tavern, trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.36, 8), d), mats.timberWarm, [-0.72, 0.18, 0.98]);
  addPart(tavern, trackGeo(new THREE.BoxGeometry(0.85, 0.06, 0.42), d), mats.timberWarm, [0.05, 0.4, 1.45]);

  const innkeeper = buildTownPerson(mats, d, { tunic: mats.plasterWall, pants: mats.walkerPants });
  innkeeper.root.position.set(0.48, 0, 1.15);
  tavern.add(innkeeper.root);
  npcs.push({ kind: 'merchant', ...innkeeper, phase: 1.1 });

  registerGroup(tavern, 1.4, 11.4, 2.6);
  addRoadSpur(-2.5, 11.2, 0.2, 11.4, 0.88);

  // =========================================================================
  // 5. BLACKSMITH FORGE (3.8, -11.4) & TOWN GUILDHALL (-5.4, -11.4)
  // =========================================================================
  const smithy = new THREE.Group();
  smithy.position.set(3.8, 0, -11.4);
  smithy.rotation.y = 0.05;
  const smithPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 0.04, 2.2), d), mats.cobbleStone);
  smithPad.position.set(0, 0.02, 0);
  smithy.add(smithPad);
  // Open-front stone smithy shed + glowing forge furnace
  addPart(smithy, trackGeo(new THREE.BoxGeometry(2.0, 1.25, 1.15), d), mats.darkStone, [0, 0.64, -0.38]);
  addPart(smithy, trackGeo(new THREE.BoxGeometry(2.25, 0.12, 1.75), d), mats.slateRoof, [0, 1.32, -0.1], [0.18, 0, 0]);
  addPart(smithy, trackGeo(new THREE.BoxGeometry(0.48, 0.4, 0.12), d), mats.fireFlame, [-0.45, 0.45, 0.22]);
  // Iron Anvil + Blacksmith hammering
  addPart(smithy, trackGeo(new THREE.BoxGeometry(0.38, 0.34, 0.22), d), mats.castIron, [0.22, 0.2, 0.45]);
  const smithNpc = buildTownPerson(mats, d, { tunic: mats.timberDark, pants: mats.walkerPants, hammer: true });
  smithNpc.root.position.set(0.22, 0.04, 0.05);
  smithy.add(smithNpc.root);
  npcs.push({ kind: 'smith', ...smithNpc, phase: 0.4 });

  registerGroup(smithy, 3.8, -11.4, 2.5);
  addRoadSpur(3.8, -8.45, 3.8, -10.3, 0.88);

  const guildhall = new THREE.Group();
  guildhall.position.set(-5.4, 0, -11.4);
  guildhall.rotation.y = -0.04;
  const guildMesh = buildResidentialHouse(mats, d, 3);
  guildMesh.scale.set(1.22, 1.18, 1.15);
  guildhall.add(guildMesh);
  registerGroup(guildhall, -5.4, -11.4, 2.6);
  addRoadSpur(-5.4, -8.5, -5.4, -10.2, 0.88);

  // =========================================================================
  // 6. PLENTY OF RESIDENTIAL TOWNHOUSES & SHOPS (22 Cottages & Townhouses!)
  // =========================================================================
  const houseSpecs: { x: number; z: number; rotY: number; spurTo?: [number, number] }[] = [
    // North-West & North Town Neighborhood
    { x: -17.2, z: -10.4, rotY: 0.65, spurTo: [-11.2, -8.8] },
    { x: -15.4, z: -14.2, rotY: 0.38 },
    { x: -9.4, z: -12.6, rotY: 0.08, spurTo: [-9.4, -8.6] },
    { x: -1.8, z: -12.8, rotY: -0.25 },
    { x: -2.0, z: -16.8, rotY: 0.45 },
    { x: 6.4, z: -15.4, rotY: -0.35 },
    { x: 12.2, z: -15.8, rotY: -0.55 },

    // High Street & Central Town Shops
    { x: -7.4, z: -2.6, rotY: 0.05 },
    { x: -2.4, z: -2.6, rotY: 0.2 },
    { x: 2.2, z: 3.1, rotY: -0.55 },
    { x: 5.8, z: 4.3, rotY: -2.5 },

    // West Commons & Stable Neighborhood
    { x: -15.2, z: 2.2, rotY: 1.35 },
    { x: -15.8, z: 5.8, rotY: 1.05, spurTo: [-11.8, 5.2] },
    { x: -10.2, z: 5.2, rotY: -1.45 },

    // East Mill & Harbor Quarter
    { x: 14.0, z: 2.4, rotY: -0.95, spurTo: [7.6, 1.8] },
    { x: 18.2, z: -6.4, rotY: -1.3 },
    { x: 18.6, z: -0.8, rotY: -1.7 },
    { x: 12.2, z: -5.4, rotY: -2.4 },
    { x: 16.4, z: 4.2, rotY: -1.2 },

    // South Riverside & Across-the-Bridge Cottages
    { x: -10.4, z: 11.4, rotY: -2.95 },
    { x: -5.4, z: 11.8, rotY: 2.9 },
    { x: -7.4, z: 18.8, rotY: 2.8 },
    { x: 1.8, z: 18.2, rotY: -2.85, spurTo: [-2.5, 14.2] },
    { x: 7.4, z: 15.8, rotY: -2.65 },
  ];

  houseSpecs.forEach((spec, idx) => {
    const h = buildResidentialHouse(mats, d, idx);
    h.position.set(spec.x, 0, spec.z);
    h.rotation.y = spec.rotY;
    registerGroup(h, spec.x, spec.z, 2.1);
    if (spec.spurTo) {
      addRoadSpur(spec.x, spec.z, spec.spurTo[0], spec.spurTo[1], 0.78);
    }
  });

  // =========================================================================
  // 7. STROLLING TOWNSPOPEL & GARRISON PATROL ALONG STREETS
  // =========================================================================
  const patrolRoutes: { waypoints: [number, number][]; kind: 'patrol' | 'walker'; tunic: THREE.Material; speed: number }[] = [
    {
      kind: 'patrol',
      tunic: mats.terracottaRoof,
      speed: 1.25,
      waypoints: [
        [13.4, -11.4],
        [7.6, -8.4],
        [0.2, -8.5],
        [7.6, -8.4],
      ],
    },
    {
      kind: 'walker',
      tunic: mats.walkerJacket,
      speed: 1.05,
      waypoints: [
        [-4.6, 0.2],
        [-1.85, 0],
        [1.85, 0],
        [4.4, -1.5],
        [4.4, -5.8],
        [4.4, -1.5],
        [1.85, 0],
      ],
    },
    {
      kind: 'walker',
      tunic: mats.warmOchreWall,
      speed: 0.95,
      waypoints: [
        [-10.2, 0.65],
        [-13.8, -3.5],
        [-10.2, 0.65],
        [-4.6, 0.2],
      ],
    },
    {
      kind: 'walker',
      tunic: mats.plasterWall,
      speed: 1.0,
      waypoints: [
        [-2.5, 9.6],
        [3.4, 9.9],
        [8.2, 8.2],
        [7.6, 1.8],
        [8.2, 8.2],
        [3.4, 9.9],
      ],
    },
    {
      kind: 'walker',
      tunic: mats.brass,
      speed: 0.92,
      waypoints: [
        [-13.2, 9.4],
        [-6.8, 9.7],
        [-2.5, 9.6],
        [-6.8, 9.7],
      ],
    },
    {
      kind: 'patrol',
      tunic: mats.modernCharcoal,
      speed: 1.18,
      waypoints: [
        [-11.2, -8.8],
        [-4.6, -8.5],
        [0.2, -8.5],
        [2.4, -14.3],
        [0.2, -8.5],
        [-4.6, -8.5],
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
    setShadow(p.root, useShadows, false);
    scene.add(p.root);
    eraContainers.day.push(p.root);
    npcs.push({
      kind: pr.kind,
      ...p,
      phase: idx * 1.3,
      waypoints: pr.waypoints,
      wpIdx: 1,
      speed: pr.speed,
    });
  });

  return { npcs, exclusionZones, extraRoadSegments };
}
