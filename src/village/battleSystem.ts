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
import { getIslandDist, getStreamZ } from './builders';
import { buildArticulatedEquine, ArticulatedHorseRig } from './townDistricts';
import { mergeStaticGroupByMaterial } from './meshBatching';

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
  trailMesh?: THREE.Mesh;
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
  sourceFaction?: 'navy' | 'pirates';
  damage?: number;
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

interface SeaIsletObstacle {
  x: number;
  z: number;
  radius: number;
  summitY: number;
}

interface FloatingDebris {
  root: THREE.Group;
  active: boolean;
  age: number;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  phase: number;
}

interface PendingCannonShot {
  delay: number;
  actorIdx: number;
  zOff: number;
  fireSide: -1 | 1;
  isFirstGun: boolean;
}

interface NavalShipActor {
  faction: 'navy' | 'pirates';
  isFlagship: boolean;
  root: THREE.Group;
  vesselRef?: RiverVesselAnim;
  damageFire: ShipDamagePlume;
  secondaryFire: ShipDamagePlume;
  wakeGroup: THREE.Group;
  wakeMat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  baseSpeed: number;
  orbitSign: 1 | -1;
  orbitPhase: number;
  hp: number;
  maxHp: number;
  state: 'alive' | 'sinking' | 'sunk';
  sinkTime: number;
  sinkRollDir: -1 | 1;
  sinkPitchDir: -1 | 1;
  reloadTimer: number;
  fireSide: -1 | 1;
  targetIdx: number;
  hitJolt: number;
  recoilRoll: number;
  smokeCooldown: number;
  debrisSpawned: boolean;
}

const TRIBES: TribeId[] = ['vanguard', 'verdant', 'cobalt'];
const SEA_ARENA_CENTER: [number, number] = [38.0, 32.5];
const LAND_ARENA_CENTER: [number, number] = [17.2, -8.8];
const SEA_ISLETS: SeaIsletObstacle[] = [
  { x: 28.5, z: 22.0, radius: 1.55, summitY: 2.35 },
  { x: 47.0, z: 36.5, radius: 1.8, summitY: 2.15 },
];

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
  private seaIsletsGroup: THREE.Group;
  private navalFxRoot: THREE.Group;
  private pirateVesselsRoot: THREE.Group;
  private pirateShips: THREE.Group[] = [];
  private pirateDamageFires: ShipDamagePlume[] = [];
  private pirateSecondaryFires: ShipDamagePlume[] = [];
  private navyDamageFires: ShipDamagePlume[] = [];
  private navySecondaryFires: ShipDamagePlume[] = [];
  private navalActors: NavalShipActor[] = [];
  private debrisPieces: FloatingDebris[] = [];
  private pendingShots: PendingCannonShot[] = [];
  private plannedNavalWinner: WaterWinner = 'pirates';
  private pirateSavedPos: THREE.Vector3[] = [];
  private navySavedStartPos: THREE.Vector3[] = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  private navySavedStartYaw: number[] = [0, 0, 0];
  private explosionAudioCooldown = 0;
  private volcanoAshCooldown = 0;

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

    // Attach toggleable deck & rigging fire plumes onto Pirate & Navy vessels for critical damage states
    const fireConeGeo = this.trackGeo(new THREE.ConeGeometry(0.42, 1.32, 7));
    const attachDamageFires = (
      ship: THREE.Object3D,
      primaryList: ShipDamagePlume[],
      secondaryList: ShipDamagePlume[],
    ) => {
      const fMat1 = new THREE.MeshBasicMaterial({
        color: 0xff6218,
        transparent: true,
        opacity: 0.88,
      });
      const fMat2 = new THREE.MeshBasicMaterial({
        color: 0xff8b24,
        transparent: true,
        opacity: 0.82,
      });
      this.localMaterials.push(fMat1, fMat2);
      const fireA = new THREE.Mesh(fireConeGeo, fMat1);
      fireA.position.set(0.18, 1.15, 0.25);
      fireA.visible = false;
      const fireB = new THREE.Mesh(fireConeGeo, fMat2);
      fireB.position.set(-0.2, 1.48, -0.65);
      fireB.scale.setScalar(0.78);
      fireB.visible = false;
      ship.add(fireA, fireB);
      primaryList.push({ mesh: fireA, mat: fMat1 });
      secondaryList.push({ mesh: fireB, mat: fMat2 });
    };
    this.pirateShips.forEach((s) => {
      attachDamageFires(s, this.pirateDamageFires, this.pirateSecondaryFires);
      this.pirateVesselsRoot.add(s);
    });
    attachDamageFires(this.ports.royalNavyVessels.flagship.root, this.navyDamageFires, this.navySecondaryFires);
    attachDamageFires(this.ports.royalNavyVessels.escort.root, this.navyDamageFires, this.navySecondaryFires);
    attachDamageFires(this.ports.royalNavyVessels.guard.root, this.navyDamageFires, this.navySecondaryFires);

    this.applyShadowFlags(this.pirateVesselsRoot);
    this.scene.add(this.pirateVesselsRoot);

    // Distant Volcanic Sea Stacks in Outer Open Sea (ample maneuvering channels between formations)
    this.seaIsletsGroup = new THREE.Group();
    this.buildVolcanicSeaIslets();
    this.scene.add(this.seaIsletsGroup);

    // Realistic Naval Combat FX Root (Wakes & Timber Wreckage Debris)
    this.navalFxRoot = new THREE.Group();
    this.navalFxRoot.visible = false;
    this.scene.add(this.navalFxRoot);
    this.initNavalCombatActors();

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
    // Shadows stay enabled on huge ships; tiny land units skip shadow pass for crisp 60fps battles
    this.landRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
    this.scene.add(this.landRoot);

    // FX root (cannonballs, arrows, siege fireballs, smoke, water splashes & battle flash lights)
    this.fxRoot = new THREE.Group();
    this.scene.add(this.fxRoot);
    this.initPools();

    this.applySovereignty();
  }

  private buildVolcanicSeaIslets() {
    const sandMat = new THREE.MeshStandardMaterial({
      color: 0xe6c884,
      roughness: 0.92,
      metalness: 0.02,
    });
    const basaltMat = new THREE.MeshStandardMaterial({
      color: 0x383635,
      roughness: 0.88,
      metalness: 0.08,
    });
    const lavaMat = new THREE.MeshBasicMaterial({
      color: 0xff7718,
    });
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xe9f8ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.localMaterials.push(sandMat, basaltMat, lavaMat, foamMat);

    SEA_ISLETS.forEach((isl, idx) => {
      const g = new THREE.Group();
      g.position.set(isl.x, 0, isl.z);

      // Soft sandy coastal reef ring around the craggy sea rocks
      addMeshPart(
        g,
        this.trackGeo(new THREE.CylinderGeometry(isl.radius * 1.15, isl.radius * 1.48, 0.14, 14)),
        sandMat,
        [0, 0.05, 0],
      );
      addMeshPart(
        g,
        this.trackGeo(new THREE.RingGeometry(isl.radius * 1.38, isl.radius * 1.58, 18)),
        foamMat,
        [0, 0.065, 0],
        [-Math.PI / 2, 0, 0],
      );

      // Central volcanic basalt spire & jagged surrounding rock blocks
      addMeshPart(
        g,
        this.trackGeo(new THREE.ConeGeometry(isl.radius * 0.72, isl.summitY, 7)),
        basaltMat,
        [0, isl.summitY * 0.45, 0],
        [0, idx * 0.7, 0],
      );
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2 + idx * 0.8;
        const rOff = isl.radius * (0.48 + (k % 2) * 0.24);
        const h = isl.radius * (0.42 + (k % 3) * 0.18);
        addMeshPart(
          g,
          this.trackGeo(new THREE.DodecahedronGeometry(h, 0)),
          basaltMat,
          [Math.cos(ang) * rOff, h * 0.45, Math.sin(ang) * rOff],
          [k * 0.4, ang, k * 0.25],
          [1.2, 0.82, 0.95],
        );
      }

      // Glowing magma caldera crown & glowing volcanic fissure cracks
      addMeshPart(
        g,
        this.trackGeo(new THREE.CylinderGeometry(isl.radius * 0.2, isl.radius * 0.28, 0.26, 7)),
        lavaMat,
        [0, isl.summitY * 0.88, 0],
      );
      for (let v = 0; v < 3; v++) {
        const vang = (v / 3) * Math.PI * 2 + idx * 1.1;
        addMeshPart(
          g,
          this.trackGeo(new THREE.BoxGeometry(0.11, isl.summitY * 0.64, 0.16)),
          lavaMat,
          [Math.cos(vang) * isl.radius * 0.28, isl.summitY * 0.52, Math.sin(vang) * isl.radius * 0.28],
          [0, -vang, 0.34],
        );
      }

      mergeStaticGroupByMaterial(g, this.disposables);
      this.seaIsletsGroup.add(g);
    });

    this.applyShadowFlags(this.seaIsletsGroup);
  }

  private initNavalCombatActors() {
    const { flagship, escort, guard } = this.ports.royalNavyVessels;
    const navyList: Array<{
      vessel: RiverVesselAnim;
      damageFire: ShipDamagePlume;
      secondaryFire: ShipDamagePlume;
      isFlagship: boolean;
    }> = [
      { vessel: flagship, damageFire: this.navyDamageFires[0], secondaryFire: this.navySecondaryFires[0], isFlagship: true },
      { vessel: escort, damageFire: this.navyDamageFires[1], secondaryFire: this.navySecondaryFires[1], isFlagship: false },
      { vessel: guard, damageFire: this.navyDamageFires[2], secondaryFire: this.navySecondaryFires[2], isFlagship: false },
    ];

    const wakeWingGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.02, 3.6));

    const createActor = (
      faction: 'navy' | 'pirates',
      isFlagship: boolean,
      root: THREE.Group,
      damageFire: ShipDamagePlume,
      secondaryFire: ShipDamagePlume,
      vesselRef?: RiverVesselAnim,
    ): NavalShipActor => {
      // Realistic Ocean V-Wake & Stern Wash
      const wakeGroup = new THREE.Group();
      const wakeMat = new THREE.MeshBasicMaterial({
        color: 0xe2f4fc,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      this.localMaterials.push(wakeMat);
      const leftWake = new THREE.Mesh(wakeWingGeo, wakeMat);
      leftWake.position.set(-0.68, 0, -3.55);
      leftWake.rotation.y = 0.28;
      const rightWake = new THREE.Mesh(wakeWingGeo, wakeMat);
      rightWake.position.set(0.68, 0, -3.55);
      rightWake.rotation.y = -0.28;
      const centerWake = new THREE.Mesh(wakeWingGeo, wakeMat);
      centerWake.position.set(0, 0, -3.35);
      centerWake.scale.set(1.4, 1, 0.95);
      wakeGroup.add(leftWake, rightWake, centerWake);
      this.navalFxRoot.add(wakeGroup);

      const maxHp = faction === 'navy' ? (isFlagship ? 175 : 108) : isFlagship ? 182 : 104;
      return {
        faction,
        isFlagship,
        root,
        vesselRef,
        damageFire,
        secondaryFire,
        wakeGroup,
        wakeMat,
        x: 0,
        z: 0,
        yaw: 0,
        speed: isFlagship ? 2.65 : 3.25,
        baseSpeed: isFlagship ? 2.65 : 3.25,
        orbitSign: 1,
        orbitPhase: 0,
        hp: maxHp,
        maxHp,
        state: 'alive',
        sinkTime: 0,
        sinkRollDir: 1,
        sinkPitchDir: 1,
        reloadTimer: 1.6,
        fireSide: 1,
        targetIdx: 0,
        hitJolt: 0,
        recoilRoll: 0,
        smokeCooldown: 0,
        debrisSpawned: false,
      };
    };

    this.navalActors = [
      ...navyList.map((n) => createActor('navy', n.isFlagship, n.vessel.root, n.damageFire, n.secondaryFire, n.vessel)),
      ...this.pirateShips.map((ps, i) =>
        createActor('pirates', i === 0, ps, this.pirateDamageFires[i], this.pirateSecondaryFires[i]),
      ),
    ];

    // Pooled Realistic Floating Timber Flotsam (charred hull planks, broken spars & waterlogged casks)
    const plankGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.08, 1.35));
    const barrelGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 7));
    for (let i = 0; i < 24; i++) {
      const root = new THREE.Group();
      addMeshPart(root, plankGeo, i % 2 === 0 ? this.mats.timberDark : this.mats.pirateHull, [0, 0, 0], [0, 0.2, 0]);
      if (i % 3 === 0) {
        addMeshPart(root, barrelGeo, this.mats.timberWarm, [0.22, 0.04, 0.18], [1.2, 0.4, 0.2]);
      }
      root.visible = false;
      this.navalFxRoot.add(root);
      this.debrisPieces.push({
        root,
        active: false,
        age: 0,
        startX: 0,
        startZ: 0,
        targetX: 0,
        targetZ: 0,
        phase: i * 1.17,
      });
    }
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

    mergeStaticGroupByMaterial(this.landRoot, this.disposables, {
      skipObjects: new Set(this.campFlames),
    });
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

    mergeStaticGroupByMaterial(root, d, {
      skipObjects: new Set<THREE.Object3D>([armPivot, ...wheels]),
    });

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
    const trailGeo = this.trackGeo(new THREE.ConeGeometry(0.085, 1.35, 5));
    trailGeo.rotateX(-Math.PI / 2);
    trailGeo.translate(0, 0, -0.72);
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xe6eaed,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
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
    this.localMaterials.push(cannonMat, trailMat, arrowMat, fireballMat);

    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(cannonGeo, cannonMat);
      m.visible = false;
      const trail = new THREE.Mesh(trailGeo, trailMat);
      trail.visible = false;
      this.fxRoot.add(m, trail);
      this.projectiles.push({
        mesh: m,
        trailMesh: trail,
        active: false,
        startX: 0,
        startY: 0,
        startZ: 0,
        endX: 0,
        endY: 0,
        endZ: 0,
        arcHeight: 0.5,
        progress: 0,
        duration: 0.45,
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

    // Single shared always-visible flash PointLight (intensity decays to 0 so shaders never recompile)
    const light = new THREE.PointLight(0xff8e36, 0, 22, 1.5);
    light.position.set(0, -10, 0);
    light.visible = true;
    this.fxRoot.add(light);
    this.battleFlashLights.push(light);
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

    mergeStaticGroupByMaterial(torso, this.disposables);
    mergeStaticGroupByMaterial(leftArm, this.disposables);
    mergeStaticGroupByMaterial(rightArm, this.disposables);
    mergeStaticGroupByMaterial(leftLeg, this.disposables);
    mergeStaticGroupByMaterial(rightLeg, this.disposables);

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
    for (const d of this.pirateSecondaryFires) d.mesh.visible = false;
    for (const d of this.navyDamageFires) d.mesh.visible = false;
    for (const d of this.navySecondaryFires) d.mesh.visible = false;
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
    this.phaseDuration = 42.0; // Upper cap; concludes naturally once opposing armada sinks
    this.explosionAudioCooldown = 0;
    this.volcanoAshCooldown = 0;
    this.pendingShots.length = 0;
    this.clearBattleDamageFires();
    for (const c of this.debrisPieces) {
      c.active = false;
      c.root.visible = false;
    }

    // Commit ALL 3 Royal Navy Warships to engage the 4-ship Pirate Armada in open sea
    const { flagship, escort, guard } = this.ports.royalNavyVessels;
    const navyList = [flagship, escort, guard];
    navyList.forEach((v, i) => {
      v.overrideControl = true;
      this.navySavedStartPos[i].copy(v.root.position);
      this.navySavedStartYaw[i] = v.root.rotation.y;
      v.root.visible = true;
    });

    this.pirateVesselsRoot.visible = true;
    this.navalFxRoot.visible = true;

    // Realistic spaced Line-of-Battle starting formations separated by ~23m of open sea
    const navySpawns: [number, number, number][] = [
      [25.2, 30.2, Math.PI * 0.42],
      [22.6, 22.8, Math.PI * 0.38],
      [24.2, 37.8, Math.PI * 0.48],
    ];
    const pirateSpawns: [number, number, number][] = [
      [48.5, 31.8, -Math.PI * 0.56],
      [47.2, 23.6, -Math.PI * 0.62],
      [49.8, 39.6, -Math.PI * 0.50],
      [53.4, 27.6, -Math.PI * 0.58],
    ];

    this.navalActors.forEach((actor, idx) => {
      const sp = actor.faction === 'navy' ? navySpawns[idx] : pirateSpawns[idx - 3];
      actor.x = sp[0];
      actor.z = sp[1];
      actor.yaw = sp[2];
      actor.root.position.set(actor.x, 0.055, actor.z);
      actor.root.rotation.set(0, actor.yaw, 0);
      actor.root.visible = true;

      const winFavored = actor.faction === this.plannedNavalWinner;
      const baseHp = actor.faction === 'navy' ? (actor.isFlagship ? 175 : 108) : actor.isFlagship ? 182 : 104;
      actor.maxHp = Math.round(baseHp * (winFavored ? 1.24 : 0.92));
      actor.hp = actor.maxHp;
      actor.state = 'alive';
      actor.sinkTime = 0;
      actor.sinkRollDir = idx % 2 === 0 ? 1 : -1;
      actor.sinkPitchDir = idx % 3 === 0 ? 1 : -1;
      actor.orbitSign = idx % 2 === 0 ? 1 : -1;
      actor.orbitPhase = idx * 1.15;
      actor.baseSpeed = actor.isFlagship ? 2.65 : 3.25;
      actor.speed = actor.baseSpeed;
      actor.reloadTimer = 1.4 + (idx % 4) * 0.45;
      actor.hitJolt = 0;
      actor.recoilRoll = 0;
      actor.smokeCooldown = 0;
      actor.debrisSpawned = false;

      actor.wakeGroup.visible = true;
      actor.damageFire.mesh.visible = false;
      actor.secondaryFire.mesh.visible = false;
    });

    this.announcement = 'Sea Battle Underway! Navy & Pirate Squadrons Form Line of Battle';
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

  private queueRollingBroadside(actorIdx: number, actor: NavalShipActor) {
    const lanes = actor.isFlagship ? [-1.25, -0.42, 0.42, 1.25] : [-0.88, 0.0, 0.88];
    const dirOrder = Math.random() < 0.5 ? lanes : [...lanes].reverse();
    dirOrder.forEach((zOff, idx) => {
      this.pendingShots.push({
        delay: idx * 0.11,
        actorIdx,
        zOff,
        fireSide: actor.fireSide,
        isFirstGun: idx === 0,
      });
    });
  }

  private fireSingleBroadsideCannon(shot: PendingCannonShot) {
    const actor = this.navalActors[shot.actorIdx];
    if (!actor || actor.state !== 'alive') return;
    const yaw = actor.yaw;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const sideX = Math.cos(yaw) * shot.fireSide;
    const sideZ = -Math.sin(yaw) * shot.fireSide;

    const slot = this.projectiles.find((p) => !p.active && p.kind === 'cannonball');
    if (!slot) return;

    // Slight natural dispersion + elevation arc across 12-20m sea battle distances
    const range = 21.5 + (Math.random() - 0.5) * 3.0;
    const spreadAngle = (Math.random() - 0.5) * 0.085;
    const dx = sideX * Math.cos(spreadAngle) - sideZ * Math.sin(spreadAngle);
    const dz = sideX * Math.sin(spreadAngle) + sideZ * Math.cos(spreadAngle);

    slot.active = true;
    slot.sourceFaction = actor.faction;
    slot.damage = actor.faction === this.plannedNavalWinner ? 24 : 14;
    slot.isWaterTarget = true;
    slot.startX = actor.x + sideX * 1.15 + fwdX * shot.zOff;
    slot.startY = 0.82;
    slot.startZ = actor.z + sideZ * 1.15 + fwdZ * shot.zOff;
    slot.endX = slot.startX + dx * range;
    slot.endY = 0.06;
    slot.endZ = slot.startZ + dz * range;
    slot.arcHeight = 0.72 + Math.random() * 0.24;
    slot.progress = 0;
    slot.duration = 0.62 + Math.random() * 0.12;
    slot.mesh.position.set(slot.startX, slot.startY, slot.startZ);
    slot.mesh.visible = true;
    if (slot.trailMesh) {
      slot.trailMesh.position.copy(slot.mesh.position);
      slot.trailMesh.lookAt(slot.endX, slot.endY + 0.18, slot.endZ);
      slot.trailMesh.visible = true;
    }

    // Recoil kick + orange-white gun muzzle flash & drifting black-powder smoke bank
    actor.recoilRoll = -shot.fireSide * 0.065;
    const mx = slot.startX + dx * 0.38;
    const mz = slot.startZ + dz * 0.38;
    this.spawnSmokePuff(mx, 0.88, mz, 0xffaa3b, 0.38, 1.15, 0.28);
    this.spawnSmokePuff(mx + dx * 0.6, 0.96, mz + dz * 0.6, 0xe4eaef, 0.55, 2.75, 1.35);

    if (shot.isFirstGun) {
      this.triggerFlashLight(mx, 1.5, mz, 0xff9238, 8.8);
      if (this.explosionAudioCooldown <= 0) {
        this.audio.onExplosion();
        this.explosionAudioCooldown = 0.42;
      }
    }
  }

  private spawnShipWreckDebris(x: number, z: number) {
    let count = 0;
    for (const piece of this.debrisPieces) {
      if (piece.active) continue;
      const ang = (count / 4) * Math.PI * 2 + Math.random() * 0.7;
      const dist = 1.6 + Math.random() * 2.2;
      piece.active = true;
      piece.age = 0;
      piece.startX = x;
      piece.startZ = z;
      piece.targetX = x + Math.cos(ang) * dist;
      piece.targetZ = z + Math.sin(ang) * dist;
      piece.root.position.set(x, 0.18, z);
      piece.root.rotation.set(0, Math.random() * Math.PI * 2, 0);
      piece.root.visible = true;
      count += 1;
      if (count >= 4) break;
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

  private applyShipDamage(target: NavalShipActor, amount: number, hitX: number, hitZ: number) {
    if (target.state !== 'alive') return;
    // Prevent premature loss of the last ship of the planned winner in dramatic clutch finishes
    const livingAllies = this.navalActors.filter(
      (a) => a.faction === target.faction && a.state === 'alive',
    ).length;
    const isLastPlannedWinner =
      target.faction === this.plannedNavalWinner && livingAllies === 1 && target.hp < target.maxHp * 0.34;
    const finalDmg = isLastPlannedWinner ? Math.max(2, amount * 0.22) : amount;

    target.hp = Math.max(0, target.hp - finalDmg);
    target.hitJolt = 1.0;

    // Impact hull flash, splinter puff & gunsmoke plume
    this.spawnSmokePuff(hitX, 0.78, hitZ, 0xff6e20, 0.58, 2.2, 0.62);
    this.spawnSmokePuff(hitX + 0.2, 0.9, hitZ - 0.2, 0xcfd5dc, 0.5, 2.5, 1.15);
    this.spawnSmokePuff(hitX - 0.2, 0.75, hitZ + 0.2, 0x7c4e24, 0.25, 0.85, 0.45);
    this.triggerFlashLight(hitX, 1.4, hitZ, 0xff6e24, 8.2);
    if (this.explosionAudioCooldown <= 0) {
      this.audio.onExplosion();
      this.explosionAudioCooldown = 0.35;
    }

    if (target.hp <= 0) {
      target.state = 'sinking';
      target.sinkTime = 0;
      target.wakeGroup.visible = false;
      target.damageFire.mesh.visible = true;
      target.secondaryFire.mesh.visible = true;

      // Magazine blast column, sea-foam boil & drifting timber wreckage
      this.spawnSmokePuff(target.x, 1.2, target.z, 0xff5a18, 0.95, 3.6, 1.05);
      this.spawnSmokePuff(target.x, 1.55, target.z, 0x24272e, 0.9, 4.1, 1.75);
      this.spawnWaterSplash(target.x, target.z);
      if (!target.debrisSpawned) {
        target.debrisSpawned = true;
        this.spawnShipWreckDebris(target.x, target.z);
      }
    }
  }

  private updateProjectilesAndFx(dt: number, elapsed: number) {
    for (const light of this.battleFlashLights) {
      if (light.intensity > 0.04) {
        light.intensity = THREE.MathUtils.damp(light.intensity, 0, 12, dt);
      } else if (light.intensity !== 0) {
        light.intensity = 0;
      }
    }

    // Drift waterlogged timber planks & debris gently on the waves where ships sank
    for (const piece of this.debrisPieces) {
      if (!piece.active) continue;
      piece.age += dt;
      const spreadK = Math.min(1, piece.age / 1.4);
      const easeOut = 1 - (1 - spreadK) * (1 - spreadK);
      const cx = THREE.MathUtils.lerp(piece.startX, piece.targetX, easeOut);
      const cz = THREE.MathUtils.lerp(piece.startZ, piece.targetZ, easeOut);
      piece.root.position.set(cx, 0.055 + Math.sin(elapsed * 2.1 + piece.phase) * 0.028, cz);
      piece.root.rotation.y += dt * 0.14;
      piece.root.rotation.z = Math.sin(elapsed * 1.8 + piece.phase) * 0.09;
    }

    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.progress += dt / p.duration;

      const u = Math.min(1, p.progress);
      const x = THREE.MathUtils.lerp(p.startX, p.endX, u);
      const z = THREE.MathUtils.lerp(p.startZ, p.endZ, u);
      const y = THREE.MathUtils.lerp(p.startY, p.endY, u) + Math.sin(u * Math.PI) * p.arcHeight;
      p.mesh.position.set(x, y, z);

      // Direct oriented-hull collision check for fast broadside cannonballs in flight
      if (p.kind === 'cannonball' && p.sourceFaction && this.phase === 'naval_clash') {
        let hitTarget: NavalShipActor | null = null;
        for (const actor of this.navalActors) {
          if (actor.state !== 'alive' || actor.faction === p.sourceFaction) continue;
          const dx = x - actor.x;
          const dz = z - actor.z;
          const fwdProj = dx * Math.sin(actor.yaw) + dz * Math.cos(actor.yaw);
          const sideProj = dx * Math.cos(actor.yaw) - dz * Math.sin(actor.yaw);
          const halfLen = actor.isFlagship ? 2.55 : 2.05;
          const halfBeam = actor.isFlagship ? 1.15 : 0.92;
          if (Math.abs(fwdProj) <= halfLen && Math.abs(sideProj) <= halfBeam) {
            hitTarget = actor;
            break;
          }
        }
        if (hitTarget) {
          p.active = false;
          p.mesh.visible = false;
          if (p.trailMesh) p.trailMesh.visible = false;
          this.applyShipDamage(hitTarget, p.damage ?? 18, x, z);
          continue;
        }
      }

      if (p.progress >= 1) {
        p.active = false;
        p.mesh.visible = false;
        if (p.trailMesh) p.trailMesh.visible = false;
        if (p.kind === 'cannonball') {
          this.spawnWaterSplash(p.endX, p.endZ);
          this.spawnSmokePuff(p.endX, 0.35, p.endZ, 0xe6f5ff, 0.45, 1.85, 0.75);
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

      if (p.kind === 'cannonball' && p.trailMesh) {
        p.trailMesh.position.set(x, y, z);
      } else if (p.kind === 'arrow') {
        const uNext = Math.min(1, u + 0.02);
        const ny = THREE.MathUtils.lerp(p.startY, p.endY, uNext) + Math.sin(uNext * Math.PI) * p.arcHeight;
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

  public tick(dt: number, elapsed: number, _cameraQuat?: THREE.Quaternion): void {
    const safeDt = Math.min(dt, 0.08);
    if (this.explosionAudioCooldown > 0) this.explosionAudioCooldown -= safeDt;
    if (this.clashAudioCooldown > 0) this.clashAudioCooldown -= safeDt;
    if (this.announcementTimer > 0) {
      this.announcementTimer -= safeDt;
      if (this.announcementTimer <= 0) {
        this.announcement = null;
      }
    }

    // Process staggered rolling broadside cannon queue
    for (let s = this.pendingShots.length - 1; s >= 0; s--) {
      const shot = this.pendingShots[s];
      shot.delay -= safeDt;
      if (shot.delay <= 0) {
        this.fireSingleBroadsideCannon(shot);
        this.pendingShots.splice(s, 1);
      }
    }

    this.updateProjectilesAndFx(safeDt, elapsed);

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
      const cx = SEA_ARENA_CENTER[0];
      const cz = SEA_ARENA_CENTER[1];

      // Occasional distant volcanic smoke plume from outer basalt stack
      this.volcanoAshCooldown -= safeDt;
      if (this.volcanoAshCooldown <= 0) {
        this.volcanoAshCooldown = 0.95;
        this.spawnSmokePuff(SEA_ISLETS[0].x, SEA_ISLETS[0].summitY + 0.15, SEA_ISLETS[0].z, 0x3b3533, 0.36, 1.55, 1.45);
      }

      let navyAlive = 0;
      let piratesAlive = 0;
      let anySinking = false;

      for (let i = 0; i < this.navalActors.length; i++) {
        const actor = this.navalActors[i];

        if (actor.state === 'sunk') continue;

        if (actor.state === 'sinking') {
          anySinking = true;
          actor.sinkTime += safeDt;
          const sk = Math.min(1, actor.sinkTime / 6.2);
          // Realistic 6.2s flooding: momentum bleeds off, hull lists heavily onto flooded beam, pitches bow/stern and settles beneath waves
          const rollPhase = Math.min(1, sk * 1.45);
          actor.speed = THREE.MathUtils.damp(actor.speed, 0, 1.6, safeDt);
          actor.x += Math.sin(actor.yaw) * actor.speed * safeDt * 0.45;
          actor.z += Math.cos(actor.yaw) * actor.speed * safeDt * 0.45;
          actor.root.position.set(
            actor.x,
            0.055 - Math.pow(sk, 1.45) * 4.2,
            actor.z,
          );
          actor.root.rotation.z = rollPhase * actor.sinkRollDir * 1.02;
          actor.root.rotation.x = Math.pow(sk, 1.2) * actor.sinkPitchDir * 0.52;
          if (Math.random() < safeDt * 5.0 && sk < 0.88) {
            this.spawnSmokePuff(
              actor.x + (Math.random() - 0.5) * 1.8,
              0.25,
              actor.z + (Math.random() - 0.5) * 1.8,
              0xd9f2ff,
              0.45,
              1.9,
              0.85,
            );
          }
          if (sk >= 1) {
            actor.state = 'sunk';
            actor.root.visible = false;
            actor.damageFire.mesh.visible = false;
            actor.secondaryFire.mesh.visible = false;
          }
          continue;
        }

        if (actor.faction === 'navy') navyAlive += 1;
        else piratesAlive += 1;

        // 1. Acquire nearest living opposing ship for spacious parallel broadside passes
        let nearestIdx = -1;
        let nearestDist = Infinity;
        for (let j = 0; j < this.navalActors.length; j++) {
          const opp = this.navalActors[j];
          if (opp.faction === actor.faction || opp.state !== 'alive') continue;
          const d = Math.hypot(opp.x - actor.x, opp.z - actor.z);
          if (d < nearestDist) {
            nearestDist = d;
            nearestIdx = j;
          }
        }

        // 2. Steer on spacious naval line-of-battle broadside courses (12m..18.5m range)
        let steerYaw = actor.yaw;
        if (nearestIdx >= 0) {
          const opp = this.navalActors[nearestIdx];
          const toX = opp.x - actor.x;
          const toZ = opp.z - actor.z;
          const angleToOpp = Math.atan2(toX, toZ);
          const orbitBias =
            nearestDist > 18.5
              ? 0.42
              : nearestDist < 10.8
                ? 2.18
                : Math.PI * 0.5 + 0.08 * Math.sin(elapsed * 0.45 + actor.orbitPhase);
          steerYaw = angleToOpp + actor.orbitSign * orbitBias;
        }

        // Gentle boundary wear-about inside vast open sea bay [18.5..57.5, 19.0..46.0]
        const dxCenter = actor.x - cx;
        const dzCenter = actor.z - cz;
        if (Math.hypot(dxCenter / 18.5, dzCenter / 12.8) > 1.0) {
          steerYaw = Math.atan2(cx - actor.x, cz - actor.z);
        }

        // Keep wide realistic separation (7.2m+) from all other warships, volcanic sea stacks & shoreline
        let avoidX = 0;
        let avoidZ = 0;
        for (const isl of SEA_ISLETS) {
          const ox = actor.x - isl.x;
          const oz = actor.z - isl.z;
          const dist = Math.hypot(ox, oz);
          const minSep = isl.radius + 3.6;
          if (dist < minSep && dist > 0.01) {
            const push = (minSep - dist) / minSep;
            avoidX += (ox / dist) * push * 2.4;
            avoidZ += (oz / dist) * push * 2.4;
          }
        }
        for (let k = 0; k < this.navalActors.length; k++) {
          if (k === i || this.navalActors[k].state !== 'alive') continue;
          const other = this.navalActors[k];
          const ox = actor.x - other.x;
          const oz = actor.z - other.z;
          const dist = Math.hypot(ox, oz);
          const minShipSep = 7.2;
          if (dist < minShipSep && dist > 0.01) {
            const push = (minShipSep - dist) / minShipSep;
            avoidX += (ox / dist) * push * 1.9;
            avoidZ += (oz / dist) * push * 1.9;
          }
        }
        // Coastal & Southern Island shoal avoidance
        if (getIslandDist(actor.x, actor.z) < 1.24) {
          const iAngle = Math.atan2(actor.x - 0.8, actor.z - 27.8);
          avoidX += Math.sin(iAngle) * 2.6;
          avoidZ += Math.cos(iAngle) * 2.6;
        }
        if (actor.z < getStreamZ(actor.x) + 4.4) {
          avoidZ += 2.6;
        }

        const desX = Math.sin(steerYaw) + avoidX;
        const desZ = Math.cos(steerYaw) + avoidZ;
        const targetYaw = Math.atan2(desX, desZ);
        const yawDiff = Math.atan2(Math.sin(targetYaw - actor.yaw), Math.cos(targetYaw - actor.yaw));
        // Heavy tall-ship rudder inertia (max angular rate ~0.36–0.48 rad/s)
        const maxTurnStep = (actor.isFlagship ? 0.36 : 0.48) * safeDt;
        actor.yaw += THREE.MathUtils.clamp(yawDiff, -maxTurnStep, maxTurnStep);

        // Speed varies naturally with sail damage and rudder drag during sharp tacks
        const hpRatio = actor.hp / Math.max(1, actor.maxHp);
        const rigFactor = hpRatio < 0.45 ? 0.72 : 1.0;
        const turnDrag = 1.0 - Math.min(0.28, Math.abs(yawDiff) * 0.18);
        actor.speed = THREE.MathUtils.damp(actor.speed, actor.baseSpeed * rigFactor * turnDrag, 2.4, safeDt);

        actor.x += Math.sin(actor.yaw) * actor.speed * safeDt;
        actor.z += Math.cos(actor.yaw) * actor.speed * safeDt;
        if (actor.hitJolt > 0) actor.hitJolt = Math.max(0, actor.hitJolt - safeDt * 4.2);
        if (Math.abs(actor.recoilRoll) > 0.001) actor.recoilRoll = THREE.MathUtils.damp(actor.recoilRoll, 0, 7.5, safeDt);

        const bankRoll = THREE.MathUtils.clamp(-yawDiff * 0.14, -0.1, 0.1);
        const joltRoll = Math.sin(elapsed * 24) * actor.hitJolt * 0.12;
        const damageListRoll = hpRatio < 0.45 ? actor.sinkRollDir * (0.45 - hpRatio) * 0.36 : 0;
        const swellRoll = Math.sin(elapsed * 1.45 + actor.orbitPhase) * 0.032;
        const swellPitch = Math.cos(elapsed * 1.15 + actor.orbitPhase) * 0.018;
        actor.root.position.set(actor.x, 0.055 + Math.sin(elapsed * 1.8 + actor.orbitPhase) * 0.05, actor.z);
        actor.root.rotation.set(swellPitch, actor.yaw, bankRoll + joltRoll + actor.recoilRoll + damageListRoll + swellRoll);

        // 3. Position Ocean Stern Wake behind ship
        actor.wakeGroup.position.set(actor.x, 0.075, actor.z);
        actor.wakeGroup.rotation.y = actor.yaw;
        const wakePulse = 0.85 + Math.sin(elapsed * 6.5 + actor.orbitPhase) * 0.12;
        actor.wakeGroup.scale.set(1, 1, wakePulse * (actor.speed / Math.max(1, actor.baseSpeed)));

        // 4. Progressive realistic hull smoke & deck fire spread below 62% / 40% HP
        if (hpRatio < 0.62) {
          actor.smokeCooldown -= safeDt;
          if (actor.smokeCooldown <= 0) {
            actor.smokeCooldown = hpRatio < 0.38 ? 0.28 : 0.48;
            this.spawnSmokePuff(actor.x, 1.4, actor.z, hpRatio < 0.38 ? 0x22242a : 0x565b63, 0.48, 2.5, 1.45);
          }
        }
        actor.damageFire.mesh.visible = hpRatio < 0.48;
        actor.secondaryFire.mesh.visible = hpRatio < 0.28;
        if (actor.damageFire.mesh.visible) {
          actor.damageFire.mesh.scale.set(1, 0.85 + Math.sin(elapsed * 15 + i) * 0.28, 1);
          actor.secondaryFire.mesh.scale.set(0.8, 0.72 + Math.cos(elapsed * 17 + i) * 0.24, 0.8);
        }

        // 5. Rolling Realistic Broadsides whenever enemy bears within broadside arc (~60 deg off beam)
        actor.reloadTimer -= safeDt;
        if (actor.reloadTimer <= 0 && nearestIdx >= 0 && nearestDist <= 22.5) {
          const opp = this.navalActors[nearestIdx];
          const dx = opp.x - actor.x;
          const dz = opp.z - actor.z;
          const invD = 1 / Math.max(0.01, nearestDist);
          const sidePortX = Math.cos(actor.yaw);
          const sidePortZ = -Math.sin(actor.yaw);
          const beamDot = (dx * sidePortX + dz * sidePortZ) * invD;
          if (Math.abs(beamDot) >= 0.42) {
            actor.fireSide = beamDot >= 0 ? 1 : -1;
            actor.targetIdx = nearestIdx;
            actor.reloadTimer = (actor.faction === this.plannedNavalWinner ? 2.8 : 3.4) + Math.random() * 0.85;
            this.queueRollingBroadside(i, actor);
          } else {
            actor.reloadTimer = 0.45;
          }
        }
      }

      // Safety fallback if time limit reached: finish off defeated side cleanly
      if (this.phaseTime >= this.phaseDuration && navyAlive > 0 && piratesAlive > 0) {
        for (const actor of this.navalActors) {
          if (actor.faction !== this.plannedNavalWinner && actor.state === 'alive') {
            this.applyShipDamage(actor, actor.hp + 50, actor.x, actor.z);
          }
        }
      }

      // Conclude Naval Clash once all ships of one fleet have sunk!
      if ((navyAlive === 0 || piratesAlive === 0) && !anySinking) {
        const realWinner: WaterWinner = piratesAlive > navyAlive ? 'pirates' : 'navy';
        this.waterWinner = realWinner;
        this.applySovereignty();
        if (this.waterWinner === 'pirates') {
          this.announcement = 'Pirate Armada Triumphant! Town & Harbor Converted to Pirate Town!';
          this.audio.onHorn(true);
        } else {
          this.announcement = `Royal Navy Victory! ${TRIBE_INFO[this.landRulerTribe].name} Rule Secured`;
          this.audio.onHorn(false);
        }
        this.announcementTimer = 6.2;
        this.pirateShips.forEach((s, idx) => this.pirateSavedPos[idx].copy(s.position));
        this.phase = 'naval_retreat';
        this.phaseTime = 0;
        this.phaseDuration = 4.6;
      }
      return;
    }

    if (this.phase === 'naval_retreat') {
      const k = Math.min(1, this.phaseTime / this.phaseDuration);
      const { flagship, escort, guard } = this.ports.royalNavyVessels;

      const returnVessel = (
        actor: NavalShipActor,
        v: RiverVesselAnim,
        fallbackPos: THREE.Vector3,
        targetYaw: number,
      ) => {
        if (actor.state !== 'alive') {
          v.root.visible = false;
          return;
        }
        const safeT = THREE.MathUtils.clamp(Number.isFinite(v.t) ? v.t : 0.5, 0, 1);
        const dest = v.customCurve ? v.customCurve.getPointAt(safeT) : fallbackPos;
        v.root.position.x = THREE.MathUtils.lerp(v.root.position.x, dest.x, 0.055);
        v.root.position.z = THREE.MathUtils.lerp(v.root.position.z, dest.z, 0.055);
        v.root.position.y = THREE.MathUtils.lerp(v.root.position.y, 0.055, 0.08);
        v.root.rotation.z = THREE.MathUtils.lerp(v.root.rotation.z, 0, 0.08);
        v.root.rotation.x = THREE.MathUtils.lerp(v.root.rotation.x, 0, 0.08);
        v.root.rotation.y = lerpAngle(v.root.rotation.y, targetYaw, 0.055);
        actor.wakeGroup.position.set(v.root.position.x, 0.075, v.root.position.z);
        actor.wakeGroup.rotation.y = v.root.rotation.y;
      };
      returnVessel(this.navalActors[0], flagship, this.navySavedStartPos[0], this.navySavedStartYaw[0]);
      returnVessel(this.navalActors[1], escort, this.navySavedStartPos[1], this.navySavedStartYaw[1]);
      returnVessel(this.navalActors[2], guard, this.navySavedStartPos[2], this.navySavedStartYaw[2]);

      const exits: [number, number][] = [
        [68, 36],
        [66, 22],
        [64, 44],
        [66, 18],
      ];
      this.pirateShips.forEach((s, i) => {
        const actor = this.navalActors[3 + i];
        if (actor.state !== 'alive') {
          s.visible = false;
          return;
        }
        s.position.x = THREE.MathUtils.lerp(this.pirateSavedPos[i].x, exits[i][0], k);
        s.position.z = THREE.MathUtils.lerp(this.pirateSavedPos[i].z, exits[i][1], k);
        actor.wakeGroup.position.set(s.position.x, 0.075, s.position.z);
        actor.wakeGroup.rotation.y = s.rotation.y;
      });

      if (k >= 1) {
        const restoreList = [
          { v: flagship, fallback: this.navySavedStartPos[0], yaw: this.navySavedStartYaw[0] },
          { v: escort, fallback: this.navySavedStartPos[1], yaw: this.navySavedStartYaw[1] },
          { v: guard, fallback: this.navySavedStartPos[2], yaw: this.navySavedStartYaw[2] },
        ];
        restoreList.forEach(({ v, fallback, yaw }) => {
          const safeT = THREE.MathUtils.clamp(Number.isFinite(v.t) ? v.t : 0.5, 0, 1);
          const dest = v.customCurve ? v.customCurve.getPointAt(safeT) : fallback;
          v.root.position.set(dest.x, 0.055, dest.z);
          v.root.rotation.set(0, yaw, 0);
          v.root.visible = true;
          v.overrideControl = false;
        });
        for (const c of this.debrisPieces) {
          c.active = false;
          c.root.visible = false;
        }
        this.pendingShots.length = 0;
        this.navalFxRoot.visible = false;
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
      const navyAlive = this.navalActors.filter((a) => a.faction === 'navy' && a.state === 'alive').length;
      const piratesAlive = this.navalActors.filter((a) => a.faction === 'pirates' && a.state === 'alive').length;
      const totalSunk = this.navalActors.filter((a) => a.state !== 'alive').length;
      battleTitle = `Sea Battle · Navy ${navyAlive} vs Pirates ${piratesAlive}`;
      progressPct =
        this.phase === 'naval_retreat'
          ? 100
          : Math.min(96, Math.max(12, Math.round((totalSunk / 4) * 75 + (this.phaseTime / this.phaseDuration) * 25)));
      battleStage =
        this.phase === 'naval_retreat'
          ? 'Armada Victory'
          : totalSunk === 0
            ? 'Broadside Maneuvers'
            : `${totalSunk} ${totalSunk === 1 ? 'Ship' : 'Ships'} Sunk`;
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
    this.scene.remove(this.seaIsletsGroup);
    this.scene.remove(this.navalFxRoot);
    this.scene.remove(this.pirateVesselsRoot);
    this.scene.remove(this.landRoot);
    this.scene.remove(this.fxRoot);
  }
}
