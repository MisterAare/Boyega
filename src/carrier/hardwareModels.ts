import * as THREE from 'three';
import {
  createShockDiamondMaterial,
  createVaporConeMesh,
} from './atmosphereAndTerrain';

export interface FighterJetRig {
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  afterburners: THREE.Group;
  burnCoreL: THREE.Mesh;
  burnCoreR: THREE.Mesh;
  burnOuterL: THREE.Mesh;
  burnOuterR: THREE.Mesh;
  shockMat: THREE.ShaderMaterial;
  vaporCone: THREE.Mesh;
  vaporL: THREE.Mesh;
  vaporR: THREE.Mesh;
  gearGroup: THREE.Group;
  chockGroup: THREE.Group;
  accentMat: THREE.MeshStandardMaterial;
}

export interface HelicopterRig {
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  mainRotor: THREE.Object3D;
  tailRotor: THREE.Object3D;
  accentMat: THREE.MeshStandardMaterial;
}

export interface MissileRig {
  group: THREE.Group;
  missileBody: THREE.Group;
  hatchDoorL: THREE.Group;
  hatchDoorR: THREE.Group;
  hitProxy: THREE.Mesh;
  flameCore: THREE.Mesh;
  flameOuter: THREE.Mesh;
  shockMat: THREE.ShaderMaterial;
  accentMat: THREE.MeshStandardMaterial;
}

export interface HawkeyeRig {
  group: THREE.Group;
  rotodome: THREE.Object3D;
  propL: THREE.Object3D;
  propR: THREE.Object3D;
}

/** Shared helper: smooth ogive radome nose profile via LatheGeometry */
function createOgiveCone(maxRadius: number, length: number, segments = 14): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    // Tangent ogive curve (sharp needle nose rounding smoothly into fuselage diameter)
    const r = maxRadius * Math.pow(Math.sin(t * Math.PI * 0.5), 0.72);
    pts.push(new THREE.Vector2(Math.max(r, 0.008), (1 - t) * length));
  }
  return new THREE.LatheGeometry(pts, segments);
}

/** Shared helper: realistic AIM-9X / AIM-120 air-to-air missile */
function createAirToAirMissile(bodyHex: number, seekerHex: number, length: number, radius: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.35, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: seekerHex, roughness: 0.3, metalness: 0.72 });

  const tube = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 8), bodyMat);
  tube.rotation.x = Math.PI / 2;
  g.add(tube);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(radius, radius * 4.2, 8), darkMat);
  tip.rotation.x = -Math.PI / 2;
  tip.position.z = -length * 0.5 - radius * 2.1;
  g.add(tip);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.015, radius * 3.4, length * 0.16), darkMat);
    fin.position.set(Math.cos(ang) * radius * 1.4, Math.sin(ang) * radius * 1.4, length * 0.38);
    fin.rotation.z = ang + Math.PI / 2;
    g.add(fin);
  }
  return g;
}

/**
 * Museum-grade procedural F/A-18E Super Hornet / F-35C composite carrier strike fighter:
 * Sculpted chined fuselage, ogive nose radome + pitot probe, LERX wing roots, twin caret air intakes,
 * multi-frame gold-tinted bubble canopy with ejection headrest, AIM-9X & AIM-120 loadout, centerline
 * FPU-11 drop tank, sawtooth exhaust nozzles, arresting tailhook & detailed tricycle oleo landing gear.
 */
export function buildRealisticFighterJet(
  accentHex: number,
  isInteractive = true,
  liveryTex?: THREE.CanvasTexture,
  bumpTex?: THREE.CanvasTexture,
  foldWings = false,
): FighterJetRig {
  const group = new THREE.Group();

  // Sleek dark haze-gray tactical stealth finish (satin military paint, zero plastic glare)
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x768492,
    map: liveryTex,
    bumpMap: bumpTex,
    bumpScale: 0.036,
    roughness: 0.58,
    metalness: 0.20,
    envMapIntensity: 0.52,
  });
  const darkerGrayMat = new THREE.MeshStandardMaterial({
    color: 0x4c5a68,
    bumpMap: bumpTex,
    bumpScale: 0.028,
    roughness: 0.60,
    metalness: 0.22,
    envMapIntensity: 0.48,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x1f2832,
    roughness: 0.28,
    metalness: 0.9,
    envMapIntensity: 1.25,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15181d,
    roughness: 0.9,
    metalness: 0.04,
  });
  const strutMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.88,
    envMapIntensity: 1.2,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.38,
    metalness: 0.22,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.1,
  });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x162230,
    roughness: 0.04,
    metalness: 0.90,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 1.0,
    envMapIntensity: 1.48,
    emissive: new THREE.Color(0xa48030),
    emissiveIntensity: 0.28,
  });

  // 1. Sculpted Dorsal Spine / Chined Fuselage (Extruded side profile rotated flat)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-0.48, -1.9);
  bodyShape.lineTo(0.48, -1.9);
  bodyShape.lineTo(0.68, -0.7);
  bodyShape.lineTo(0.72, 1.35);
  bodyShape.lineTo(0.56, 2.25);
  bodyShape.lineTo(-0.56, 2.25);
  bodyShape.lineTo(-0.72, 1.35);
  bodyShape.lineTo(-0.68, -0.7);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  bodyGeo.rotateX(Math.PI / 2);
  const fuselage = new THREE.Mesh(bodyGeo, bodyMat);
  fuselage.position.set(0, 0.78, 0);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  group.add(fuselage);

  // Dorsal spine hump running smoothly aft of cockpit
  const spineGeo = new THREE.CylinderGeometry(0.24, 0.36, 2.6, 8);
  spineGeo.rotateX(Math.PI / 2);
  spineGeo.scale(1.1, 0.62, 1.0);
  const spine = new THREE.Mesh(spineGeo, darkerGrayMat);
  spine.position.set(0, 0.9, 0.95);
  group.add(spine);

  // 2. Curved Tangent-Ogive Radome Nose Cone + Nose Pitot Probe
  const noseGeo = createOgiveCone(0.48, 2.05, 16);
  noseGeo.rotateX(-Math.PI / 2);
  const nose = new THREE.Mesh(noseGeo, darkerGrayMat);
  nose.scale.set(0.95, 0.78, 1.0);
  nose.position.set(0, 0.6, -1.88);
  nose.castShadow = true;
  group.add(nose);

  const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.55, 6), strutMat);
  pitot.rotation.x = Math.PI / 2;
  pitot.position.set(0, 0.6, -4.15);
  group.add(pitot);

  // 3. Ejection Seat Headrest + Curved Gold-Tinted Bubble Canopy + Windshield Bow Frame
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.24), tireMat);
  seat.position.set(0, 0.95, -0.95);
  group.add(seat);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 10), canopyMat);
  canopy.scale.set(0.96, 0.78, 2.55);
  canopy.position.set(0, 0.94, -0.95);
  group.add(canopy);

  const frameArch = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.032, 6, 14, Math.PI), gunmetalMat);
  frameArch.position.set(0, 0.88, -1.25);
  group.add(frameArch);

  // 4. Swept Airfoil Main Wings with Leading-Edge Root Extensions (LERX)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(-0.32, -1.35); // Port LERX curve forward
  wingShape.quadraticCurveTo(-0.85, -0.65, -0.82, -0.1);
  wingShape.lineTo(-2.78, 1.18);
  wingShape.lineTo(-2.78, 1.56);
  wingShape.lineTo(-0.52, 1.56);
  wingShape.lineTo(0.52, 1.56);
  wingShape.lineTo(2.78, 1.56);
  wingShape.lineTo(2.78, 1.18);
  wingShape.lineTo(0.82, -0.1);
  wingShape.quadraticCurveTo(0.85, -0.65, 0.32, -1.35); // Starboard LERX
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 1,
  });
  wingGeo.rotateX(Math.PI / 2);
  const wings = new THREE.Mesh(wingGeo, bodyMat);
  wings.position.set(0, 0.68, 0.08);
  wings.castShadow = true;
  wings.receiveShadow = true;
  group.add(wings);

  // Carrier-stowed folded wingtip panels when parked in tight hangar/apron spots
  if (foldWings) {
    wings.scale.set(0.70, 1, 1);
    for (const s of [-1, 1]) {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.72), bodyMat);
      tip.position.set(s * 1.98, 1.12, 1.34);
      tip.rotation.z = s * 1.32;
      tip.castShadow = true;
      group.add(tip);
    }
  }

  // Centerline FPU-11 Ribbed External Fuel Tank
  const tankGroup = new THREE.Group();
  tankGroup.position.set(0, 0.34, 0.15);
  const tankBody = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 1.5, 10), bodyMat);
  tankBody.rotation.x = Math.PI / 2;
  const tankNose = new THREE.Mesh(createOgiveCone(0.145, 0.52, 10), bodyMat);
  tankNose.rotation.x = -Math.PI / 2;
  tankNose.position.z = -0.75;
  const tankTail = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.52, 10), bodyMat);
  tankTail.rotation.x = Math.PI / 2;
  tankTail.position.z = 1.01;
  tankGroup.add(tankBody, tankNose, tankTail);
  group.add(tankGroup);

  // Arresting Tailhook tucked cleanly under the aft fuselage
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 1.35, 6), gunmetalMat);
  hook.rotation.x = Math.PI / 2 - 0.14;
  hook.position.set(0, 0.48, 2.02);
  group.add(hook);

  // Twin side features: Caret Intakes, Pylons + AIM-120/AIM-9X, Canted Vertical Tails, Stabilators & Turkey-Feather Nozzles
  for (const s of [-1, 1]) {
    // Sculpted Angled Caret Air Intake Housing + Dark Recessed Compressor Mouth
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 1.55), darkerGrayMat);
    intake.position.set(s * 0.72, 0.54, -0.35);
    intake.rotation.z = s * -0.14;
    group.add(intake);
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.28), tireMat);
    mouth.position.set(s * 0.72, 0.54, -1.14);
    mouth.rotation.y = Math.PI;
    group.add(mouth);

    // Wingtip Launcher Rail + Slim White AIM-9X Sidewinder (hidden if wings folded stowed)
    if (!foldWings) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 1.1), gunmetalMat);
      rail.position.set(s * 2.8, 0.65, 1.32);
      group.add(rail);
      const aim9 = createAirToAirMissile(0xe2e8f0, 0x1e293b, 1.15, 0.042);
      aim9.position.set(s * 2.86, 0.62, 1.24);
      group.add(aim9);
    }

    // Under-wing Pylon + AIM-120 AMRAAM Missile
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.68), darkerGrayMat);
    pylon.position.set(s * 1.48, 0.52, 0.85);
    group.add(pylon);
    const aim120 = createAirToAirMissile(0xcbd5e1, 0x334155, 1.38, 0.055);
    aim120.position.set(s * 1.48, 0.38, 0.82);
    group.add(aim120);

    // Swept Rear Horizontal Stabilators
    const stabShape = new THREE.Shape();
    stabShape.moveTo(0, -0.35);
    stabShape.lineTo(1.18, 0.24);
    stabShape.lineTo(1.06, 0.56);
    stabShape.lineTo(0, 0.35);
    stabShape.closePath();
    const stabGeo = new THREE.ExtrudeGeometry(stabShape, { depth: 0.04, bevelEnabled: false });
    stabGeo.rotateX(Math.PI / 2);
    if (s < 0) stabGeo.scale(-1, 1, 1);
    const stab = new THREE.Mesh(stabGeo, bodyMat);
    stab.position.set(s * 0.42, 0.6, 2.02);
    group.add(stab);

    // Twin Canted Trapezoidal Vertical Stabilizers (colored cap with accent!)
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(1.05, 0);
    finShape.lineTo(1.36, 1.02);
    finShape.lineTo(0.76, 1.02);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1,
    });
    finGeo.rotateY(-Math.PI / 2);
    const fin = new THREE.Mesh(finGeo, darkerGrayMat);
    fin.position.set(s * 0.5, 0.78, 1.12);
    fin.rotation.z = s * -0.3;
    fin.castShadow = true;
    group.add(fin);

    // Squad-color painted tail tip stripe for instant tab coding
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.2, 0.58), accentMat);
    cap.position.set(s * 0.77, 1.68, 2.15);
    cap.rotation.z = s * -0.3;
    group.add(cap);

    // Realistic Sawtooth / Turkey-Feather Twin Exhaust Nozzles
    const nozHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.32, 12), gunmetalMat);
    nozHousing.rotation.x = Math.PI / 2;
    nozHousing.position.set(s * 0.32, 0.58, 2.24);
    group.add(nozHousing);
    const nozRing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.28, 12, 1, true), gunmetalMat);
    nozRing.rotation.x = Math.PI / 2;
    nozRing.position.set(s * 0.32, 0.58, 2.46);
    group.add(nozRing);
  }

  // Detailed Tricycle Oleo Landing Gear + Rubber Tires + White Wheel Hubs
  const gearGroup = new THREE.Group();
  const wheelGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.12, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.13, 10);
  hubGeo.rotateZ(Math.PI / 2);

  const gearCoords: [number, number][] = [
    [0, -1.78],
    [-0.72, 0.92],
    [0.72, 0.92],
  ];
  for (const [gx, gz] of gearCoords) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.48, 8), strutMat);
    strut.position.set(gx, 0.3, gz);
    gearGroup.add(strut);
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.position.set(gx, 0.15, gz);
    gearGroup.add(wheel);
    const hub = new THREE.Mesh(hubGeo, strutMat);
    hub.position.set(gx, 0.15, gz);
    gearGroup.add(hub);
  }
  group.add(gearGroup);

  // Yellow Navy Deck Wheel Chocks securing tied-down carrier aircraft (hidden during takeoff/flight)
  const chockGroup = new THREE.Group();
  const chockMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.68, metalness: 0.12 });
  const chockGeo = new THREE.BoxGeometry(0.24, 0.09, 0.12);
  for (const [gx, gz] of gearCoords) {
    const chF = new THREE.Mesh(chockGeo, chockMat);
    chF.position.set(gx, 0.045, gz - 0.17);
    const chB = new THREE.Mesh(chockGeo, chockMat);
    chB.position.set(gx, 0.045, gz + 0.17);
    chockGroup.add(chF, chB);
  }
  group.add(chockGroup);

  // HDR Afterburner Plumes (calibrated for selective Bloom!)
  const afterburners = new THREE.Group();
  const coreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 2.7, 3.4),
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const outerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.6, 1.05, 0.25),
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const coreGeo = new THREE.ConeGeometry(0.16, 1.85, 8);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, 0.92);
  const outerGeo = new THREE.ConeGeometry(0.26, 3.3, 8);
  outerGeo.rotateX(Math.PI / 2);
  outerGeo.translate(0, 0, 1.65);

  const burnCoreL = new THREE.Mesh(coreGeo, coreMat);
  burnCoreL.position.set(-0.32, 0.58, 2.52);
  const burnCoreR = new THREE.Mesh(coreGeo, coreMat);
  burnCoreR.position.set(0.32, 0.58, 2.52);
  const burnOuterL = new THREE.Mesh(outerGeo, outerMat);
  burnOuterL.position.set(-0.32, 0.58, 2.52);
  const burnOuterR = new THREE.Mesh(outerGeo, outerMat);
  burnOuterR.position.set(0.32, 0.58, 2.52);
  const shockMat = createShockDiamondMaterial();
  const shockGeo = new THREE.ConeGeometry(0.12, 2.35, 8, 1, true);
  shockGeo.rotateX(Math.PI / 2);
  shockGeo.translate(0, 0, 1.18);
  const shockL = new THREE.Mesh(shockGeo, shockMat);
  shockL.position.set(-0.32, 0.58, 2.52);
  const shockR = new THREE.Mesh(shockGeo, shockMat);
  shockR.position.set(0.32, 0.58, 2.52);

  afterburners.add(burnCoreL, burnCoreR, burnOuterL, burnOuterR, shockL, shockR);
  afterburners.visible = false;
  group.add(afterburners);

  const vaporCone = createVaporConeMesh();
  group.add(vaporCone);

  // Subtle wingtip condensation vapor ribbons on high-G launch
  const vaporMat = new THREE.MeshBasicMaterial({
    color: 0xe2f1fb,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const vaporGeo = new THREE.ConeGeometry(0.12, 4.8, 6);
  vaporGeo.rotateX(Math.PI / 2);
  vaporGeo.translate(0, 0, 2.4);
  const vaporL = new THREE.Mesh(vaporGeo, vaporMat);
  vaporL.position.set(-2.82, 0.65, 1.82);
  const vaporR = new THREE.Mesh(vaporGeo, vaporMat);
  vaporR.position.set(2.82, 0.65, 1.82);
  vaporL.visible = false;
  vaporR.visible = false;
  group.add(vaporL, vaporR);

  // Generous invisible hit proxy for effortless clicking & mobile tapping
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(5.9, 2.9, 6.4),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.set(0, 1.1, 0);
  if (isInteractive) {
    hitProxy.layers.set(1);
  }
  group.add(hitProxy);

  return {
    group,
    hitProxy,
    afterburners,
    burnCoreL,
    burnCoreR,
    burnOuterL,
    burnOuterR,
    shockMat,
    vaporCone,
    vaporL,
    vaporR,
    gearGroup,
    chockGroup,
    accentMat,
  };
}

/**
 * Iconic E-2D Advanced Hawkeye Airborne Early Warning (AWACS) carrier plane
 * with giant rotating saucer rotodome, high straight wings, twin turboprops & 4 vertical fins!
 */
export function buildE2Hawkeye(
  liveryTex?: THREE.CanvasTexture,
  bumpTex?: THREE.CanvasTexture,
): HawkeyeRig {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xd7dde3,
    map: liveryTex,
    bumpMap: bumpTex,
    bumpScale: 0.025,
    roughness: 0.56,
    metalness: 0.18,
    envMapIntensity: 0.48,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xcbd3dc, roughness: 0.58, metalness: 0.08 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.62 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1f2e,
    roughness: 0.05,
    metalness: 0.86,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.45,
  });

  const fuse = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 3.3, 8, 12), bodyMat);
  fuse.rotation.x = Math.PI / 2;
  fuse.position.set(0, 0.75, 0.1);
  fuse.castShadow = true;
  group.add(fuse);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), glassMat);
  canopy.scale.set(0.95, 0.65, 1.5);
  canopy.position.set(0, 0.96, -1.25);
  group.add(canopy);

  // Straight High Wing
  const wing = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.14, 0.95), bodyMat);
  wing.position.set(0, 1.15, -0.05);
  wing.castShadow = true;
  group.add(wing);

  // Twin Turboprop Engine Nacelles & Spinning Propellers
  const props: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 1.4, 10), bodyMat);
    nac.rotation.x = Math.PI / 2;
    nac.position.set(s * 1.45, 1.0, -0.4);
    group.add(nac);

    const pGroup = new THREE.Group();
    pGroup.position.set(s * 1.45, 1.0, -1.16);
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.025), darkMat);
      b.rotation.z = (i * Math.PI) / 4;
      pGroup.add(b);
    }
    const pBlur = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 16),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    pGroup.add(pBlur);
    group.add(pGroup);
    props.push(pGroup);
  }

  // Iconic Rotating Saucer Radar Rotodome on Twin Support Struts
  for (const s of [-0.28, 0.28]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.55), darkMat);
    pylon.position.set(s, 1.55, 0.45);
    group.add(pylon);
  }
  const rotodome = new THREE.Group();
  rotodome.position.set(0, 2.02, 0.45);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.22, 20), whiteMat);
  dish.scale.set(1, 0.85, 1);
  dish.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.25, 0.34), darkMat);
  rotodome.add(dish, stripe);
  group.add(rotodome);

  // Quad-Fin Horizontal Tailplane
  const hTail = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.65), bodyMat);
  hTail.position.set(0, 0.92, 2.08);
  group.add(hTail);
  for (const fx of [-1.25, -0.45, 0.45, 1.25]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.58), bodyMat);
    fin.position.set(fx, 1.22, 2.1);
    group.add(fin);
  }

  // Tricycle Gear
  const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 8);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [gx, gz] of [[0, -1.6], [-0.9, 0.25], [0.9, 0.25]]) {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(gx, 0.14, gz);
    group.add(w);
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.65, 0.07), bodyMat);
    st.position.set(gx, 0.46, gz);
    group.add(st);
  }

  return { group, rotodome, propL: props[0], propR: props[1] };
}

/**
 * Museum-grade Sikorsky MH-60R Seahawk ASW Naval Helicopter:
 * Beveled aerodynamic fuselage, APS-147 radar chin bulge, twin T700 turbine nacelles with dark exhausts,
 * multi-pane dark cockpit, FLIR turret ball, rescue hoist winch, wheeled oleo gear sponsons + tailwheel,
 * tapered tail boom with swept fin, articulated swashplate main rotor hub & 4-blade canted tail rotor!
 */
export function buildRealisticSeahawk(accentHex = 0x64748b, isInteractive = false): HelicopterRig {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x56626c, roughness: 0.60, metalness: 0.22, envMapIntensity: 0.44 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.64 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.92 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.78 });
  const ordnanceMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.48, metalness: 0.36 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.40,
    metalness: 0.22,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: isInteractive ? 0.14 : 0.04,
  });

  // 1. Sculpted Aerodynamic Fuselage fairing smoothly into the narrow tail boom
  const fuseShape = new THREE.Shape();
  fuseShape.moveTo(-1.98, 0.22); // nose radar chin
  fuseShape.quadraticCurveTo(-1.96, 0.56, -1.62, 0.74); // curved radome brow
  fuseShape.lineTo(-1.12, 1.06); // sloped windscreen line
  fuseShape.quadraticCurveTo(-0.55, 1.24, 0.25, 1.22); // main gearbox dome
  fuseShape.lineTo(1.12, 1.12); // aft cabin shoulder
  fuseShape.quadraticCurveTo(1.62, 1.04, 1.98, 0.86); // smooth transition into tail boom root!
  fuseShape.lineTo(1.94, 0.58);
  fuseShape.quadraticCurveTo(1.52, 0.30, 1.08, 0.16); // upswept rear cargo keel
  fuseShape.lineTo(-1.42, 0.14);
  fuseShape.quadraticCurveTo(-1.82, 0.14, -1.98, 0.22);
  fuseShape.closePath();

  const fuseGeo = new THREE.ExtrudeGeometry(fuseShape, {
    depth: 0.78,
    bevelEnabled: true,
    bevelThickness: 0.24,
    bevelSize: 0.14,
    bevelSegments: 3,
  });
  fuseGeo.rotateY(-Math.PI / 2);
  fuseGeo.translate(0.39, 0.12, 0);
  const cabin = new THREE.Mesh(fuseGeo, bodyMat);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  group.add(cabin);

  // Squad Color Fuselage Band + low-vis rescue stencil ring
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.16, 1.18), accentMat);
  stripe.position.set(0, 0.58, 0.28);
  group.add(stripe);

  // Smoothly tapered multi-ring LatheGeometry Tail Boom flowing directly out of fuselage root
  const boomPts = [
    new THREE.Vector2(0.42, 0),
    new THREE.Vector2(0.35, 0.6),
    new THREE.Vector2(0.25, 1.45),
    new THREE.Vector2(0.18, 2.3),
    new THREE.Vector2(0.15, 2.75),
  ];
  const boomGeo = new THREE.LatheGeometry(boomPts, 12);
  boomGeo.rotateX(Math.PI / 2);
  const boom = new THREE.Mesh(boomGeo, bodyMat);
  boom.scale.set(0.86, 1.05, 1.0);
  boom.position.set(0, 0.88, 1.55);
  boom.castShadow = true;
  group.add(boom);

  // Tail boom dorsal antenna spine & rescue chevron band
  const boomBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.23, 0.26, 12),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72, metalness: 0.08 }),
  );
  boomBand.rotation.x = Math.PI / 2;
  boomBand.position.set(0, 0.88, 3.05);
  group.add(boomBand);

  // 2. Faceted Wrap-Around Dark-Glass Cockpit Greenhouse with Center Mullion
  const heloGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1a28,
    roughness: 0.04,
    metalness: 0.88,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.48,
  });
  const glassShape = new THREE.Shape();
  glassShape.moveTo(-1.72, 0.62);
  glassShape.lineTo(-1.10, 1.02);
  glassShape.lineTo(-0.55, 1.06);
  glassShape.lineTo(-0.55, 0.62);
  glassShape.closePath();
  const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
    depth: 0.96,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  glassGeo.rotateY(-Math.PI / 2);
  glassGeo.translate(0.48, 0.16, 0);
  group.add(new THREE.Mesh(glassGeo, heloGlassMat));

  // Center windshield mullion pillar for crisp faceted realism
  const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 0.08), darkMat);
  mullion.position.set(0, 0.99, -1.46);
  mullion.rotation.x = 0.72;
  group.add(mullion);

  // Sliding side cabin doors with recessed dark observation windows
  for (const s of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.32), heloGlassMat);
    win.rotation.y = (s * Math.PI) / 2;
    win.position.set(s * 0.635, 0.84, 0.22);
    group.add(win);
    const doorRail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.35), darkMat);
    doorRail.position.set(s * 0.635, 0.56, 0.28);
    group.add(doorRail);
  }

  // 3. Sculpted Twin T700 Turboshaft Engine Nacelles + Intakes + IR Suppressor Exhausts
  for (const s of [-1, 1]) {
    const nac = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 1.15, 6, 10), bodyMat);
    nac.rotation.x = Math.PI / 2;
    nac.position.set(s * 0.38, 1.38, -0.05);
    nac.castShadow = true;
    group.add(nac);
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.22, 8), darkMat);
    intake.rotation.x = Math.PI / 2;
    intake.position.set(s * 0.38, 1.38, -0.78);
    group.add(intake);
    const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.36, 8), tireMat);
    exh.rotation.x = Math.PI / 2 - 0.12;
    exh.position.set(s * 0.38, 1.36, 0.72);
    group.add(exh);
  }

  // Chin-Mounted Electro-Optical FLIR Gimbal Turret + Belly APS-153 Maritime Radar Radome
  const flirYoke = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.18), darkMat);
  flirYoke.position.set(0, 0.34, -1.86);
  const flirBall = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), tireMat);
  flirBall.position.set(0, 0.24, -1.92);
  const flirLens = new THREE.Mesh(new THREE.CircleGeometry(0.08, 10), heloGlassMat);
  flirLens.rotation.y = Math.PI;
  flirLens.position.set(0, 0.24, -2.085);
  group.add(flirYoke, flirBall, flirLens);

  const bellyRadar = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.36, 0.18, 14), darkMat);
  bellyRadar.position.set(0, 0.14, -0.68);
  group.add(bellyRadar);

  // Starboard Rescue Hoist Boom
  const hoistArm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.16), darkMat);
  hoistArm.position.set(0.72, 1.18, -0.15);
  const hoistDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 8), metalMat);
  hoistDrum.rotation.z = Math.PI / 2;
  hoistDrum.position.set(0.88, 1.12, -0.15);
  group.add(hoistArm, hoistDrum);

  // 4. Angled Side Sponsons / Stub Wings carrying Mk 54 Torpedoes & Auxiliary Fuel Tanks + Wheeled Landing Gear
  const wheelGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.11, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.12, 8);
  rimGeo.rotateZ(Math.PI / 2);
  for (const s of [-1, 1]) {
    // Swept main landing gear sponson arm + oleo strut + dual tire wheel assembly
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.26), bodyMat);
    arm.position.set(s * 0.72, 0.42, -0.78);
    arm.rotation.z = s * -0.28;
    group.add(arm);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.38, 6), metalMat);
    strut.position.set(s * 0.94, 0.29, -0.78);
    group.add(strut);
    for (const wxOff of [-0.06, 0.06]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(s * (0.94 + wxOff), 0.16, -0.78);
      const rim = new THREE.Mesh(rimGeo, metalMat);
      rim.position.set(s * (0.94 + wxOff), 0.16, -0.78);
      group.add(wheel, rim);
    }

    // Angled stub weapon/fuel wing pylon
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 0.36), bodyMat);
    pylon.position.set(s * 0.84, 0.56, 0.28);
    pylon.rotation.z = s * -0.22;
    group.add(pylon);

    if (s < 0) {
      // Port: Aux external drop fuel tank
      const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 1.05, 6, 10), ordnanceMat);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(-1.05, 0.36, 0.32);
      group.add(tank);
    } else {
      // Starboard: Mk 54 ASW torpedo with orange exercise nose band
      const torp = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.96, 6, 10), ordnanceMat);
      torp.rotation.x = Math.PI / 2;
      torp.position.set(1.05, 0.36, 0.32);
      const noseBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.092, 0.092, 0.14, 8),
        new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45 }),
      );
      noseBand.rotation.x = Math.PI / 2;
      noseBand.position.set(1.05, 0.36, -0.05);
      group.add(torp, noseBand);
    }
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.08, 10), tireMat);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, 0.20, 3.88);
  const tailStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.66, 6), metalMat);
  tailStrut.position.set(0, 0.52, 3.88);
  group.add(tailWheel, tailStrut);

  // 5. Canted Swept Vertical Tail Fin + Low-Mounted Horizontal Stabilator with Endplates
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.76, 0);
  finShape.lineTo(1.36, 1.24);
  finShape.lineTo(0.84, 1.24);
  finShape.lineTo(0.18, 0.22);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.10,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  finGeo.rotateY(-Math.PI / 2);
  const tailFin = new THREE.Mesh(finGeo, accentMat);
  tailFin.position.set(0.05, 0.86, 3.45);
  tailFin.rotation.z = -0.14; // Authentic 20-degree canted MH-60R vertical tail pylon!
  tailFin.castShadow = true;
  group.add(tailFin);

  const stabShape = new THREE.Shape();
  stabShape.moveTo(-0.98, 0.12);
  stabShape.lineTo(0.98, 0.12);
  stabShape.lineTo(0.84, -0.34);
  stabShape.lineTo(-0.84, -0.34);
  stabShape.closePath();
  const stabGeo = new THREE.ExtrudeGeometry(stabShape, { depth: 0.05, bevelEnabled: false });
  stabGeo.rotateX(-Math.PI / 2);
  const stabilator = new THREE.Mesh(stabGeo, bodyMat);
  stabilator.position.set(0, 0.84, 4.02);
  group.add(stabilator);

  // 6. Tilted 4-Blade Main Rotor Swashplate Hub + Tapered Airfoil Blades with Realistic Droop
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.72, -0.18);
  mainRotor.rotation.x = -0.04; // Subtle forward mast flight tilt
  const hubMast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.34, 10), darkMat);
  hubMast.position.y = -0.08;
  mainRotor.add(hubMast);
  const swashplate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.10, 8), metalMat);
  swashplate.position.y = -0.04;
  mainRotor.add(swashplate);
  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.12, 10), darkMat);
  hubCap.position.y = 0.04;
  mainRotor.add(hubCap);

  const bladeGeo = new THREE.BoxGeometry(2.72, 0.036, 0.17);
  bladeGeo.translate(1.36, 0, 0);
  for (let i = 0; i < 4; i++) {
    const bPivot = new THREE.Group();
    bPivot.rotation.y = (i * Math.PI) / 2;
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.14), metalMat);
    cuff.position.x = 0.22;
    const blade = new THREE.Mesh(bladeGeo, darkMat);
    blade.position.set(0.26, 0.0, 0);
    blade.rotation.z = -0.032; // Subtle static blade droop!
    bPivot.add(cuff, blade);
    mainRotor.add(bPivot);
  }
  const mainBlur = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 2.95, 28),
    new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }),
  );
  mainBlur.rotation.x = -Math.PI / 2;
  mainBlur.position.y = -0.04;
  mainRotor.add(mainBlur);
  group.add(mainRotor);

  // 7. Canted 4-Blade Tail Rotor on Port Pylon Gearbox
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.32, 1.94, 4.38);
  tailRotor.rotation.z = -0.14;
  const tHub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.20, 8), darkMat);
  tHub.rotation.z = Math.PI / 2;
  tailRotor.add(tHub);
  for (let i = 0; i < 4; i++) {
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.64, 0.08), darkMat);
    const ang = (i * Math.PI) / 2;
    tb.position.set(0.04, Math.cos(ang) * 0.28, Math.sin(ang) * 0.28);
    tb.rotation.x = ang;
    tailRotor.add(tb);
  }
  const tailBlur = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 16),
    new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
  );
  tailBlur.rotation.y = Math.PI / 2;
  tailBlur.position.x = 0.04;
  tailRotor.add(tailBlur);
  group.add(tailRotor);

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 2.7, 6.2),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.set(0, 1.15, 0.55);
  if (isInteractive) {
    hitProxy.layers.set(1);
  }
  group.add(hitProxy);

  return { group, hitProxy, mainRotor, tailRotor, accentMat };
}

/**
 * Multi-Stage Tactical Destroyer Vertical-Launch Missile (SM-6 / Tomahawk style)
 * with armored VLS launch collar ring, tapered ogive radome, dorsal raceway spine,
 * folding mid-body strakes, cruciform tail control fins & HDR rocket booster plume!
 */
export function buildRealisticMissile(accentHex: number, isInteractive = true): MissileRig {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.3, metalness: 0.38 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x26313d, roughness: 0.44, metalness: 0.66 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.3,
    metalness: 0.25,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.28,
  });

  // Flush Recessed Armored VLS Hatch Frame + Dark Silo Opening + Twin Hinged Blast Doors
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b4754, roughness: 0.62, metalness: 0.48 });
  const siloMat = new THREE.MeshBasicMaterial({ color: 0x090d12 });
  const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 1.18), frameMat);
  frameOuter.position.y = 0.03;
  group.add(frameOuter);

  const siloWell = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), siloMat);
  siloWell.rotation.x = -Math.PI / 2;
  siloWell.position.y = 0.065;
  group.add(siloWell);

  const hazardTrim = new THREE.Mesh(
    new THREE.RingGeometry(0.58, 0.70, 4),
    new THREE.MeshBasicMaterial({ color: accentHex, side: THREE.DoubleSide }),
  );
  hazardTrim.rotation.x = -Math.PI / 2;
  hazardTrim.rotation.z = Math.PI / 4;
  hazardTrim.position.y = 0.07;
  group.add(hazardTrim);

  // Hinged split armored VLS hatch blast doors (swing open on ignition!)
  const hatchDoorL = new THREE.Group();
  hatchDoorL.position.set(-0.46, 0.07, 0);
  const doorLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.92), darkMat);
  doorLMesh.position.set(0.23, 0.02, 0);
  hatchDoorL.add(doorLMesh);
  group.add(hatchDoorL);

  const hatchDoorR = new THREE.Group();
  hatchDoorR.position.set(0.46, 0.07, 0);
  const doorRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.92), darkMat);
  doorRMesh.position.set(-0.23, 0.02, 0);
  hatchDoorR.add(doorRMesh);
  group.add(hatchDoorR);

  const missileBody = new THREE.Group();
  missileBody.visible = false; // Concealed cleanly inside recessed VLS hatch while parked!

  // Lower darkened solid rocket booster stage
  const booster = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.37, 0.95, 14), darkMat);
  booster.position.y = 0.68;
  booster.castShadow = true;
  missileBody.add(booster);

  // Upper titanium missile sustainer stage
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.34, 2.2, 14), bodyMat);
  shaft.position.y = 2.25;
  shaft.castShadow = true;
  missileBody.add(shaft);

  // Cable raceway spine along body
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 0.72), darkMat);
  spine.position.y = 1.9;
  missileBody.add(spine);

  // Tactical Yellow High-Explosive Warhead Band + Dark Telemetry Stencil Band
  const bandMid = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.325, 0.40, 14), accentMat);
  bandMid.position.y = 2.95;
  missileBody.add(bandMid);
  const warheadBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.328, 0.328, 0.14, 14),
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.18 }),
  );
  warheadBand.position.y = 3.26;
  missileBody.add(warheadBand);
  const stencilBand = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.16, 14), darkMat);
  stencilBand.position.y = 1.65;
  missileBody.add(stencilBand);

  // Curved Ogive Nose Radome + Dark Infrared Seeker Tip
  const nose = new THREE.Mesh(createOgiveCone(0.31, 1.32, 14), bodyMat);
  nose.position.y = 3.35;
  nose.castShadow = true;
  missileBody.add(nose);
  const seekerTip = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), darkMat);
  seekerTip.position.y = 4.65;
  missileBody.add(seekerTip);

  // 4 Swept Cruciform Tail Control Fins + Mid-body Dorsal Strakes
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.92, 0.6), darkMat);
    fin.position.set(Math.sin(ang) * 0.46, 0.62, Math.cos(ang) * 0.46);
    fin.rotation.y = ang;
    missileBody.add(fin);

    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.25, 0.24), bodyMat);
    strake.position.set(Math.sin(ang) * 0.36, 2.1, Math.cos(ang) * 0.36);
    strake.rotation.y = ang;
    missileBody.add(strake);
  }

  // Thrust Vectoring Nozzle
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.28, 12), darkMat);
  nozzle.position.y = 0.14;
  missileBody.add(nozzle);

  // HDR Rocket Ignition Exhaust Plume (Selective Bloom trigger!)
  const flameCoreGeo = new THREE.ConeGeometry(0.28, 2.5, 10);
  flameCoreGeo.rotateX(Math.PI);
  flameCoreGeo.translate(0, -1.25, 0);
  const flameCore = new THREE.Mesh(
    flameCoreGeo,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.2, 3.0, 2.1),
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const shockMat = createShockDiamondMaterial();
  const missileShockGeo = new THREE.ConeGeometry(0.21, 3.1, 8, 1, true);
  missileShockGeo.rotateX(Math.PI);
  missileShockGeo.translate(0, -1.55, 0);
  const missileShock = new THREE.Mesh(missileShockGeo, shockMat);
  flameCore.add(missileShock);

  flameCore.position.y = 0.04;
  flameCore.visible = false;
  missileBody.add(flameCore);

  const flameOuterGeo = new THREE.ConeGeometry(0.54, 4.6, 10);
  flameOuterGeo.rotateX(Math.PI);
  flameOuterGeo.translate(0, -2.3, 0);
  const flameOuter = new THREE.Mesh(
    flameOuterGeo,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.8, 1.0, 0.18),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  flameOuter.position.y = 0.04;
  flameOuter.visible = false;
  missileBody.add(flameOuter);

  group.add(missileBody);

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 3.2, 2.8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.y = 1.2;
  if (isInteractive) {
    hitProxy.layers.set(1);
  }
  group.add(hitProxy);

  return { group, missileBody, hatchDoorL, hatchDoorR, hitProxy, flameCore, flameOuter, shockMat, accentMat };
}

export interface OspreyRig {
  group: THREE.Group;
  propL: THREE.Object3D;
  propR: THREE.Object3D;
}

/**
 * Build iconic CMV-22B Osprey Tiltrotor Carrier Onboard Delivery (COD) aircraft:
 * High straight wing, boxy cargo ramp fuselage, H-tail twin fins, tilting engine nacelles & giant 3-blade proprotors.
 */
export function buildCMVOsprey(
  liveryTex?: THREE.CanvasTexture,
  bumpTex?: THREE.CanvasTexture,
): OspreyRig {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xa6b2be,
    map: liveryTex,
    bumpMap: bumpTex,
    bumpScale: 0.025,
    roughness: 0.48,
    metalness: 0.36,
    envMapIntensity: 0.9,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x222c37, roughness: 0.4, metalness: 0.72 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1f2e,
    roughness: 0.08,
    metalness: 0.84,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.35,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.9 });

  // Main boxy fuselage & lower landing sponsons
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.96, 3.85), bodyMat);
  hull.position.set(0, 0.88, 0.15);
  hull.castShadow = true;
  group.add(hull);

  // Rounded cockpit nose & dark angled windscreens
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 8), bodyMat);
  nose.scale.set(1.0, 0.82, 1.38);
  nose.position.set(0, 0.84, -1.92);
  group.add(nose);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.65), glassMat);
  windshield.position.set(0, 1.08, -1.88);
  windshield.rotation.x = 0.28;
  group.add(windshield);

  // Lower main gear sponsons flanking fuselage
  for (const sx of [-0.68, 0.68]) {
    const sponson = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 1.85), bodyMat);
    sponson.position.set(sx, 0.56, 0.28);
    group.add(sponson);
  }

  // Tapered rear cargo ramp tail section
  const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.68, 1.9), bodyMat);
  tailBoom.position.set(0, 1.08, 2.55);
  tailBoom.rotation.x = -0.14;
  group.add(tailBoom);

  // High straight rectangular main wing
  const wing = new THREE.Mesh(new THREE.BoxGeometry(4.95, 0.16, 1.02), bodyMat);
  wing.position.set(0, 1.44, -0.12);
  wing.castShadow = true;
  group.add(wing);

  // Twin vertical H-tail stabilizer fins
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.1, 0.56), bodyMat);
  hStab.position.set(0, 1.24, 3.4);
  group.add(hStab);
  for (const sx of [-1.24, 1.24]) {
    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.12, 0.72), bodyMat);
    vFin.position.set(sx, 1.56, 3.46);
    vFin.castShadow = true;
    group.add(vFin);
  }

  // Twin Wingtip Engine Nacelles tilted vertically (helicopter mode) with 3-blade proprotors!
  const makeRotor = (): THREE.Group => {
    const r = new THREE.Group();
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 8), darkMat);
    r.add(hub);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 1.85), darkMat);
      blade.position.set(Math.sin(a) * 0.92, 0.05, Math.cos(a) * 0.92);
      blade.rotation.y = a;
      r.add(blade);
    }
    const rBlur = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 1.86, 22),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }),
    );
    rBlur.rotation.x = -Math.PI / 2;
    rBlur.position.y = 0.05;
    r.add(rBlur);
    return r;
  };

  const propL = makeRotor();
  const propR = makeRotor();
  for (const [sx, prop] of [
    [-2.48, propL],
    [2.48, propR],
  ] as [number, THREE.Group][]) {
    const nacelle = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.22, 0.78), bodyMat);
    nacelle.position.set(sx, 1.82, -0.18);
    nacelle.castShadow = true;
    group.add(nacelle);
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 10), darkMat);
    intake.position.set(sx, 2.46, -0.18);
    group.add(intake);
    prop.position.set(sx, 2.58, -0.18);
    group.add(prop);
  }

  // Tricycle wheels
  const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.12, 8);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [0, -1.52],
    [-0.68, 0.45],
    [0.68, 0.45],
  ] as [number, number][]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.18, wz);
    group.add(w);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), darkMat);
    strut.position.set(wx, 0.36, wz);
    group.add(strut);
  }

  return { group, propL, propR };
}

/**
 * Build EA-18G Growler Electronic Attack variant (Super Hornet frame + wingtip ALQ-218 pods & ALQ-99 jamming canisters)
 */
export function buildEA18GGrowler(
  liveryTex?: THREE.CanvasTexture,
  bumpTex?: THREE.CanvasTexture,
): FighterJetRig {
  const rig = buildRealisticFighterJet(0x475569, false, liveryTex, bumpTex, true);
  const podMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.42, metalness: 0.25 });
  const ramMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 });

  // Underwing AN/ALQ-99 jamming canisters (wingtips folded cleanly on deck apron)
  for (const s of [-1, 1]) {
    const jammer = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 1.65, 5, 8), podMat);
    jammer.rotation.x = Math.PI / 2;
    jammer.position.set(s * 1.15, 0.38, 0.45);
    rig.group.add(jammer);
    const turbine = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 8), ramMat);
    turbine.rotation.x = Math.PI / 2;
    turbine.position.set(s * 1.15, 0.38, -0.46);
    rig.group.add(turbine);
  }
  return rig;
}

/** Suspended cargo sling net hanging beneath an MH-60S VERTREP logistics helicopter */
export function buildVertrepCargoSling(): THREE.Group {
  const g = new THREE.Group();
  const cableMat = new THREE.LineBasicMaterial({ color: 0x1e293b });
  const palletMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
  const netMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, wireframe: true });

  const pts = [new THREE.Vector3(0, 0.25, 0), new THREE.Vector3(0, -1.65, 0)];
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat));

  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.95), palletMat);
  crate.position.y = -1.95;
  crate.castShadow = true;
  g.add(crate);

  const cargoNet = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.74, 1.02), netMat);
  cargoNet.position.y = -1.95;
  g.add(cargoNet);
  return g;
}

