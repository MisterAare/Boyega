import * as THREE from 'three';
import {
  BattleHudState,
  BattleKind,
  TRIBE_INFO,
  TribeId,
  WaterWinner,
} from '../data/villageData';
import { VillageMaterials } from './materials';
import { buildPirateShip, BuiltRiverPorts, RiverVesselAnim } from './portBuilders';
import { buildArticulatedEquine, ArticulatedHorseRig } from './townDistricts';

export interface BattleAudioCallbacks {
  onHorn: (isPirate: boolean) => void;
  onExplosion: () => void;
  onClash?: () => void;
}

type BattlePhase =
  | 'peace'
  | 'naval_clash'
  | 'naval_retreat'
  | 'land_clash'
  | 'land_retreat';

interface BattleSoldierUnit {
  root: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  baseX: number;
  baseZ: number;
  role: 'commander' | 'cavalry_flank' | 'banner' | 'infantry' | 'archer';
  horse?: ArticulatedHorseRig;
  phase: number;
  flankSign: -1 | 1;
}

interface SiegeCatapultUnit {
  root: THREE.Group;
  armPivot: THREE.Group;
  wheels: THREE.Mesh[];
  side: -1 | 1;
  baseX: number;
  baseZ: number;
  fireCooldown: number;
  recoilPhase: number;
}

interface ActiveProjectile {
  mesh: THREE.Mesh;
  active: boolean;
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
  arcHeight: number;
  progress: number;
  duration: number;
  kind: 'cannonball' | 'arrow' | 'fireball';
  isWaterTarget?: boolean;
}

interface ActiveSmokePuff {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
  startScale: number;
  endScale: number;
}

interface ActiveWaterSplash {
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  plume: THREE.Mesh;
  plumeMat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  life: number;
}

interface ShipDamagePlume {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

const TRIBES: TribeId[] = ['vanguard', 'verdant', 'cobalt'];
const SEA_ARENA_CENTER: [number, number] = [29.0, 25.5];
const LAND_ARENA_CENTER: [number, number] = [17.2, -8.8];

function addMeshPart(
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

function lerpAngle(current: number, target: number, alpha: number): number {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * alpha;
}

export class BattleDirector {
  private readonly scene: THREE.Scene;
  private readonly mats: VillageMaterials;
  private readonly ports: BuiltRiverPorts;
  private readonly pirateTownGroups: THREE.Group[];
  private readonly royalGuardObjects: THREE.Object3D[];
  private readonly audio: BattleAudioCallbacks;
  private readonly useShadows: boolean;

  private readonly disposables: THREE.BufferGeometry[] = [];
  private readonly localMaterials: THREE.Material[] = [];

  // Sovereignty state
  private waterWinner: WaterWinner = 'navy';
  private landRulerTribe: TribeId = 'vanguard';
  private announcement: string | null = null;
  private announcementTimer = 0;

  // Phase & Scheduling (mutual exclusion guaranteed)
  private phase: BattlePhase = 'peace';
  private phaseTime = 0;
  private phaseDuration = 0;
  private activeBattleKind: BattleKind | null = null;
  private nextScheduledKind: BattleKind = 'naval';
  private nextBattleCooldown = 7.5;
  private navalBattleCount = 0;
  private landBattleCount = 0;

  // Naval Armada actors (3 Navy warships vs 4 Pirate armada ships)
  private pirateVesselsRoot: THREE.Group;
  private pirateShips: THREE.Group[] = [];
  private pirateDamageFires: ShipDamagePlume[] = [];
  private navyDamageFires: ShipDamagePlume[] = [];
  private plannedNavalWinner: WaterWinner = 'pirates';
  private pirateSavedPos: THREE.Vector3[] = [];
  private navySavedStartPos: THREE.Vector3[] = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  private navySavedStartYaw: number[] = [0, 0, 0];
  private cannonFireCooldown = 0;
  private explosionAudioCooldown = 0;
  private damageSmokeCooldown = 0;

  // Land Battalion actors (16 warriors + 2 siege catapults per side + camp stakes)
  private landRoot: THREE.Group;
  private armyAMat: THREE.MeshStandardMaterial;
  private armyBMat: THREE.MeshStandardMaterial;
  private tribeA: TribeId = 'vanguard';
  private tribeB: TribeId = 'verdant';
  private plannedLandWinner: TribeId = 'verdant';
  private armyAUnits: BattleSoldierUnit[] = [];
  private armyBUnits: BattleSoldierUnit[] = [];
  private armyACatapults: SiegeCatapultUnit[] = [];
  private armyBCatapults: SiegeCatapultUnit[] = [];
  private campFlames: THREE.Mesh[] = [];
  private arrowVolleyCooldown = 0;
  private clashAudioCooldown = 0;
  private sparkCooldown = 0;

  // Pooled projectiles, smoke/fire puffs, water geysers & dynamic flash lights
  private fxRoot: THREE.Group;
  private projectiles: ActiveProjectile[] = [];
  private smokePuffs: ActiveSmokePuff[] = [];
  private waterSplashes: ActiveWaterSplash[] = [];
  private battleFlashLights: THREE.PointLight[] = [];
  private flashLightCursor = 0;

  constructor(options: {
    scene: THREE.Scene;
    mats: VillageMaterials;
    ports: BuiltRiverPorts;
    pirateTownGroups: THREE.Group[];
    royalGuardObjects: THREE.Object3D[];
    useShadows: boolean;
    audio: BattleAudioCallbacks;
  }) {
    this.scene = options.scene;
    this.mats = options.mats;
    this.ports = options.ports;
    this.pirateTownGroups = options.pirateTownGroups;
    this.royalGuardObjects = options.royalGuardObjects;
    this.useShadows = options.useShadows;
    this.audio = options.audio;

    this.armyAMat = new THREE.MeshStandardMaterial({
      color: TRIBE_INFO.vanguard.primaryNum,
      roughness: 0.68,
      metalness: 0.14,
    });
    this.armyBMat = new THREE.MeshStandardMaterial({
      color: TRIBE_INFO.verdant.primaryNum,
      roughness: 0.68,
      metalness: 0.14,
    });
    this.localMaterials.push(this.armyAMat, this.armyBMat);

    // 4-ship Pirate Armada
    this.pirateVesselsRoot = new THREE.Group();
    this.pirateVesselsRoot.visible = false;
    const pFlagship = buildPirateShip(this.mats, this.disposables, 'flagship', 1.26);
    const pBrigA = buildPirateShip(this.mats, this.disposables, 'brig', 1.08);
    const pBrigB = buildPirateShip(this.mats, this.disposables, 'brig', 1.04);
    const pRaider = buildPirateShip(this.mats, this.disposables, 'brig', 0.86);
    this.pirateShips = [pFlagship, pBrigA, pBrigB, pRaider];
    this.pirateSavedPos = this.pirateShips.map(() => new THREE.Vector3());

    // Attach toggleable deck fire plumes onto Pirate & Navy vessels for critical hit state
    const fireConeGeo = this.trackGeo(new THREE.ConeGeometry(0.45, 1.35, 7));
    const attachDamageFire = (ship: THREE.Object3D, list: ShipDamagePlume[]) => {
      const fMat = new THREE.MeshBasicMaterial({
        color: 0xff6a1a,
        transparent: true,
        opacity: 0.9,
      });
      this.localMaterials.push(fMat);
      const fireMesh = new THREE.Mesh(fireConeGeo, fMat);
      fireMesh.position.set(0, 1.2, 0.15);
      fireMesh.visible = false;
      ship.add(fireMesh);
      list.push({ mesh: fireMesh, mat: fMat });
    };
    this.pirateShips.forEach((s) => {
      attachDamageFire(s, this.pirateDamageFires);
      this.pirateVesselsRoot.add(s);
    });
    attachDamageFire(this.ports.royalNavyVessels.flagship.root, this.navyDamageFires);
    attachDamageFire(this.ports.royalNavyVessels.escort.root, this.navyDamageFires);
    attachDamageFire(this.ports.royalNavyVessels.guard.root, this.navyDamageFires);

    this.applyShadowFlags(this.pirateVesselsRoot);
    this.scene.add(this.pirateVesselsRoot);

    // Grand Land Battle Arena (war camps, palisade stakes, braziers, 32 soldiers & 4 siege catapults)
    this.landRoot = new THREE.Group();
    this.landRoot.visible = false;
    this.buildLandCampProps();
    this.armyAUnits = this.buildBattalion(this.armyAMat, -1);
    this.armyBUnits = this.buildBattalion(this.armyBMat, 1);
    for (const u of [...this.armyAUnits, ...this.armyBUnits]) {
      this.landRoot.add(u.root);
    }
    this.armyACatapults = [
      this.buildSiegeCatapult(this.armyAMat, -1, -4.45, -1.65),
      this.buildSiegeCatapult(this.armyAMat, -1, -4.45, 1.65),
    ];
    this.armyBCatapults = [
      this.buildSiegeCatapult(this.armyBMat, 1, 4.45, -1.65),
      this.buildSiegeCatapult(this.armyBMat, 1, 4.45, 1.65),
    ];
    this.applyShadowFlags(this.landRoot);
    this.scene.add(this.landRoot);

    // FX root (cannonballs, arrows, siege fireballs, smoke, water splashes & battle flash lights)
    this.fxRoot = new THREE.Group();
    this.scene.add(this.fxRoot);
    this.initPools();

    this.applySovereignty();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposables.push(g);
    return g;
  }

  private applyShadowFlags(root: THREE.Object3D) {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = this.useShadows;
        obj.receiveShadow = false;
      }
    });
  }

  private buildLandCampProps() {
    const mats = this.mats;
    const stakeGeo = this.trackGeo(new THREE.CylinderGeometry(0.035, 0.055, 0.95, 6));
    const brazierBowlGeo = this.trackGeo(new THREE.CylinderGeometry(0.22, 0.14, 0.2, 8));
    const brazierLegGeo = this.trackGeo(new THREE.CylinderGeometry(0.035, 0.04, 0.55, 6));
    const flameGeo = this.trackGeo(new THREE.ConeGeometry(0.16, 0.42, 7));

    for (const side of [-1, 1] as const) {
      const fMat = side < 0 ? this.armyAMat : this.armyBMat;
      // Defensive sharpened wooden palisade stakes on camp edges
      for (let i = -2; i <= 2; i++) {
        addMeshPart(
          this.landRoot,
          stakeGeo,
          mats.timberDark,
          [side * 5.0, 0.36, i * 1.32],
          [0, 0, -side * 0.46],
        );
      }
      // Flaming War Braziers flanking each camp line
      for (const bz of [-2.95, 2.95]) {
        addMeshPart(this.landRoot, brazierLegGeo, mats.castIron, [side * 4.55, 0.28, bz]);
        addMeshPart(this.landRoot, brazierBowlGeo, mats.castIron, [side * 4.55, 0.58, bz]);
        const fl = addMeshPart(this.landRoot, flameGeo, mats.fireFlame, [side * 4.55, 0.84, bz]);
        this.campFlames.push(fl);
      }
      // Flanking Command Banner Totems behind camps
      addMeshPart(
        this.landRoot,
        this.trackGeo(new THREE.CylinderGeometry(0.035, 0.045, 2.25, 6)),
        mats.timberDark,
        [side * 5.15, 1.12, 0],
      );
      addMeshPart(
        this.landRoot,
        this.trackGeo(new THREE.BoxGeometry(0.05, 0.68, 0.96)),
        fMat,
        [side * 5.15, 1.88, 0],
      );
      addMeshPart(
        this.landRoot,
        this.trackGeo(new THREE.OctahedronGeometry(0.12, 0)),
        mats.brass,
        [side * 5.15, 2.34, 0],
      );
    }
  }

  private buildSiegeCatapult(
    factionMat: THREE.Material,
    side: -1 | 1,
    bx: number,
    bz: number,
  ): SiegeCatapultUnit {
    const d = this.disposables;
    const mats = this.mats;
    const root = new THREE.Group();
    root.position.set(bx, 0, bz);
    root.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;

    // Wheeled heavy siege timber frame
    addMeshPart(root, this.trackGeo(new THREE.BoxGeometry(0.88, 0.14, 1.28)), mats.timberDark, [0, 0.24, 0]);
    addMeshPart(root, this.trackGeo(new THREE.BoxGeometry(0.14, 0.72, 0.18)), mats.timberWarm, [-0.36, 0.58, 0.24]);
    addMeshPart(root, this.trackGeo(new THREE.BoxGeometry(0.14, 0.72, 0.18)), mats.timberWarm, [0.36, 0.58, 0.24]);
    addMeshPart(root, this.trackGeo(new THREE.BoxGeometry(0.92, 0.14, 0.16)), mats.timberDark, [0, 0.88, 0.24]);
    addMeshPart(root, this.trackGeo(new THREE.BoxGeometry(0.76, 0.18, 0.06)), factionMat, [0, 0.54, 0.58]);

    const wheelGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 10));
    wheelGeo.rotateZ(Math.PI / 2);
    const wheels: THREE.Mesh[] = [];
    for (const [wx, wz] of [
      [-0.48, -0.42],
      [0.48, -0.42],
      [-0.48, 0.42],
      [0.48, 0.42],
    ]) {
      wheels.push(addMeshPart(root, wheelGeo, mats.timberDark, [wx, 0.24, wz]));
    }

    // Swinging throwing arm + iron sling cup holding glowing pitch boulder
    const armPivot = new THREE.Group();
    armPivot.position.set(0, 0.34, 0.16);
    addMeshPart(armPivot, this.trackGeo(new THREE.BoxGeometry(0.11, 0.11, 1.25)), mats.timberWarm, [0, 0, -0.42]);
    addMeshPart(armPivot, this.trackGeo(new THREE.CylinderGeometry(0.17, 0.13, 0.12, 8)), mats.castIron, [0, 0.08, -1.02]);
    addMeshPart(armPivot, this.trackGeo(new THREE.SphereGeometry(0.14, 7, 6)), mats.fireFlame, [0, 0.15, -1.02]);
    armPivot.rotation.x = 0.25;
    root.add(armPivot);

    this.landRoot.add(root);
    return {
      root,
      armPivot,
      wheels,
      side,
      baseX: bx,
      baseZ: bz,
      fireCooldown: side < 0 ? 1.0 + Math.abs(bz) * 0.4 : 1.7 + Math.abs(bz) * 0.4,
      recoilPhase: 0,
    };
  }

  private initPools() {
    const cannonGeo = this.trackGeo(new THREE.SphereGeometry(0.16, 7, 6));
    const cannonMat = new THREE.MeshStandardMaterial({
      color: 0x1a1c20,
      roughness: 0.45,
      metalness: 0.78,
    });
    const arrowGeo = this.trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 5));
    arrowGeo.rotateX(Math.PI / 2);
    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0xf7e3b5,
      emissive: 0x6b4512,
      emissiveIntensity: 0.42,
      roughness: 0.55,
    });
    const fireballGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.24, 0));
    const fireballMat = new THREE.MeshBasicMaterial({
      color: 0xff7b24,
    });
    this.localMaterials.push(cannonMat, arrowMat, fireballMat);

    for (let i = 0; i < 44; i++) {
      const m = new THREE.Mesh(cannonGeo, cannonMat);
      m.visible = false;
      this.fxRoot.add(m);
      this.projectiles.push({
        mesh: m,
        active: false,
        startX: 0,
        startY: 0,
        startZ: 0,
        endX: 0,
        endY: 0,
        endZ: 0,
        arcHeight: 2.2,
        progress: 0,
        duration: 0.85,
        kind: 'cannonball',
      });
    }

    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(arrowGeo, arrowMat);
      m.visible = false;
      this.fxRoot.add(m);
      this.projectiles.push({
        mesh: m,
        active: false,
        startX: 0,
        startY: 0,
        startZ: 0,
        endX: 0,
        endY: 0,
        endZ: 0,
        arcHeight: 2.0,
        progress: 0,
        duration: 0.62,
        kind: 'arrow',
      });
    }

    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(fireballGeo, fireballMat);
      m.visible = false;
      this.fxRoot.add(m);
      this.projectiles.push({
        mesh: m,
        active: false,
        startX: 0,
        startY: 0,
        startZ: 0,
        endX: 0,
        endY: 0,
        endZ: 0,
        arcHeight: 3.4,
        progress: 0,
        duration: 1.05,
        kind: 'fireball',
      });
    }

    const puffGeo = this.trackGeo(new THREE.IcosahedronGeometry(0.35, 1));
    for (let i = 0; i < 72; i++) {
      const pMat = new THREE.MeshBasicMaterial({
        color: 0xffd7a8,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      });
      this.localMaterials.push(pMat);
      const m = new THREE.Mesh(puffGeo, pMat);
      m.visible = false;
      this.fxRoot.add(m);
      this.smokePuffs.push({
        mesh: m,
        mat: pMat,
        active: false,
        age: 0,
        life: 0.85,
        vx: 0,
        vy: 1,
        vz: 0,
        startScale: 0.4,
        endScale: 2.4,
      });
    }

    // Water Geyser Splash Pools (expanding sea foam ring + towering splash column)
    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.28, 0.56, 18));
    ringGeo.rotateX(-Math.PI / 2);
    const plumeGeo = this.trackGeo(new THREE.ConeGeometry(0.42, 1.9, 8));
    plumeGeo.translate(0, 0.95, 0);
    for (let i = 0; i < 16; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xe2f5ff,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const plMat = new THREE.MeshBasicMaterial({
        color: 0xd0f0ff,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      });
      this.localMaterials.push(rMat, plMat);
      const ring = new THREE.Mesh(ringGeo, rMat);
      const plume = new THREE.Mesh(plumeGeo, plMat);
      ring.visible = false;
      plume.visible = false;
      this.fxRoot.add(ring, plume);
      this.waterSplashes.push({
        ring,
        ringMat: rMat,
        plume,
        plumeMat: plMat,
        active: false,
        age: 0,
        life: 0.95,
      });
    }

    // Dynamic battle flash PointLights (shadow-free for high performance)
    for (let i = 0; i < 2; i++) {
      const light = new THREE.PointLight(0xff8e36, 0, 22, 1.5);
      light.position.set(0, -10, 0);
      this.fxRoot.add(light);
      this.battleFlashLights.push(light);
    }
  }

  private buildSoldierUnit(
    factionMat: THREE.Material,
    role: 'commander' | 'cavalry_flank' | 'banner' | 'infantry' | 'archer',
  ): {
    root: THREE.Group;
    torso: THREE.Group;
    leftArm: THREE.Group;
    rightArm: THREE.Group;
    leftLeg: THREE.Group;
    rightLeg: THREE.Group;
  } {
    const mats = this.mats;
    const root = new THREE.Group();
    const mounted = role === 'commander' || role === 'cavalry_flank';

    const thighGeo = this.trackGeo(new THREE.CylinderGeometry(0.052, 0.042, 0.19, 7));
    const shinGeo = this.trackGeo(new THREE.CylinderGeometry(0.042, 0.035, 0.15, 7));

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.08, mounted ? 0.2 : 0.34, 0);
    if (!mounted) {
      addMeshPart(leftLeg, thighGeo, mats.modernCharcoal, [0, -0.09, 0]);
      addMeshPart(leftLeg, shinGeo, mats.walkerBoots, [0, -0.24, 0]);
    } else {
      addMeshPart(leftLeg, thighGeo, mats.modernCharcoal, [-0.1, -0.08, 0.04], [0.4, 0, -0.25]);
    }
    root.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.08, mounted ? 0.2 : 0.34, 0);
    if (!mounted) {
      addMeshPart(rightLeg, thighGeo, mats.modernCharcoal, [0, -0.09, 0]);
      addMeshPart(rightLeg, shinGeo, mats.walkerBoots, [0, -0.24, 0]);
    } else {
      addMeshPart(rightLeg, thighGeo, mats.modernCharcoal, [0.1, -0.08, 0.04], [0.4, 0, 0.25]);
    }
    root.add(rightLeg);

    const torso = new THREE.Group();
    torso.position.set(0, mounted ? 0.22 : 0.36, 0);
    root.add(torso);

    addMeshPart(
      torso,
      this.trackGeo(new THREE.CylinderGeometry(0.15, 0.125, 0.37, 9)),
      factionMat,
      [0, 0.19, 0],
      [0, 0, 0],
      [1.06, 1, 0.76],
    );
    addMeshPart(torso, this.trackGeo(new THREE.SphereGeometry(0.112, 9, 8)), mats.skin, [0, 0.49, 0]);
    addMeshPart(
      torso,
      this.trackGeo(new THREE.SphereGeometry(0.126, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      mats.modernSteel,
      [0, 0.51, 0],
    );
    addMeshPart(
      torso,
      this.trackGeo(new THREE.TorusGeometry(0.092, 0.028, 5, 10, Math.PI)),
      factionMat,
      [0, 0.61, 0],
      [0, Math.PI / 2, 0],
    );

    const armGeo = this.trackGeo(new THREE.CylinderGeometry(0.04, 0.032, 0.25, 7));
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.18, 0.34, 0);
    addMeshPart(leftArm, armGeo, factionMat, [0, -0.12, 0]);
    torso.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.18, 0.34, 0);
    addMeshPart(rightArm, armGeo, factionMat, [0, -0.12, 0]);
    torso.add(rightArm);

    if (role === 'commander') {
      addMeshPart(rightArm, this.trackGeo(new THREE.BoxGeometry(0.04, 0.66, 0.08)), mats.modernSteel, [0, 0.16, 0.15], [0.4, 0, 0]);
      addMeshPart(leftArm, this.trackGeo(new THREE.CylinderGeometry(0.21, 0.21, 0.045, 10)), factionMat, [-0.06, -0.12, 0.08], [0, 0, Math.PI / 2]);
      addMeshPart(torso, this.trackGeo(new THREE.BoxGeometry(0.34, 0.48, 0.05)), factionMat, [0, 0.18, -0.14], [0.24, 0, 0]);
    } else if (role === 'cavalry_flank') {
      // Long cavalry lance with tribal pennant
      addMeshPart(rightArm, this.trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 1.78, 6)), mats.timberDark, [0, 0.28, 0.18], [0.46, 0, 0]);
      addMeshPart(rightArm, this.trackGeo(new THREE.ConeGeometry(0.045, 0.2, 5)), mats.modernSteel, [0, 1.12, 0.56], [0.46, 0, 0]);
      addMeshPart(rightArm, this.trackGeo(new THREE.BoxGeometry(0.03, 0.24, 0.38)), factionMat, [0, 0.85, 0.32], [0.46, 0, 0]);
    } else if (role === 'banner') {
      addMeshPart(rightArm, this.trackGeo(new THREE.CylinderGeometry(0.024, 0.028, 2.25, 6)), mats.timberDark, [0, 0.65, 0.08]);
      addMeshPart(rightArm, this.trackGeo(new THREE.BoxGeometry(0.045, 0.68, 0.98)), factionMat, [0, 1.4, -0.4]);
      addMeshPart(rightArm, this.trackGeo(new THREE.OctahedronGeometry(0.11, 0)), mats.brass, [0, 1.82, 0.08]);
    } else if (role === 'archer') {
      addMeshPart(leftArm, this.trackGeo(new THREE.TorusGeometry(0.3, 0.018, 5, 10, Math.PI)), mats.timberWarm, [0, -0.18, 0.14], [0, Math.PI / 2, -Math.PI / 2]);
      addMeshPart(torso, this.trackGeo(new THREE.CylinderGeometry(0.045, 0.038, 0.36, 7)), mats.horseSaddle, [-0.04, 0.24, -0.14], [0, 0, 0.4]);
    } else {
      // Heavy Shield-Wall Phalanx Infantry
      addMeshPart(leftArm, this.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.048, 10)), factionMat, [-0.06, -0.14, 0.08], [0, 0, Math.PI / 2]);
      addMeshPart(leftArm, this.trackGeo(new THREE.SphereGeometry(0.055, 6, 6)), mats.brass, [-0.09, -0.14, 0.08]);
      addMeshPart(rightArm, this.trackGeo(new THREE.CylinderGeometry(0.017, 0.02, 1.52, 6)), mats.timberDark, [0, 0.2, 0.12], [0.32, 0, 0]);
      addMeshPart(rightArm, this.trackGeo(new THREE.ConeGeometry(0.046, 0.18, 5)), mats.modernSteel, [0, 0.96, 0.36], [0.32, 0, 0]);
    }

    return { root, torso, leftArm, rightArm, leftLeg, rightLeg };
  }

  private buildBattalion(factionMat: THREE.Material, side: -1 | 1): BattleSoldierUnit[] {
    const units: BattleSoldierUnit[] = [];
    const facingYaw = side < 0 ? Math.PI / 2 : -Math.PI / 2;

    // 1. Mounted Warlord Commander (Center Front)
    const cmdHorse = buildArticulatedEquine(
      this.mats,
      this.disposables,
      side < 0 ? this.mats.horseBayCoat : this.mats.horseWhiteCoat,
      { saddled: true, blanketMat: factionMat },
    );
    const cmdRider = this.buildSoldierUnit(factionMat, 'commander');
    cmdRider.root.position.set(0, 0.72, -0.04);
    cmdHorse.root.add(cmdRider.root);
    cmdHorse.root.rotation.y = facingYaw;
    units.push({
      ...cmdRider,
      root: cmdHorse.root,
      horse: cmdHorse,
      baseX: side * 0.25,
      baseZ: -0.45,
      role: 'commander',
      phase: side < 0 ? 0.2 : 1.1,
      flankSign: -1,
    });

    // 2. Flanking Heavy Cavalry Lancer (Wide sweeping flank charge)
    const flankHorse = buildArticulatedEquine(
      this.mats,
      this.disposables,
      side < 0 ? this.mats.horseCoat : this.mats.horseBayCoat,
      { saddled: true, blanketMat: factionMat },
    );
    const flankRider = this.buildSoldierUnit(factionMat, 'cavalry_flank');
    flankRider.root.position.set(0, 0.72, -0.04);
    flankHorse.root.add(flankRider.root);
    flankHorse.root.rotation.y = facingYaw;
    units.push({
      ...flankRider,
      root: flankHorse.root,
      horse: flankHorse,
      baseX: side * 0.6,
      baseZ: side < 0 ? 2.55 : -2.55,
      role: 'cavalry_flank',
      phase: side < 0 ? 0.7 : 1.9,
      flankSign: side < 0 ? 1 : -1,
    });

    // 3. Twin Standard Bearers carrying towering tribal war-banners
    for (const [idx, bz] of [-1.25, 1.35].entries()) {
      const bearer = this.buildSoldierUnit(factionMat, 'banner');
      bearer.root.rotation.y = facingYaw;
      units.push({
        ...bearer,
        baseX: side * 0.95,
        baseZ: bz,
        role: 'banner',
        phase: idx * 1.3 + (side < 0 ? 0.5 : 1.8),
        flankSign: bz < 0 ? -1 : 1,
      });
    }

    // 4. Staggered Double-Rank Shield-Wall Phalanx (6 Heavy Infantrymen)
    const infGrid: [number, number][] = [
      [-0.55, -1.85],
      [-0.55, -0.7],
      [-0.55, 0.7],
      [-0.55, 1.85],
      [0.25, -1.25],
      [0.25, 1.25],
    ];
    infGrid.forEach(([ox, oz], i) => {
      const soldier = this.buildSoldierUnit(factionMat, 'infantry');
      soldier.root.rotation.y = facingYaw;
      units.push({
        ...soldier,
        baseX: side * ox,
        baseZ: oz,
        role: 'infantry',
        phase: i * 0.8 + (side < 0 ? 0 : 1.4),
        flankSign: oz < 0 ? -1 : 1,
      });
    });

    // 5. Rear Longbowmen Archer Line (4 Archers firing dense volleys)
    for (const [idx, oz] of [-2.05, -0.75, 0.75, 2.05].entries()) {
      const archer = this.buildSoldierUnit(factionMat, 'archer');
      archer.root.rotation.y = facingYaw;
      units.push({
        ...archer,
        baseX: side * 1.95,
        baseZ: oz,
        role: 'archer',
        phase: idx * 0.9 + (side < 0 ? 0.3 : 2.0),
        flankSign: oz < 0 ? -1 : 1,
      });
    }

    return units;
  }

  public applySovereignty(): void {
    const pirateRule = this.waterWinner === 'pirates';
    if (pirateRule) {
      this.mats.townBannerPrimary.color.setHex(0x1b191d);
      this.mats.townBannerAccent.color.setHex(0x9e1c24);
      this.mats.navySailAccent.color.setHex(0x9e1c24);
      this.mats.navyHull.color.setHex(0x1b191d);
    } else {
      const spec = TRIBE_INFO[this.landRulerTribe];
      this.mats.townBannerPrimary.color.setHex(spec.primaryNum);
      this.mats.townBannerAccent.color.setHex(spec.accentNum);
      this.mats.navySailAccent.color.setHex(spec.primaryNum);
      this.mats.navyHull.color.setHex(spec.navyHullNum);
    }

    for (const grp of this.pirateTownGroups) {
      grp.visible = pirateRule;
    }
    for (const guard of this.royalGuardObjects) {
      guard.visible = !pirateRule;
    }
  }

  private clearBattleDamageFires() {
    for (const d of this.pirateDamageFires) d.mesh.visible = false;
    for (const d of this.navyDamageFires) d.mesh.visible = false;
  }

  public triggerNavalBattle(forcedWinner?: WaterWinner): boolean {
    if (this.phase !== 'peace') return false;

    this.navalBattleCount += 1;
    this.plannedNavalWinner =
      forcedWinner ??
      (this.navalBattleCount === 1
        ? 'pirates'
        : this.navalBattleCount === 2
          ? 'navy'
          : Math.random() < 0.52
            ? 'pirates'
            : 'navy');

    this.activeBattleKind = 'naval';
    this.phase = 'naval_clash';
    this.phaseTime = 0;
    this.phaseDuration = 19.0;
    this.cannonFireCooldown = 0.65;
    this.explosionAudioCooldown = 0;
    this.damageSmokeCooldown = 0;
    this.clearBattleDamageFires();

    // Commit ALL 3 Royal Navy Warships to fight the 4-ship Pirate Armada
    const { flagship, escort, guard } = this.ports.royalNavyVessels;
    const navyList = [flagship, escort, guard];
    navyList.forEach((v, i) => {
      v.overrideControl = true;
      this.navySavedStartPos[i].copy(v.root.position);
      this.navySavedStartYaw[i] = v.root.rotation.y;
    });

    this.pirateVesselsRoot.visible = true;
    const spawns: [number, number, number][] = [
      [44, 34, -Math.PI * 0.72],
      [45, 23, -Math.PI * 0.62],
      [40, 39, -Math.PI * 0.8],
      [42, 18, -Math.PI * 0.54],
    ];
    this.pirateShips.forEach((s, i) => {
      s.position.set(spawns[i][0], 0.05, spawns[i][1]);
      s.rotation.set(0, spawns[i][2], 0);
    });

    this.announcement = 'Pirate Armada Invasion! Full Royal Navy Fleet Deploying';
    this.announcementTimer = 5.0;
    this.audio.onHorn(true);
    return true;
  }

  public triggerLandBattle(forcedWinner?: TribeId): boolean {
    if (this.phase !== 'peace') return false;

    this.landBattleCount += 1;
    const defender = this.landRulerTribe;
    const challengers = TRIBES.filter((t) => t !== defender);
    const challenger =
      challengers[
        (this.landBattleCount - 1 + Math.floor(Math.random() * challengers.length)) %
          challengers.length
      ];

    this.tribeA = defender;
    this.tribeB = challenger;
    if (forcedWinner && (forcedWinner === this.tribeA || forcedWinner === this.tribeB)) {
      this.plannedLandWinner = forcedWinner;
    } else if (forcedWinner) {
      this.tribeB = forcedWinner;
      this.plannedLandWinner = forcedWinner;
    } else {
      this.plannedLandWinner = Math.random() < 0.72 ? this.tribeB : this.tribeA;
    }

    this.armyAMat.color.setHex(TRIBE_INFO[this.tribeA].primaryNum);
    this.armyBMat.color.setHex(TRIBE_INFO[this.tribeB].primaryNum);

    this.activeBattleKind = 'land';
    this.phase = 'land_clash';
    this.phaseTime = 0;
    this.phaseDuration = 18.0;
    this.arrowVolleyCooldown = 0.85;
    this.clashAudioCooldown = 0;
    this.sparkCooldown = 0;
    for (const c of [...this.armyACatapults, ...this.armyBCatapults]) {
      c.fireCooldown = c.side < 0 ? 0.9 + Math.abs(c.baseZ) * 0.28 : 1.45 + Math.abs(c.baseZ) * 0.28;
      c.recoilPhase = 0;
      c.armPivot.rotation.x = 0.25;
    }

    this.landRoot.visible = true;
    this.landRoot.position.set(LAND_ARENA_CENTER[0], 0, LAND_ARENA_CENTER[1]);
    this.positionLandUnits(0, 0);

    this.announcement = `Grand Battalion War: ${TRIBE_INFO[this.tribeA].name} vs ${TRIBE_INFO[this.tribeB].name}`;
    this.announcementTimer = 5.0;
    this.audio.onHorn(false);
    return true;
  }

  private positionLandUnits(progress: number, elapsed: number) {
    // Act 1 (0..0.28): Shield-Wall March; Act 2 (0.28..0.78): Melee & Cavalry Flank Charge; Act 3 (0.78..1.0): Decisive Push
    const marchFrac = THREE.MathUtils.clamp(progress / 0.28, 0, 1);
    const pushFrac = progress > 0.78 ? (progress - 0.78) / 0.22 : 0;
    const isMelee = progress >= 0.28;
    const aWins = this.plannedLandWinner === this.tribeA;

    const animateArmy = (units: BattleSoldierUnit[], side: -1 | 1, isWinner: boolean) => {
      const winnerPush = isMelee ? (isWinner ? pushFrac * 0.95 : -pushFrac * 0.75) : 0;
      const baseSepX = THREE.MathUtils.lerp(3.9, 1.08, marchFrac) - winnerPush;

      for (const u of units) {
        if (u.role === 'cavalry_flank') {
          // Sweeping flank cavalry charge arcing wide around north/south edges in Act 2
          const flankCharge = THREE.MathUtils.clamp((progress - 0.22) / 0.56, 0, 1);
          const sweepSin = Math.sin(flankCharge * Math.PI);
          const xPos = THREE.MathUtils.lerp(side * 4.2, -side * 1.1, flankCharge) + winnerPush * -side * 0.5;
          const zPos = u.baseZ + u.flankSign * sweepSin * 1.35;
          u.root.position.set(xPos, 0, zPos);
          // Turn inward toward enemy flank at apex of sweep
          const yawTarget =
            (side < 0 ? Math.PI / 2 : -Math.PI / 2) + u.flankSign * sweepSin * (side < 0 ? 0.55 : -0.55);
          u.root.rotation.set(0, yawTarget, 0);

          const gallop = Math.sin(elapsed * 13.5 + u.phase);
          if (u.horse) {
            for (let li = 0; li < u.horse.legs.length; li++) {
              u.horse.legs[li].rotation.x = gallop * (li % 2 === 0 ? 0.62 : -0.62);
            }
            u.horse.neckPivot.rotation.x = 0.14 + Math.sin(elapsed * 8 + u.phase) * 0.14;
            u.torso.rotation.x = 0.26;
            u.rightArm.rotation.x = -1.25 + Math.sin(elapsed * 10 + u.phase) * 0.35;
          }
          continue;
        }

        const thrust = isMelee
          ? Math.sin(elapsed * 9.5 + u.phase) * 0.28 * (isWinner ? 1.15 : 0.75)
          : 0;
        const unitSep =
          u.role === 'archer'
            ? THREE.MathUtils.lerp(3.6, 2.25, marchFrac)
            : u.role === 'banner'
              ? THREE.MathUtils.lerp(3.8, 1.55, marchFrac)
              : baseSepX;

        const xOff = side * unitSep + u.baseX + -side * thrust;
        const zBob = isMelee ? Math.sin(elapsed * 4.2 + u.phase) * 0.14 : 0;
        u.root.position.set(xOff, 0, u.baseZ + zBob);
        u.root.rotation.set(0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0);

        const stride = !isMelee ? Math.sin(elapsed * 9.2 + u.phase) : Math.sin(elapsed * 5.2 + u.phase) * 0.25;
        if (u.horse) {
          for (let li = 0; li < u.horse.legs.length; li++) {
            u.horse.legs[li].rotation.x = stride * (li % 2 === 0 ? 0.5 : -0.5);
          }
          u.horse.neckPivot.rotation.x = isMelee
            ? Math.sin(elapsed * 7 + u.phase) * 0.24
            : Math.sin(elapsed * 4) * 0.08;
          u.torso.rotation.x = isMelee ? 0.24 + Math.sin(elapsed * 9 + u.phase) * 0.14 : 0.06;
          u.rightArm.rotation.x = isMelee ? -1.15 + Math.sin(elapsed * 12 + u.phase) * 0.85 : -0.65;
        } else {
          u.leftLeg.rotation.x = stride * 0.55;
          u.rightLeg.rotation.x = -stride * 0.55;
          if (u.role === 'archer') {
            u.leftArm.rotation.x = -1.32;
            u.rightArm.rotation.x = -1.15 + Math.sin(elapsed * 5.2 + u.phase) * 0.34;
          } else if (u.role === 'banner') {
            u.rightArm.rotation.x = -0.3 + Math.sin(elapsed * 4.4 + u.phase) * 0.16;
            u.torso.rotation.z = Math.sin(elapsed * 3.4 + u.phase) * 0.07;
          } else {
            // Infantry lock shields forward & lunge spears
            u.leftArm.rotation.x = isMelee ? -1.05 : -0.78;
            u.rightArm.rotation.x = isMelee
              ? -0.92 + Math.sin(elapsed * 11.5 + u.phase) * 0.85
              : -0.4 + stride * 0.22;
          }
        }
      }
    };

    animateArmy(this.armyAUnits, -1, aWins);
    animateArmy(this.armyBUnits, 1, !aWins);

    // Animate flickering camp braziers
    for (let i = 0; i < this.campFlames.length; i++) {
      const fl = this.campFlames[i];
      const sc = 0.9 + Math.sin(elapsed * 14 + i * 1.9) * 0.22;
      fl.scale.set(1, sc, 1);
    }
  }

  private triggerFlashLight(x: number, y: number, z: number, colorHex: number, intensity: number) {
    if (this.battleFlashLights.length === 0) return;
    const light = this.battleFlashLights[this.flashLightCursor % this.battleFlashLights.length];
    this.flashLightCursor += 1;
    light.color.setHex(colorHex);
    light.position.set(x, y, z);
    light.intensity = intensity;
  }

  private spawnCannonShot(
    fromPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    playSound: boolean,
    missToSea = false,
  ) {
    const slot = this.projectiles.find((p) => !p.active && p.kind === 'cannonball');
    if (!slot) return;
    slot.active = true;
    slot.isWaterTarget = missToSea;
    slot.startX = fromPos.x + (Math.random() - 0.5) * 0.6;
    slot.startY = 0.88;
    slot.startZ = fromPos.z + (Math.random() - 0.5) * 0.6;
    const spread = missToSea ? 3.2 : 1.2;
    slot.endX = targetPos.x + (Math.random() - 0.5) * spread;
    slot.endY = missToSea ? 0.08 : 0.55;
    slot.endZ = targetPos.z + (Math.random() - 0.5) * spread;
    slot.arcHeight = missToSea ? 2.6 + Math.random() * 1.0 : 1.45 + Math.random() * 0.8;
    slot.progress = 0;
    slot.duration = missToSea ? 0.82 + Math.random() * 0.25 : 0.54 + Math.random() * 0.22;
    slot.mesh.position.set(slot.startX, slot.startY, slot.startZ);
    slot.mesh.visible = true;

    // Bright cannon muzzle blast + flash light
    const mx = fromPos.x + (targetPos.x - fromPos.x) * 0.14;
    const mz = fromPos.z + (targetPos.z - fromPos.z) * 0.14;
    this.spawnSmokePuff(mx, 0.9, mz, 0xffc163, 0.52, 2.0, 0.55);
    this.spawnSmokePuff(mx, 1.0, mz, 0xe8edf2, 0.45, 2.5, 0.95);
    if (playSound) {
      this.triggerFlashLight(mx, 1.5, mz, 0xff9238, 9.5);
      if (this.explosionAudioCooldown <= 0) {
        this.audio.onExplosion();
        this.explosionAudioCooldown = 0.45;
      }
    }
  }

  private spawnSiegeFireball(catapult: SiegeCatapultUnit) {
    const slot = this.projectiles.find((p) => !p.active && p.kind === 'fireball');
    if (!slot) return;
    const cx = LAND_ARENA_CENTER[0];
    const cz = LAND_ARENA_CENTER[1];
    slot.active = true;
    slot.isWaterTarget = false;
    slot.startX = cx + catapult.baseX;
    slot.startY = 1.25;
    slot.startZ = cz + catapult.baseZ;
    slot.endX = cx + -catapult.side * (0.6 + Math.random() * 2.2);
    slot.endY = 0.2;
    slot.endZ = cz + (Math.random() - 0.5) * 4.2;
    slot.arcHeight = 3.6 + Math.random() * 0.8;
    slot.progress = 0;
    slot.duration = 0.98 + Math.random() * 0.2;
    slot.mesh.position.set(slot.startX, slot.startY, slot.startZ);
    slot.mesh.visible = true;

    this.spawnSmokePuff(slot.startX, 1.35, slot.startZ, 0xffa642, 0.35, 1.3, 0.5);
  }

  private spawnArrowVolley(fromSide: -1 | 1) {
    const cx = LAND_ARENA_CENTER[0];
    const cz = LAND_ARENA_CENTER[1];
    for (let k = 0; k < 4; k++) {
      const slot = this.projectiles.find((p) => !p.active && p.kind === 'arrow');
      if (!slot) continue;
      slot.active = true;
      slot.isWaterTarget = false;
      slot.startX = cx + fromSide * 3.1;
      slot.startY = 1.1;
      slot.startZ = cz + -2.0 + k * 1.32;
      slot.endX = cx - fromSide * (0.6 + Math.random() * 2.2);
      slot.endY = 0.3;
      slot.endZ = cz + (Math.random() - 0.5) * 4.4;
      slot.arcHeight = 2.0 + Math.random() * 0.75;
      slot.progress = 0;
      slot.duration = 0.55 + Math.random() * 0.18;
      slot.mesh.position.set(slot.startX, slot.startY, slot.startZ);
      slot.mesh.visible = true;
    }
  }

  private spawnWaterSplash(x: number, z: number) {
    const slot = this.waterSplashes.find((w) => !w.active);
    if (!slot) return;
    slot.active = true;
    slot.age = 0;
    slot.life = 0.95;
    slot.ring.position.set(x, 0.08, z);
    slot.ring.scale.setScalar(0.5);
    slot.ringMat.opacity = 0.85;
    slot.ring.visible = true;

    slot.plume.position.set(x, 0.06, z);
    slot.plume.scale.set(0.6, 0.25, 0.6);
    slot.plumeMat.opacity = 0.82;
    slot.plume.visible = true;
  }

  private spawnSmokePuff(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    startScale: number,
    endScale: number,
    life: number,
  ) {
    const slot = this.smokePuffs.find((s) => !s.active);
    if (!slot) return;
    slot.active = true;
    slot.age = 0;
    slot.life = life;
    slot.vx = (Math.random() - 0.5) * 0.55;
    slot.vy = 1.05 + Math.random() * 0.85;
    slot.vz = (Math.random() - 0.5) * 0.55;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.88;
    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
  }

  private updateProjectilesAndFx(dt: number) {
    for (const light of this.battleFlashLights) {
      if (light.intensity > 0.05) {
        light.intensity = THREE.MathUtils.damp(light.intensity, 0, 12, dt);
      } else {
        light.intensity = 0;
      }
    }

    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.progress += dt / p.duration;
      if (p.progress >= 1) {
        p.active = false;
        p.mesh.visible = false;
        if (p.kind === 'cannonball') {
          if (p.isWaterTarget) {
            this.spawnWaterSplash(p.endX, p.endZ);
            this.spawnSmokePuff(p.endX, 0.4, p.endZ, 0xe6f5ff, 0.5, 2.0, 0.85);
          } else {
            this.spawnSmokePuff(p.endX, 0.5, p.endZ, 0xff7022, 0.65, 2.6, 0.72);
            this.spawnSmokePuff(p.endX + 0.3, 0.65, p.endZ - 0.2, 0xcbd2da, 0.55, 2.9, 1.15);
            // Wood splinters burst
            this.spawnSmokePuff(p.endX - 0.25, 0.65, p.endZ + 0.25, 0x8f5b2c, 0.25, 0.95, 0.55);
            this.triggerFlashLight(p.endX, 1.3, p.endZ, 0xff6e24, 8.5);
          }
        } else if (p.kind === 'fireball') {
          this.spawnSmokePuff(p.endX, 0.45, p.endZ, 0xff5a1a, 0.7, 2.7, 0.85);
          this.spawnSmokePuff(p.endX + 0.2, 0.55, p.endZ, 0x423834, 0.5, 2.5, 1.25);
          this.triggerFlashLight(p.endX, 1.4, p.endZ, 0xff6b22, 10.0);
          if (this.explosionAudioCooldown <= 0) {
            this.audio.onExplosion();
            this.explosionAudioCooldown = 0.5;
          }
        } else {
          this.spawnSmokePuff(p.endX, 0.22, p.endZ, 0xd8ccb4, 0.16, 0.52, 0.38);
        }
        continue;
      }
      const u = p.progress;
      const x = THREE.MathUtils.lerp(p.startX, p.endX, u);
      const z = THREE.MathUtils.lerp(p.startZ, p.endZ, u);
      const y = THREE.MathUtils.lerp(p.startY, p.endY, u) + Math.sin(u * Math.PI) * p.arcHeight;
      p.mesh.position.set(x, y, z);
      if (p.kind === 'arrow') {
        const du = 0.02;
        const uNext = Math.min(1, u + du);
        const ny =
          THREE.MathUtils.lerp(p.startY, p.endY, uNext) + Math.sin(uNext * Math.PI) * p.arcHeight;
        const nx = THREE.MathUtils.lerp(p.startX, p.endX, uNext);
        const nz = THREE.MathUtils.lerp(p.startZ, p.endZ, uNext);
        p.mesh.lookAt(nx, ny, nz);
      } else if (p.kind === 'fireball') {
        p.mesh.rotation.x += dt * 7;
        p.mesh.rotation.y += dt * 5;
      }
    }

    for (const s of this.smokePuffs) {
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const k = s.age / s.life;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.scale.setScalar(THREE.MathUtils.lerp(s.startScale, s.endScale, k));
      s.mat.opacity = 0.88 * (1 - k);
    }

    for (const w of this.waterSplashes) {
      if (!w.active) continue;
      w.age += dt;
      if (w.age >= w.life) {
        w.active = false;
        w.ring.visible = false;
        w.plume.visible = false;
        continue;
      }
      const k = w.age / w.life;
      const ringScale = 0.6 + k * 3.4;
      w.ring.scale.setScalar(ringScale);
      w.ringMat.opacity = 0.85 * (1 - k);

      const plumeH = Math.sin(k * Math.PI) * 1.45;
      w.plume.scale.set(0.65 + k * 0.7, Math.max(0.05, plumeH), 0.65 + k * 0.7);
      w.plumeMat.opacity = 0.8 * (1 - k * k);
    }
  }

  public tick(dt: number, elapsed: number): void {
    const safeDt = Math.min(dt, 0.08);
    if (this.explosionAudioCooldown > 0) this.explosionAudioCooldown -= safeDt;
    if (this.clashAudioCooldown > 0) this.clashAudioCooldown -= safeDt;
    if (this.announcementTimer > 0) {
      this.announcementTimer -= safeDt;
      if (this.announcementTimer <= 0) {
        this.announcement = null;
      }
    }

    this.updateProjectilesAndFx(safeDt);

    if (this.phase === 'peace') {
      this.nextBattleCooldown -= safeDt;
      if (this.nextBattleCooldown <= 0) {
        if (this.nextScheduledKind === 'naval') {
          this.triggerNavalBattle();
          this.nextScheduledKind = 'land';
        } else {
          this.triggerLandBattle();
          this.nextScheduledKind = 'naval';
        }
        this.nextBattleCooldown = 22;
      }
      return;
    }

    this.phaseTime += safeDt;

    if (this.phase === 'naval_clash') {
      const progress = Math.min(1, this.phaseTime / this.phaseDuration);
      const angleBase = elapsed * 0.22;
      const cx = SEA_ARENA_CENTER[0];
      const cz = SEA_ARENA_CENTER[1];
      const { flagship, escort, guard } = this.ports.royalNavyVessels;
      const navyShips = [flagship.root, escort.root, guard.root];

      const setShipManeuver = (
        ship: THREE.Object3D,
        ang: number,
        radiusX: number,
        radiusZ: number,
        sinkAmount = 0,
      ) => {
        const tx = cx + Math.cos(ang) * radiusX;
        const tz = cz + Math.sin(ang) * radiusZ;
        const approachAlpha = THREE.MathUtils.clamp(this.phaseTime * 0.65, 0.02, 0.13);
        ship.position.x = THREE.MathUtils.lerp(ship.position.x, tx, approachAlpha);
        ship.position.z = THREE.MathUtils.lerp(ship.position.z, tz, approachAlpha);
        ship.position.y = 0.055 + Math.sin(elapsed * 2.0 + radiusX) * 0.065 - sinkAmount;
        const tangentYaw = Math.atan2(-Math.sin(ang) * radiusX, Math.cos(ang) * radiusZ);
        ship.rotation.y = lerpAngle(ship.rotation.y, tangentYaw, 0.08);
        ship.rotation.z = Math.sin(elapsed * 1.85 + radiusZ) * 0.06 + sinkAmount * 0.42;
      };

      // Act 3 critical damage & fire plumes on losing fleet
      const loserDmg = progress > 0.62 ? (progress - 0.62) / 0.38 : 0;
      const navySink = this.plannedNavalWinner === 'pirates' ? loserDmg * 0.34 : 0;
      const pirateSink = this.plannedNavalWinner === 'navy' ? loserDmg * 0.38 : 0;

      // 3 Navy ships weave counter-clockwise along West/Center bay arc
      setShipManeuver(flagship.root, Math.PI + angleBase, 4.4, 3.8, navySink);
      setShipManeuver(escort.root, Math.PI * 0.78 + angleBase, 6.2, 5.4, navySink * 0.65);
      setShipManeuver(guard.root, Math.PI * 1.22 + angleBase, 6.6, 5.6, navySink * 0.45);

      // 4 Pirate ships sweep along East/Outer bay arc
      setShipManeuver(this.pirateShips[0], angleBase, 4.5, 3.9, pirateSink);
      setShipManeuver(this.pirateShips[1], angleBase - 0.55, 6.4, 5.4, pirateSink * 0.7);
      setShipManeuver(this.pirateShips[2], angleBase + 0.58, 6.8, 5.8, pirateSink * 0.55);
      setShipManeuver(this.pirateShips[3], -angleBase * 1.2 + 0.8, 8.0, 6.5, pirateSink * 0.4);

      // Activate deck flames & dark rising smoke on battered warships in Act 3
      if (progress > 0.58) {
        const losingFires = this.plannedNavalWinner === 'pirates' ? this.navyDamageFires : this.pirateDamageFires;
        const losingShips = this.plannedNavalWinner === 'pirates' ? navyShips : this.pirateShips;
        losingFires.forEach((f, idx) => {
          f.mesh.visible = idx < 2 || progress > 0.76;
          f.mesh.scale.set(1, 0.8 + Math.sin(elapsed * 16 + idx) * 0.3, 1);
        });
        this.damageSmokeCooldown -= safeDt;
        if (this.damageSmokeCooldown <= 0) {
          this.damageSmokeCooldown = 0.28;
          const targetShip = losingShips[Math.floor(Math.random() * Math.min(2, losingShips.length))];
          this.spawnSmokePuff(targetShip.position.x, 1.4, targetShip.position.z, 0x26282e, 0.5, 2.7, 1.35);
        }
      }

      // Coordinated Multi-Gun Broadside Salvos + Geyser Water Splashes
      this.cannonFireCooldown -= safeDt;
      if (this.cannonFireCooldown <= 0 && progress > 0.1 && progress < 0.94) {
        this.cannonFireCooldown = progress < 0.26 ? 0.85 : 0.44 + Math.random() * 0.3;
        const fromNavy = Math.random() < 0.5;
        const attackers = fromNavy ? navyShips : this.pirateShips;
        const defenders = fromNavy ? this.pirateShips : navyShips;
        const salvoSize = progress < 0.26 ? 2 : 3;
        for (let s = 0; s < salvoSize; s++) {
          const atk = attackers[(s + Math.floor(Math.random() * attackers.length)) % attackers.length];
          const def = defenders[(s + Math.floor(Math.random() * defenders.length)) % defenders.length];
          const isMissSplash = Math.random() < 0.42;
          this.spawnCannonShot(atk.position, def.position, s === 0, isMissSplash);
        }
      }

      if (progress >= 1) {
        this.waterWinner = this.plannedNavalWinner;
        this.applySovereignty();
        if (this.waterWinner === 'pirates') {
          this.announcement = 'Pirate Armada Triumphant! Town & Harbor Converted to Pirate Town!';
          this.audio.onHorn(true);
        } else {
          this.announcement = `Royal Navy Victory! ${TRIBE_INFO[this.landRulerTribe].name} Rule Secured`;
          this.audio.onHorn(false);
        }
        this.announcementTimer = 6.2;
        this.pirateShips.forEach((s, i) => this.pirateSavedPos[i].copy(s.position));
        this.phase = 'naval_retreat';
        this.phaseTime = 0;
        this.phaseDuration = 4.6;
      }
      return;
    }

    if (this.phase === 'naval_retreat') {
      const k = Math.min(1, this.phaseTime / this.phaseDuration);
      const { flagship, escort, guard } = this.ports.royalNavyVessels;

      const returnVessel = (v: RiverVesselAnim, fallbackPos: THREE.Vector3, targetYaw: number) => {
        const dest = v.customCurve ? v.customCurve.getPointAt(v.t) : fallbackPos;
        v.root.position.x = THREE.MathUtils.lerp(v.root.position.x, dest.x, 0.055);
        v.root.position.z = THREE.MathUtils.lerp(v.root.position.z, dest.z, 0.055);
        v.root.position.y = THREE.MathUtils.lerp(v.root.position.y, 0.055, 0.08);
        v.root.rotation.z = THREE.MathUtils.lerp(v.root.rotation.z, 0, 0.08);
        v.root.rotation.y = lerpAngle(v.root.rotation.y, targetYaw, 0.06);
      };
      returnVessel(flagship, this.navySavedStartPos[0], this.navySavedStartYaw[0]);
      returnVessel(escort, this.navySavedStartPos[1], this.navySavedStartYaw[1]);
      returnVessel(guard, this.navySavedStartPos[2], this.navySavedStartYaw[2]);

      const exits: [number, number][] = [
        [54, 34],
        [52, 23],
        [49, 40],
        [50, 17],
      ];
      this.pirateShips.forEach((s, i) => {
        s.position.x = THREE.MathUtils.lerp(this.pirateSavedPos[i].x, exits[i][0], k);
        s.position.z = THREE.MathUtils.lerp(this.pirateSavedPos[i].z, exits[i][1], k);
        if (this.plannedNavalWinner === 'navy' && i < 2) {
          s.position.y = 0.05 - k * (i === 0 ? 0.65 : 0.4);
          s.rotation.z = k * 0.45;
        }
      });

      if (k >= 1) {
        flagship.overrideControl = false;
        escort.overrideControl = false;
        guard.overrideControl = false;
        this.pirateVesselsRoot.visible = false;
        this.clearBattleDamageFires();
        this.phase = 'peace';
        this.activeBattleKind = null;
        this.phaseTime = 0;
        this.nextBattleCooldown = 22;
      }
      return;
    }

    if (this.phase === 'land_clash') {
      const progress = Math.min(1, this.phaseTime / this.phaseDuration);
      this.positionLandUnits(progress, elapsed);

      // Rolling Siege Catapult Bombardment
      for (const cat of [...this.armyACatapults, ...this.armyBCatapults]) {
        cat.fireCooldown -= safeDt;
        if (cat.recoilPhase > 0) {
          cat.recoilPhase = Math.max(0, cat.recoilPhase - safeDt * 2.4);
          cat.armPivot.rotation.x = 0.25 - Math.sin(cat.recoilPhase * Math.PI) * 1.15;
        }
        if (cat.fireCooldown <= 0 && progress > 0.06 && progress < 0.88) {
          cat.fireCooldown = 2.6 + Math.random() * 1.1;
          cat.recoilPhase = 1;
          this.spawnSiegeFireball(cat);
        }
      }

      // Sky-darkening 8-arrow volleys & steel clash sparks
      this.arrowVolleyCooldown -= safeDt;
      if (this.arrowVolleyCooldown <= 0 && progress > 0.08 && progress < 0.88) {
        this.arrowVolleyCooldown = 0.92 + Math.random() * 0.35;
        this.spawnArrowVolley(-1);
        this.spawnArrowVolley(1);
      }

      if (progress > 0.28) {
        this.sparkCooldown -= safeDt;
        if (this.sparkCooldown <= 0) {
          this.sparkCooldown = 0.24 + Math.random() * 0.18;
          const sx = LAND_ARENA_CENTER[0] + (Math.random() - 0.5) * 2.0;
          const sz = LAND_ARENA_CENTER[1] + (Math.random() - 0.5) * 4.4;
          // Rising battlefield dust & weapon clash sparks
          this.spawnSmokePuff(sx, 0.35, sz, 0xc7ba9e, 0.32, 1.55, 0.72);
          if (Math.random() < 0.55) {
            this.spawnSmokePuff(sx, 0.75, sz, 0xffe296, 0.14, 0.48, 0.3);
          }
          if (this.clashAudioCooldown <= 0) {
            this.audio.onClash?.();
            this.clashAudioCooldown = 0.42;
          }
        }
      }

      if (progress >= 1) {
        this.landRulerTribe = this.plannedLandWinner;
        this.applySovereignty();
        const winName = TRIBE_INFO[this.landRulerTribe].name;
        if (this.waterWinner === 'pirates') {
          this.announcement = `${winName} Won the Land War! Pirates Still Hold Town & Sea`;
        } else {
          this.announcement = `${winName} Triumphs — Now Rules Town & Royal Navy!`;
        }
        this.announcementTimer = 6.2;
        this.audio.onHorn(false);
        this.phase = 'land_retreat';
        this.phaseTime = 0;
        this.phaseDuration = 3.8;
      }
      return;
    }

    if (this.phase === 'land_retreat') {
      const k = Math.min(1, this.phaseTime / this.phaseDuration);
      const aWins = this.plannedLandWinner === this.tribeA;
      const moveRetreat = (units: BattleSoldierUnit[], side: -1 | 1, won: boolean) => {
        for (const u of units) {
          if (won) {
            u.rightArm.rotation.x = -2.25 + Math.sin(elapsed * 8.5 + u.phase) * 0.35;
            u.torso.position.y =
              (u.horse ? 0.22 : 0.36) + Math.abs(Math.sin(elapsed * 6 + u.phase)) * 0.09;
          } else {
            u.root.position.x = side * (1.2 + k * 4.8) + u.baseX;
            u.root.rotation.y = side < 0 ? -Math.PI / 2 : Math.PI / 2;
            const stride = Math.sin(elapsed * 10 + u.phase);
            if (!u.horse) {
              u.leftLeg.rotation.x = stride * 0.55;
              u.rightLeg.rotation.x = -stride * 0.55;
            }
          }
        }
      };
      moveRetreat(this.armyAUnits, -1, aWins);
      moveRetreat(this.armyBUnits, 1, !aWins);

      if (k >= 1) {
        this.landRoot.visible = false;
        this.phase = 'peace';
        this.activeBattleKind = null;
        this.phaseTime = 0;
        this.nextBattleCooldown = 22;
      }
    }
  }

  public getActiveArenaCenter(): [number, number] | null {
    if (this.activeBattleKind === 'naval') return SEA_ARENA_CENTER;
    if (this.activeBattleKind === 'land') return LAND_ARENA_CENTER;
    return null;
  }

  public getHudState(): BattleHudState {
    let battleTitle: string | null = null;
    let battleStage: string | null = null;
    let progressPct = 0;

    if (this.activeBattleKind === 'naval') {
      battleTitle = 'Armada Sea Battle (7 Ships)';
      const ratio = this.phase === 'naval_retreat' ? 1 : Math.min(1, this.phaseTime / Math.max(0.1, this.phaseDuration));
      progressPct = Math.round(ratio * 100);
      battleStage =
        this.phase === 'naval_retreat'
          ? 'Armada Capitulation'
          : ratio < 0.26
            ? 'Act I · Line Approach'
            : ratio < 0.76
              ? 'Act II · Broadside Maelstrom'
              : 'Act III · Flagship Duel';
    } else if (this.activeBattleKind === 'land') {
      battleTitle = `${TRIBE_INFO[this.tribeA].shortName} vs ${TRIBE_INFO[this.tribeB].shortName} (32+ Siege)`;
      const ratio = this.phase === 'land_retreat' ? 1 : Math.min(1, this.phaseTime / Math.max(0.1, this.phaseDuration));
      progressPct = Math.round(ratio * 100);
      battleStage =
        this.phase === 'land_retreat'
          ? 'Victory Rally'
          : ratio < 0.28
            ? 'Act I · Shield-Wall & Catapults'
            : ratio < 0.78
              ? 'Act II · Phalanx & Cavalry Flank'
              : 'Act III · Final Breakthrough';
    }

    return {
      activeBattle: this.activeBattleKind,
      battleTitle,
      battleStage,
      progressPct,
      waterWinner: this.waterWinner,
      landRulerTribe: this.landRulerTribe,
      isPirateTown: this.waterWinner === 'pirates',
      announcement: this.announcement,
    };
  }

  public dispose(): void {
    for (const g of this.disposables) {
      g.dispose();
    }
    for (const m of this.localMaterials) {
      m.dispose();
    }
    this.scene.remove(this.pirateVesselsRoot);
    this.scene.remove(this.landRoot);
    this.scene.remove(this.fxRoot);
  }
}
