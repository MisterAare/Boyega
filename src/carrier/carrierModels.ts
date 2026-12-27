import * as THREE from 'three';
import { DECK_TOP_Y } from '../data/fleetData';
import { createInteriorMappedGlassMaterial } from './atmosphereAndTerrain';
import {
  buildCMVOsprey,
  buildE2Hawkeye,
  buildEA18GGrowler,
  buildRealisticFighterJet,
  buildRealisticMissile,
  buildRealisticSeahawk,
  buildVertrepCargoSling,
  type FighterJetRig,
  type HawkeyeRig,
  type HelicopterRig,
  type MissileRig,
  type OspreyRig,
} from './hardwareModels';

export { buildCMVOsprey, buildE2Hawkeye, buildEA18GGrowler, buildVertrepCargoSling };
export type { FighterJetRig, HawkeyeRig, HelicopterRig, MissileRig, OspreyRig };

export interface CarrierRig {
  group: THREE.Group;
  radars: THREE.Object3D[];
  beacon: THREE.Mesh;
  jbds: THREE.Object3D[]; // 4 hinged Jet Blast Deflectors (0..3)
  ciwsTurrets: THREE.Object3D[]; // 2 Phalanx CIWS white gatling radar turrets
  flagMesh: THREE.Mesh; // Fluttering naval pennant flag
  towTractors: { mesh: THREE.Group; phase: number; track: 'starboard' | 'aft' }[];
  walkingCrew: {
    group: THREE.Group;
    leftArm: THREE.Object3D;
    rightArm: THREE.Object3D;
    phase: number;
    axis: 'z' | 'x';
    fixed: number;
    min: number;
    max: number;
  }[];
  craneArm: THREE.Object3D;
  ikCrane: {
    baseYaw: THREE.Group;
    shoulder: THREE.Group;
    elbow: THREE.Group;
    hook: THREE.Group;
    upperLen: number;
    foreLen: number;
  };
  crewDirectors: {
    group: THREE.Group;
    leftArm: THREE.Object3D;
    rightArm: THREE.Object3D;
    phase: number;
    baseX: number;
    baseZ: number;
    baseYaw: number;
    catapultIndex?: number;
  }[];
  crouchCrew: {
    group: THREE.Group;
    torso: THREE.Object3D;
    phase: number;
  }[];
  lookouts: {
    head: THREE.Object3D;
    phase: number;
  }[];
  deckFloodLights: THREE.PointLight[];
  wakeMesh: THREE.Mesh;
}

export interface DestroyerRig {
  group: THREE.Group;
  radar: THREE.Object3D;
  gunTurret: THREE.Object3D;
  ciwsTurrets: THREE.Object3D[];
  lookouts: { head: THREE.Object3D; phase: number }[];
  wakeMesh: THREE.Mesh;
}

export interface SupplyShipRig {
  group: THREE.Group;
  crane: THREE.Object3D;
  radar: THREE.Object3D;
  lookouts: { head: THREE.Object3D; phase: number }[];
  wakeMesh: THREE.Mesh;
}

export interface SubmarineRig {
  group: THREE.Group;
  hull: THREE.Group;
  mastRadar: THREE.Object3D;
  pumpJetRotor: THREE.Object3D;
  surfaceFoam: THREE.Mesh;
  wakeMesh: THREE.Mesh;
}

export const sharedWakeTime = { value: 0 };

function makeShipWake(
  wakeTex: THREE.CanvasTexture,
  width: number,
  length: number,
  offsetZ: number,
  opacity = 0.72,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uWakeTex: { value: wakeTex },
      uTime: sharedWakeTime,
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uWakeTex;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      float whash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float wnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(whash(i), whash(i + vec2(1.0, 0.0)), u.x),
          mix(whash(i + vec2(0.0, 1.0)), whash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec4 base = texture2D(uWakeTex, vUv);
        // vUv.y = 1 at stern, 0 far astern
        float distBack = 1.0 - vUv.y;
        float xCenter = abs(vUv.x - 0.5) * 2.0;

        // Crisp V-shaped Kelvin wake arms (~19.5° opening angle) + central churning propeller scar
        float armPos = mix(0.10, 0.86, pow(distBack, 0.88));
        float armWidth = mix(0.06, 0.14, distBack);
        float kelvinArm = exp(-pow((xCenter - armPos) / armWidth, 2.0)) * (1.0 - smoothstep(0.55, 1.0, distBack));
        float propScar = exp(-pow(xCenter / mix(0.14, 0.28, distBack), 2.0)) * (1.0 - smoothstep(0.35, 0.98, distBack));

        // Synchronized bow-to-stern foam advection pushed backward (+Z)
        float scroll = vUv.y * 12.0 + uTime * 3.1;
        float churnA = wnoise(vec2(vUv.x * 18.0, scroll));
        float churnB = wnoise(vec2(vUv.x * 30.0 - 1.3, scroll * 1.5 + 2.1));
        float churn = 0.65 + 0.62 * (churnA * 0.58 + churnB * 0.42);

        float sternFade = smoothstep(0.0, 0.08, distBack) * (1.0 - smoothstep(0.84, 1.0, distBack));
        float combined = max(base.a * 0.65, max(kelvinArm * 0.92, propScar * 0.85)) * sternFade;
        float alpha = clamp(combined * uOpacity * churn, 0.0, 0.92);
        if (alpha < 0.025) discard;
        vec3 col = mix(vec3(0.80, 0.90, 0.96), vec3(0.97, 0.99, 1.0), clamp(kelvinArm * 0.6 + churnB * 0.55, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.1, offsetZ);
  mesh.renderOrder = 2;
  return mesh;
}

/** Subtle animated whitewater surf collar hugging a ship's bow and waterline flanks */
function addHullSurfCollar(
  group: THREE.Group,
  halfBeam: number,
  length: number,
  zCenter = 0,
): void {
  const geo = new THREE.PlaneGeometry(halfBeam * 2.55, length * 1.12);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    uniforms: {
      uTime: sharedWakeTime,
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      float sHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float sNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(sHash(i), sHash(i + vec2(1.0, 0.0)), u.x),
          mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        // Elliptical hull waterline ring hugging outer flanks & peaking at bow (-Z -> vUv.y ~ 1)
        float dist = length(vec2(p.x * 1.06, p.y * 0.98));
        // Thin dark ambient-occlusion contact band right where steel hull meets water
        float aoBand = (1.0 - smoothstep(0.40, 0.58, dist)) * smoothstep(0.20, 0.43, dist);
        float outerFade = 1.0 - smoothstep(0.68, 1.02, dist);
        float innerCut = smoothstep(0.44, 0.64, dist);
        float bowBoost = smoothstep(0.18, 0.95, p.y) * 0.62;
        float foam = sNoise(vec2(vUv.x * 13.0, vUv.y * 15.0 + uTime * 2.8));
        float fine = sNoise(vec2(vUv.x * 26.0 + 1.5, vUv.y * 24.0 + uTime * 3.8));
        float foamAlpha = (outerFade * innerCut + bowBoost * outerFade * 0.48) * (0.48 + 0.52 * (foam * 0.58 + fine * 0.42));
        float alpha = max(aoBand * 0.64, clamp(foamAlpha * 0.76, 0.0, 0.76));
        if (alpha < 0.03) discard;
        vec3 col = mix(vec3(0.02, 0.06, 0.11), vec3(0.80, 0.87, 0.93), clamp(foamAlpha * 1.32, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const collar = new THREE.Mesh(geo, mat);
  collar.position.set(0, 0.14, zCenter);
  collar.renderOrder = 3;
  group.add(collar);
}

function makeBadgeTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = fg;
  ctx.font = 'bold 88px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHelipadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#333C46';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#E5B84B';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(92, 76);
  ctx.lineTo(92, 180);
  ctx.moveTo(164, 76);
  ctx.lineTo(164, 180);
  ctx.moveTo(92, 128);
  ctx.lineTo(164, 128);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTowTractor(yellowMat: THREE.MeshStandardMaterial, darkMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15191f, roughness: 0.92, metalness: 0.04 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.72 });

  // Sculpted low-slung beveled tow tractor body with recessed wheel-arch cutouts
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-1.02, 0.24);
  bodyShape.lineTo(1.04, 0.24);
  bodyShape.lineTo(1.06, 0.62); // rear bumper
  bodyShape.lineTo(0.46, 0.64); // open operator footwell floor
  bodyShape.lineTo(0.42, 0.44);
  bodyShape.lineTo(-0.08, 0.44);
  bodyShape.lineTo(-0.18, 0.76); // angled dash cowling
  bodyShape.lineTo(-0.96, 0.72); // low flat engine hood
  bodyShape.lineTo(-1.06, 0.44);
  bodyShape.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.96,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(0.48, 0, 0);
  const chassis = new THREE.Mesh(bodyGeo, yellowMat);
  chassis.castShadow = true;
  g.add(chassis);

  // Dark front radiator grille & dual tiny headlight dots
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.05), darkMat);
  grille.position.set(0, 0.50, -1.07);
  g.add(grille);
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  for (const hx of [-0.36, 0.36]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.04), hlMat);
    hl.position.set(hx, 0.56, -1.06);
    g.add(hl);
  }

  // Open operator seat recess + backrest + steering column + tilted wheel
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.44), tireMat);
  seat.position.set(0, 0.56, 0.24);
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.12), tireMat);
  backrest.position.set(0, 0.76, 0.46);
  const rollBarL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.62, 6), darkMat);
  rollBarL.position.set(-0.36, 0.94, 0.58);
  const rollBarR = rollBarL.clone();
  rollBarR.position.x = 0.36;
  const rollBarTop = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.055, 0.06), darkMat);
  rollBarTop.position.set(0, 1.24, 0.58);
  const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.42, 6), darkMat);
  steerCol.position.set(0, 0.76, -0.06);
  steerCol.rotation.x = 0.45;
  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 12), tireMat);
  steerWheel.position.set(0, 0.92, 0.04);
  steerWheel.rotation.x = Math.PI / 2 - 0.45;
  g.add(seat, backrest, rollBarL, rollBarR, rollBarTop, steerCol, steerWheel);

  // Rear steel tow hitch pintle + small amber strobe beacon atop rollbar
  const hitch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.28), darkMat);
  hitch.position.set(0, 0.32, 1.14);
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.075, 0.11, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 2.2,
      toneMapped: false,
    }),
  );
  beacon.position.set(0, 1.32, 0.58);
  g.add(hitch, beacon);

  // Thick chamfered tires with recessed steel wheel rims
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.21, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.225, 8);
  rimGeo.rotateZ(Math.PI / 2);
  const wheelCoords: [number, number][] = [
    [-0.58, -0.62],
    [0.58, -0.62],
    [-0.58, 0.64],
    [0.58, 0.64],
  ];
  for (const [wx, wz] of wheelCoords) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.24, wz);
    const r = new THREE.Mesh(rimGeo, rimMat);
    r.position.set(wx, 0.24, wz);
    g.add(w, r);
  }
  return g;
}

// Shared low-draw-call cached geometries & materials for realistic U.S. Navy PPE crew figures
let _crewGeoCache: {
  boot: THREE.BufferGeometry;
  leg: THREE.BufferGeometry;
  torso: THREE.BufferGeometry;
  vest: THREE.BufferGeometry;
  strap: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  cranial: THREE.BufferGeometry;
  goggles: THREE.BufferGeometry;
  earMuff: THREE.BufferGeometry;
  arm: THREE.BufferGeometry;
  wand: THREE.BufferGeometry;
  hoseCoil: THREE.BufferGeometry;
  pantsMat: THREE.MeshStandardMaterial;
  bootMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  goggleMat: THREE.MeshStandardMaterial;
  earMat: THREE.MeshStandardMaterial;
  strapMat: THREE.MeshStandardMaterial;
  wandMat: THREE.MeshStandardMaterial;
  hoseMat: THREE.MeshStandardMaterial;
} | null = null;

function getCrewCache() {
  if (_crewGeoCache) return _crewGeoCache;
  _crewGeoCache = {
    boot: new THREE.CapsuleGeometry(0.052, 0.11, 4, 6),
    leg: new THREE.CylinderGeometry(0.072, 0.048, 0.44, 8),
    torso: new THREE.CapsuleGeometry(0.125, 0.22, 6, 10),
    vest: new THREE.CylinderGeometry(0.155, 0.142, 0.24, 10),
    strap: new THREE.BoxGeometry(0.04, 0.28, 0.22),
    head: new THREE.SphereGeometry(0.10, 10, 8),
    cranial: new THREE.SphereGeometry(0.122, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
    goggles: new THREE.CylinderGeometry(0.112, 0.112, 0.052, 10, 1, false, -0.9, 1.8),
    earMuff: new THREE.CylinderGeometry(0.045, 0.045, 0.04, 8),
    arm: new THREE.CapsuleGeometry(0.038, 0.28, 4, 8),
    wand: new THREE.CylinderGeometry(0.02, 0.022, 0.30, 6),
    hoseCoil: new THREE.TorusGeometry(0.24, 0.032, 6, 12),
    pantsMat: new THREE.MeshStandardMaterial({ color: 0x1c2532, roughness: 0.92, metalness: 0.04 }),
    bootMat: new THREE.MeshStandardMaterial({ color: 0x11161d, roughness: 0.85, metalness: 0.1 }),
    skinMat: new THREE.MeshStandardMaterial({ color: 0xa67c5c, roughness: 0.8 }),
    goggleMat: new THREE.MeshStandardMaterial({ color: 0x0b121c, roughness: 0.18, metalness: 0.72 }),
    earMat: new THREE.MeshStandardMaterial({ color: 0x181e27, roughness: 0.78 }),
    strapMat: new THREE.MeshStandardMaterial({ color: 0x26303d, roughness: 0.88 }),
    wandMat: new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color(0xfde047),
      emissiveIntensity: 2.3,
      toneMapped: false,
    }),
    hoseMat: new THREE.MeshStandardMaterial({ color: 0x151921, roughness: 0.86 }),
  };
  return _crewGeoCache;
}

const CREW_TRUE_SCALE = 0.62; // ~0.68 units tall vs ~4.7-unit fighter jet (realistic human-to-jet scale)

interface CrewFigureOptions {
  withWands?: boolean;
  crouched?: boolean;
  withHose?: boolean;
  scale?: number;
}

function makeDeckCrewFigure(
  jerseyHex: number,
  opts: CrewFigureOptions = {},
): {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
} {
  const c = getCrewCache();
  const group = new THREE.Group();
  const sc = opts.scale ?? CREW_TRUE_SCALE;
  group.scale.setScalar(sc);

  const jerseyMat = new THREE.MeshStandardMaterial({ color: jerseyHex, roughness: 0.72, metalness: 0.04 });
  const vestMat = new THREE.MeshStandardMaterial({ color: jerseyHex, roughness: 0.56, metalness: 0.08 });
  const helmMat = new THREE.MeshStandardMaterial({ color: jerseyHex, roughness: 0.34, metalness: 0.12 });

  // Twin steel-toe boots & cargo trousers (crouched/kneeling lowers torso & bends stance)
  if (opts.crouched) {
    const legL = new THREE.Mesh(c.leg, c.pantsMat);
    legL.position.set(-0.085, 0.19, 0.06);
    legL.rotation.x = -0.68;
    const legR = new THREE.Mesh(c.leg, c.pantsMat);
    legR.position.set(0.085, 0.13, -0.05);
    legR.rotation.x = 1.05;
    const bootL = new THREE.Mesh(c.boot, c.bootMat);
    bootL.position.set(-0.085, 0.04, 0.17);
    const bootR = new THREE.Mesh(c.boot, c.bootMat);
    bootR.position.set(0.085, 0.06, -0.18);
    group.add(legL, legR, bootL, bootR);
  } else {
    for (const sx of [-0.095, 0.095]) {
      const boot = new THREE.Mesh(c.boot, c.bootMat);
      boot.rotation.x = Math.PI / 2;
      boot.position.set(sx, 0.045, -0.032);
      const leg = new THREE.Mesh(c.leg, c.pantsMat);
      leg.position.set(sx, 0.27, 0);
      leg.rotation.z = sx < 0 ? 0.06 : -0.06; // Slight natural athletic stance
      group.add(boot, leg);
    }
  }

  // Articulated upper body (rounded jersey torso + contoured float coat life vest + harness straps)
  const torso = new THREE.Group();
  torso.position.y = opts.crouched ? 0.38 : 0.64;
  if (opts.crouched) torso.rotation.x = -0.34;
  group.add(torso);

  const body = new THREE.Mesh(c.torso, jerseyMat);
  body.scale.set(1.16, 1.0, 0.78);
  body.castShadow = true;
  torso.add(body);

  const floatVest = new THREE.Mesh(c.vest, vestMat);
  floatVest.scale.set(1.06, 1.0, 0.76);
  floatVest.position.y = 0.03;
  torso.add(floatVest);

  for (const sx of [-0.08, 0.08]) {
    const strap = new THREE.Mesh(c.strap, c.strapMat);
    strap.position.set(sx, 0.02, 0);
    torso.add(strap);
  }

  // Head + cranial flight-deck helmet + curved wrap-around visor goggles + dual ear cups
  const head = new THREE.Group();
  head.position.set(0, 0.30, 0);
  if (opts.crouched) head.rotation.x = 0.28;
  torso.add(head);

  const face = new THREE.Mesh(c.head, c.skinMat);
  head.add(face);
  const cranial = new THREE.Mesh(c.cranial, helmMat);
  cranial.position.y = 0.022;
  head.add(cranial);
  const goggles = new THREE.Mesh(c.goggles, c.goggleMat);
  goggles.rotation.y = Math.PI;
  goggles.position.set(0, 0.022, 0.0);
  head.add(goggles);
  for (const sx of [-0.115, 0.115]) {
    const ear = new THREE.Mesh(c.earMuff, c.earMat);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(sx, 0.0, 0.0);
    head.add(ear);
  }

  // Articulated arms + optional illuminated director signal wands
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.20, 0.13, 0);
  const laMesh = new THREE.Mesh(c.arm, jerseyMat);
  laMesh.position.y = -0.14;
  leftArm.add(laMesh);
  if (opts.withWands) {
    const wand = new THREE.Mesh(c.wand, c.wandMat);
    wand.position.y = -0.37;
    leftArm.add(wand);
  }
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.20, 0.13, 0);
  const raMesh = new THREE.Mesh(c.arm, jerseyMat);
  raMesh.position.y = -0.14;
  rightArm.add(raMesh);
  if (opts.withWands) {
    const wand = new THREE.Mesh(c.wand, c.wandMat);
    wand.position.y = -0.37;
    rightArm.add(wand);
  }
  torso.add(rightArm);

  if (opts.crouched) {
    leftArm.rotation.x = 0.72;
    rightArm.rotation.x = 0.65;
  }

  // Optional coiled JP-5 fuel hose on deck beside purple-shirt "grapes" crew
  if (opts.withHose) {
    const coil = new THREE.Mesh(c.hoseCoil, c.hoseMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.set(0.32, 0.032, -0.05);
    group.add(coil);
  }

  return { group, torso, head, leftArm, rightArm };
}

/** Build Nimitz/Ford-class Supercarrier (CVN-78) with angled deck, JBDs, island, radars & active crew */
export function buildAircraftCarrier(
  deckTex: THREE.CanvasTexture,
  hullTex: THREE.CanvasTexture,
  wakeTex: THREE.CanvasTexture,
  extras?: {
    deckBumpMap?: THREE.CanvasTexture;
    deckRoughnessMap?: THREE.CanvasTexture;
    safetyNetAlphaTex?: THREE.CanvasTexture;
    hullBumpMap?: THREE.CanvasTexture;
    hullRoughnessMap?: THREE.CanvasTexture;
    voronoiSteel?: {
      map: THREE.CanvasTexture;
      bumpMap: THREE.CanvasTexture;
      roughnessMap: THREE.CanvasTexture;
    };
  },
): CarrierRig {
  const group = new THREE.Group();
  const radars: THREE.Object3D[] = [];
  const jbds: THREE.Object3D[] = [];
  const ciwsTurrets: THREE.Object3D[] = [];
  const crewDirectors: CarrierRig['crewDirectors'] = [];
  const crouchCrew: CarrierRig['crouchCrew'] = [];
  const lookouts: CarrierRig['lookouts'] = [];
  const walkingCrew: CarrierRig['walkingCrew'] = [];
  const deckFloodLights: THREE.PointLight[] = [];

  // Calibrated matte PBR U.S. Navy Haze-Gray Steel (roughness 1.0 * map = ~0.62–0.79, non-plastic)
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x7b8896,
    map: hullTex,
    bumpMap: extras?.hullBumpMap,
    bumpScale: 0.098,
    roughnessMap: extras?.hullRoughnessMap,
    roughness: extras?.hullRoughnessMap ? 1.0 : 0.70,
    metalness: 0.16,
    envMapIntensity: 0.34,
  });
  addHullSurfCollar(group, 6.8, 60.0, -1.0);
  // Weathered matte gunmetal steel (masts, anchors, deck machinery)
  const darkSteelMat = new THREE.MeshPhysicalMaterial({
    color: 0x303c48,
    bumpMap: extras?.voronoiSteel?.bumpMap,
    bumpScale: 0.055,
    roughnessMap: extras?.voronoiSteel?.roughnessMap,
    roughness: extras?.voronoiSteel?.roughnessMap ? 0.96 : 0.70,
    metalness: 0.28,
    clearcoat: 0.0,
    envMapIntensity: 0.38,
  });
  const bootRedMat = new THREE.MeshStandardMaterial({
    color: 0x6b2422,
    roughness: 0.88,
    metalness: 0.06,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    map: deckTex,
    bumpMap: extras?.deckBumpMap,
    bumpScale: 0.14,
    roughnessMap: extras?.deckRoughnessMap,
    roughness: extras?.deckRoughnessMap ? 1.0 : 0.90,
    metalness: 0.08,
    envMapIntensity: 0.48,
  });
  const glassMat = createInteriorMappedGlassMaterial();
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.48,
    metalness: 0.2,
  });
  const fireRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.42,
    metalness: 0.25,
  });

  // 1. Lower red anti-fouling hull below waterline
  const lowerHullShape = new THREE.Shape();
  lowerHullShape.moveTo(-4.8, -28);
  lowerHullShape.lineTo(4.8, -28);
  lowerHullShape.lineTo(6.2, -14);
  lowerHullShape.lineTo(6.5, 16);
  lowerHullShape.lineTo(5.6, 26);
  lowerHullShape.lineTo(0, 30.2);
  lowerHullShape.lineTo(-5.6, 26);
  lowerHullShape.lineTo(-6.5, 16);
  lowerHullShape.lineTo(-6.2, -14);
  lowerHullShape.closePath();

  const lowerGeo = new THREE.ExtrudeGeometry(lowerHullShape, {
    depth: 2.2,
    bevelEnabled: false,
  });
  lowerGeo.rotateX(Math.PI / 2);
  lowerGeo.rotateY(Math.PI);
  const lowerHull = new THREE.Mesh(lowerGeo, bootRedMat);
  lowerHull.position.y = 0.35;
  group.add(lowerHull);

  // 2. Main steel hull flared up to the flight deck underside
  const upperHullShape = new THREE.Shape();
  upperHullShape.moveTo(-5.6, -28.6);
  upperHullShape.lineTo(5.6, -28.6);
  upperHullShape.lineTo(7.4, -14);
  upperHullShape.lineTo(7.8, 16);
  upperHullShape.lineTo(6.6, 26.5);
  upperHullShape.lineTo(0, 31.2);
  upperHullShape.lineTo(-6.6, 26.5);
  upperHullShape.lineTo(-7.8, 16);
  upperHullShape.lineTo(-7.4, -14);
  upperHullShape.closePath();

  const upperGeo = new THREE.ExtrudeGeometry(upperHullShape, {
    depth: 2.85,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.16,
    bevelSegments: 2,
  });
  upperGeo.rotateX(Math.PI / 2);
  upperGeo.rotateY(Math.PI);
  const upperHull = new THREE.Mesh(upperGeo, hullMat);
  upperHull.position.y = DECK_TOP_Y - 0.3;
  upperHull.castShadow = true;
  upperHull.receiveShadow = true;
  group.add(upperHull);

  // Waterline black boot-top stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.42, 48.0), darkSteelMat);
  stripe.position.set(0, 0.25, -1);
  group.add(stripe);

  // Recessed Hangar Bay Openings with subtle warm work-light glow along starboard hull
  const hangarMat = new THREE.MeshBasicMaterial({ color: 0x161f29 });
  const hangarGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.48 });
  for (const hz of [-12.5, -2.5, 11.5]) {
    const bay = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.85), hangarMat);
    bay.rotation.y = Math.PI / 2;
    bay.position.set(7.62, 1.65, hz);
    group.add(bay);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.28), hangarGlowMat);
    glow.rotation.y = Math.PI / 2;
    glow.position.set(7.64, 2.38, hz);
    group.add(glow);
  }

  // Painted Bow Hull Numbers "78" on Port & Starboard steel hull walls
  const side78Mat = new THREE.MeshBasicMaterial({
    map: makeBadgeTexture('78', '#7B8894', '#F8FAFC'),
    transparent: true,
    opacity: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const side78Port = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), side78Mat);
  side78Port.rotation.y = -Math.PI / 2;
  side78Port.position.set(-7.32, 1.95, -17.5);
  group.add(side78Port);
  const side78Stbd = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), side78Mat);
  side78Stbd.rotation.y = Math.PI / 2;
  side78Stbd.position.set(7.32, 1.95, -17.5);
  group.add(side78Stbd);

  // Twin heavy bow anchors tucked in hull hawsepipes
  for (const ax of [-5.8, 5.8]) {
    const hawse = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 0.65), darkSteelMat);
    hawse.position.set(ax, 2.35, -24.5);
    group.add(hawse);
    const fluke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.9), darkSteelMat);
    fluke.position.set(ax + Math.sign(ax) * 0.14, 1.85, -24.5);
    fluke.rotation.z = Math.sign(ax) * 0.16;
    group.add(fluke);
  }

  // White Cylindrical Lifeboat Raft Canisters mounted along hull sides
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xc2cbd4, roughness: 0.88, metalness: 0.04, envMapIntensity: 0.22 });
  for (const lz of [-20, -16, -7, 4, 19]) {
    const podL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.95, 8), whiteMat);
    podL.rotation.x = Math.PI / 2;
    podL.position.set(-7.82, 2.35, lz);
    group.add(podL);
    const podR = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.95, 8), whiteMat);
    podR.rotation.x = Math.PI / 2;
    podR.position.set(7.82, 2.35, lz);
    group.add(podR);
  }

  // 3. Iconic Angled Cantilevered Flight Deck (ExtrudeGeometry matching real supercarrier planform)
  const deckShape = new THREE.Shape();
  // Coordinates in 2D shape before rotating to XZ (+Y in shape maps to -Z bow after rotateX(-PI/2))
  deckShape.moveTo(-6.8, -28.8); // aft port stern corner
  deckShape.lineTo(7.8, -28.8); // aft starboard stern corner
  deckShape.lineTo(9.4, -12.0); // starboard elevator aft
  deckShape.lineTo(9.6, 12.5); // starboard island sponson
  deckShape.lineTo(8.4, 19.5); // starboard bow shoulder
  deckShape.lineTo(4.7, 31.2); // bow starboard corner
  deckShape.lineTo(-4.7, 31.2); // bow port corner
  deckShape.lineTo(-7.6, 21.0); // port bow flare
  deckShape.lineTo(-12.2, 8.2); // angled deck forward waist corner
  deckShape.lineTo(-11.4, -13.5); // angled deck port side mid
  deckShape.lineTo(-8.2, -23.0); // angled deck aft taper
  deckShape.closePath();

  const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  // Normalize UVs smoothly onto [0..1] for the procedural flight deck texture
  deckGeo.computeBoundingBox();
  const bb = deckGeo.boundingBox!;
  const posAttr = deckGeo.attributes.position;
  const uvAttr = deckGeo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const u = (px - bb.min.x) / (bb.max.x - bb.min.x);
    const v = (py - bb.min.y) / (bb.max.y - bb.min.y);
    uvAttr.setXY(i, u, v);
  }
  uvAttr.needsUpdate = true;

  deckGeo.rotateX(-Math.PI / 2);
  const flightDeck = new THREE.Mesh(deckGeo, [deckMat, darkSteelMat]);
  flightDeck.position.y = DECK_TOP_Y - 0.42 - 0.08;
  flightDeck.receiveShadow = true;
  flightDeck.castShadow = true;
  group.add(flightDeck);

  // Subtle sponson support trusses beneath angled port overhang
  for (let i = 0; i < 6; i++) {
    const sz = -12 + i * 5.2;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 0.45), darkSteelMat);
    strut.position.set(-8.9, DECK_TOP_Y - 0.9, sz);
    strut.rotation.z = 0.36;
    group.add(strut);
  }

  // 4. Deck-edge Aircraft Elevators (3 starboard, 1 port aft)
  const elevCoords: [number, number][] = [
    [9.3, -10.0],
    [9.5, 0.5],
    [9.2, 16.5],
    [-8.6, 17.8],
  ];
  for (const [ex, ez] of elevCoords) {
    const elev = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.32, 4.6), darkSteelMat);
    elev.position.set(ex, DECK_TOP_Y - 0.16, ez);
    group.add(elev);
  }

  // 4b. Four Steel Advanced Arresting Gear (AAG) Cross-Deck Pendant Wires stretched across angled landing zone
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 });
  for (let wi = 0; wi < 4; wi++) {
    const wz = 14.5 + wi * 2.55;
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 10.6, 6), wireMat);
    wire.rotation.z = Math.PI / 2;
    wire.rotation.y = 0.19;
    wire.position.set(-2.3 - wi * 0.45, DECK_TOP_Y + 0.045, wz);
    group.add(wire);
  }

  // 5. Optical Landing System ("Meatball") on port sponson
  const olsBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.6), darkSteelMat);
  olsBase.position.set(-11.4, DECK_TOP_Y + 0.35, 11.5);
  group.add(olsBase);
  const olsHood = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.36, 0.48), darkSteelMat);
  olsHood.position.set(-11.4, DECK_TOP_Y + 0.82, 11.72);
  group.add(olsHood);
  const olsLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.25, 0.25),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 2.6,
      toneMapped: false,
    }),
  );
  olsLight.position.set(-11.4, DECK_TOP_Y + 0.55, 11.8);
  group.add(olsLight);

  // 5b. Perimeter Safety Catwalk Railings + Alpha-Masked Perforated Diamond Safety Nets
  const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.5 });
  const netMat = extras?.safetyNetAlphaTex
    ? new THREE.MeshStandardMaterial({
        color: 0x475569,
        alphaMap: extras.safetyNetAlphaTex,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        roughness: 0.55,
        metalness: 0.5,
      })
    : railMat;

  const stbdCatwalk = new THREE.Mesh(new THREE.PlaneGeometry(42, 0.85), netMat);
  stbdCatwalk.rotation.y = Math.PI / 2;
  stbdCatwalk.position.set(9.15, DECK_TOP_Y + 0.38, 1.5);
  group.add(stbdCatwalk);

  const aftCatwalk = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 0.85), netMat);
  aftCatwalk.position.set(0.4, DECK_TOP_Y + 0.38, 28.65);
  group.add(aftCatwalk);

  const portOutNet = new THREE.Mesh(new THREE.PlaneGeometry(22, 0.72), netMat);
  portOutNet.rotation.y = Math.PI / 2;
  portOutNet.position.set(-11.55, DECK_TOP_Y + 0.14, 2.5);
  portOutNet.rotation.z = -0.35;
  group.add(portOutNet);

  // 5c. 2 Iconic White Phalanx CIWS Gatling Radar Turrets on Sponsons
  const ciwsSpots: [number, number, number][] = [
    [-6.6, DECK_TOP_Y - 0.55, -24.5], // Port Bow sponson
    [8.6, DECK_TOP_Y - 0.55, 24.5],   // Starboard Stern sponson
  ];
  for (const [cx, cy, cz] of ciwsSpots) {
    const sponson = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 2.2), hullMat);
    sponson.position.set(cx, cy - 0.35, cz);
    group.add(sponson);

    const turret = new THREE.Group();
    turret.position.set(cx, cy + 0.15, cz);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.64, 0.55, 10), darkSteelMat);
    base.position.y = 0.25;
    const domeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.92, 10), whiteMat);
    domeBody.position.y = 0.92;
    const domeTop = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), whiteMat);
    domeTop.position.y = 1.38;
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 8), darkSteelMat);
    gun.rotation.x = Math.PI / 2 - 0.35;
    gun.position.set(0, 0.85, -0.62);
    turret.add(base, domeBody, domeTop, gun);
    group.add(turret);
    ciwsTurrets.push(turret);
  }

  // 5d. Sea Sparrow / RAM Missile Defense Launcher Pods on opposite sponsons
  const ramMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.48, metalness: 0.35 });
  for (const [rx, rz, ryaw] of [
    [6.6, -24.2, -0.35],
    [-8.6, 22.8, 2.5],
  ] as [number, number, number][]) {
    const ram = new THREE.Group();
    ram.position.set(rx, DECK_TOP_Y - 0.25, rz);
    ram.rotation.y = ryaw;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.7, 8), darkSteelMat);
    ped.position.y = 0.2;
    const pod = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 1.55), ramMat);
    pod.position.set(0, 0.85, -0.1);
    pod.rotation.x = 0.32;
    ram.add(ped, pod);
    group.add(ram);
  }

  // 6. Four hinged Jet Blast Deflectors (JBDs) with Voronoi Steel Fracture armor plating (heat-crazed forged steel!)
  const jbdArmorMat = new THREE.MeshPhysicalMaterial({
    color: 0x7e8894,
    map: extras?.voronoiSteel?.map,
    bumpMap: extras?.voronoiSteel?.bumpMap,
    bumpScale: 0.14,
    roughnessMap: extras?.voronoiSteel?.roughnessMap,
    roughness: 0.92,
    metalness: 0.44,
    clearcoat: 0.0,
    envMapIntensity: 0.48,
  });
  const jbdPositions: { x: number; z: number; yaw: number }[] = [
    { x: -3.2, z: -19.2, yaw: 0 },
    { x: 2.2, z: -17.6, yaw: 0 },
    { x: -5.0, z: -5.8, yaw: 0.24 },
    { x: -6.6, z: 7.4, yaw: 0.34 },
  ];
  for (const jp of jbdPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(jp.x, DECK_TOP_Y + 0.03, jp.z);
    pivot.rotation.y = jp.yaw;
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 0.1, 1.85),
      jbdArmorMat,
    );
    panel.position.set(0, 0.04, 0.92);
    const hazard = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.12, 0.2), yellowMat);
    hazard.position.set(0, 0.04, 1.8);
    pivot.add(panel, hazard);
    group.add(pivot);
    jbds.push(pivot);
  }

  // 7. Starboard Island Superstructure (iconic multi-tier carrier command tower)
  const island = new THREE.Group();
  island.position.set(7.2, DECK_TOP_Y, 10.2);

  const lowerTier = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.2, 8.8), hullMat);
  lowerTier.position.y = 1.6;
  lowerTier.castShadow = true;
  lowerTier.receiveShadow = true;
  island.add(lowerTier);

  const midTier = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.5, 6.2), hullMat);
  midTier.position.set(0, 4.45, -0.4);
  midTier.castShadow = true;
  island.add(midTier);

  // Bridge observation deck & dark wrap-around windows
  const bridgeTier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 4.2), hullMat);
  bridgeTier.position.set(-0.2, 6.3, -1.0);
  bridgeTier.castShadow = true;
  island.add(bridgeTier);

  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.58, 4.0), glassMat);
  bridgeGlass.position.set(-0.2, 6.38, -1.0);
  island.add(bridgeGlass);
  const bridgeBrow = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.18, 4.38), darkSteelMat);
  bridgeBrow.position.set(-0.2, 6.96, -1.0);
  island.add(bridgeBrow);

  // Pri-Fly overhang facing the flight deck
  const priFly = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 2.6), hullMat);
  priFly.position.set(-1.35, 5.15, 0.6);
  island.add(priFly);
  const priFlyGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 2.4), glassMat);
  priFlyGlass.position.set(-2.06, 5.18, 0.6);
  island.add(priFlyGlass);
  const priFlyCap = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.14, 2.74), darkSteelMat);
  priFlyCap.position.set(-1.35, 5.64, 0.6);
  island.add(priFlyCap);

  // Island hull number "78" painted on deck-facing wall (weathered off-white)
  const badge78 = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 1.5),
    new THREE.MeshBasicMaterial({ map: makeBadgeTexture('78', '#52606D', '#DCE3EA') }),
  );
  badge78.rotation.y = -Math.PI / 2;
  badge78.position.set(-1.48, 2.4, -0.6);
  island.add(badge78);

  // Integrated main radar mast & phased-array panels
  const mastBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.9, 4.2, 6), hullMat);
  mastBase.position.set(0.1, 8.8, -0.8);
  mastBase.castShadow = true;
  island.add(mastBase);

  const crossYard = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 0.18), darkSteelMat);
  crossYard.position.set(0.1, 9.6, -0.8);
  island.add(crossYard);

  // Lattice cross-bracing struts & secondary yardarm for authentic carrier mast silhouette
  const crossYardLow = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.11, 0.14), darkSteelMat);
  crossYardLow.position.set(0.1, 8.65, -0.8);
  island.add(crossYardLow);
  for (const s of [-1, 1]) {
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), darkSteelMat);
    brace.position.set(0.1 + s * 0.72, 9.05, -0.8);
    brace.rotation.z = s * 0.42;
    island.add(brace);
  }
  const tacanDome = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.72, 10), whiteMat);
  tacanDome.position.set(1.45, 9.95, -0.8);
  island.add(tacanDome);

  // Thin naval rigging / guy-wire cables running from main mast & yardarms to island deckhouse (1 draw call)
  const rigPts = [
    0.1, 13.8, -0.8, -1.3, 6.2, -3.1,
    0.1, 13.8, -0.8, 1.3, 6.2, -3.1,
    0.1, 13.8, -0.8, -1.2, 6.2, 2.4,
    0.1, 13.8, -0.8, 1.2, 6.2, 2.4,
    -1.65, 9.6, -0.8, -1.35, 6.2, -0.8,
    1.85, 9.6, -0.8, 1.35, 6.2, -0.8,
  ];
  const rigGeo = new THREE.BufferGeometry();
  rigGeo.setAttribute('position', new THREE.Float32BufferAttribute(rigPts, 3));
  island.add(new THREE.LineSegments(rigGeo, new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.7 })));

  // Instanced white cylindrical life-raft canisters along carrier port & starboard catwalk edges (1 draw call)
  const raftCoords: [number, number, number][] = [
    [-7.1, 3.05, -16], [-7.1, 3.05, -14.8], [-8.9, 3.05, 6], [-8.9, 3.05, 7.2],
    [-8.1, 3.05, 16], [-8.1, 3.05, 17.2], [7.3, 3.05, -14], [7.3, 3.05, -12.8],
    [7.4, 3.05, 8], [7.4, 3.05, 9.2], [6.9, 3.05, 18], [6.9, 3.05, 19.2],
  ];
  const raftGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.62, 8);
  raftGeo.rotateX(Math.PI / 2);
  const raftMesh = new THREE.InstancedMesh(raftGeo, whiteMat, raftCoords.length);
  const _raftMat4 = new THREE.Matrix4();
  raftCoords.forEach(([rx, ry, rz], idx) => {
    _raftMat4.makeTranslation(rx, ry, rz);
    raftMesh.setMatrixAt(idx, _raftMat4);
  });
  raftMesh.instanceMatrix.needsUpdate = true;
  group.add(raftMesh);

  // Night-ops deck floodlights (dim in daylight, bright crisp illumination in Night Ops!)
  for (const [fx, fz] of [[-1.6, -2.0], [-1.6, 2.2]] as [number, number][]) {
    const fl = new THREE.PointLight(0xeef6ff, 0, 28, 1.5);
    fl.position.set(fx, 5.4, fz);
    island.add(fl);
    deckFloodLights.push(fl);
  }

  // Octagonal AESA Dual-Band Radar Panels (Ford-class CVN-78 signature)
  const arrayMat = new THREE.MeshStandardMaterial({ color: 0x3b4855, roughness: 0.42, metalness: 0.58 });
  const spyFront = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.16, 8), arrayMat);
  spyFront.rotation.x = Math.PI / 2;
  spyFront.rotation.z = Math.PI / 8;
  spyFront.position.set(0, 4.3, -3.55);
  island.add(spyFront);
  const spySide = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.16, 8), arrayMat);
  spySide.rotation.z = Math.PI / 2;
  spySide.rotation.x = Math.PI / 8;
  spySide.position.set(-1.32, 4.3, -1.55);
  island.add(spySide);
  const spyAft = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.16, 8), arrayMat);
  spyAft.rotation.x = Math.PI / 2;
  spyAft.rotation.z = Math.PI / 8;
  spyAft.position.set(0, 4.15, 2.75);
  island.add(spyAft);

  // Rotating Radar Dishes
  const radarMain = new THREE.Group();
  radarMain.position.set(0.1, 11.1, -0.8);
  const bar1 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.24, 0.35), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.4 }));
  radarMain.add(bar1);
  island.add(radarMain);
  radars.push(radarMain);

  const radarAux = new THREE.Group();
  radarAux.position.set(0.1, 8.3, 1.8);
  const bar2 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 0.28), darkSteelMat);
  radarAux.add(bar2);
  island.add(radarAux);
  radars.push(radarAux);

  // Top spire & rotating aviation beacon
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 3.6, 6), darkSteelMat);
  spire.position.set(0.1, 12.6, -0.8);
  island.add(spire);
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfda4af,
      emissive: new THREE.Color(0xf43f5e),
      emissiveIntensity: 3.1,
      toneMapped: false,
    }),
  );
  beacon.position.set(0.1, 14.4, -0.8);
  island.add(beacon);

  // Port/Starboard HDR navigation lights (selective bloom triggers!)
  const greenNav = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 6, 6),
    new THREE.MeshStandardMaterial({
      color: 0x86efac,
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 2.6,
      toneMapped: false,
    }),
  );
  greenNav.position.set(1.5, 6.9, -2.5);
  island.add(greenNav);
  const redNav = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 6, 6),
    new THREE.MeshStandardMaterial({
      color: 0xfca5a5,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 2.6,
      toneMapped: false,
    }),
  );
  redNav.position.set(-1.9, 6.9, -2.5);
  island.add(redNav);

  // Twin white SATCOM radome spheres perched on island deckhouse
  for (const [sx, sy, sz, sr] of [
    [0.95, 7.32, 0.8, 0.56],
    [-0.92, 7.22, 1.55, 0.46],
  ] as [number, number, number, number][]) {
    const radome = new THREE.Mesh(new THREE.SphereGeometry(sr, 12, 10), whiteMat);
    radome.position.set(sx, sy, sz);
    island.add(radome);
  }

  // Fluttering Naval Ensign / Pennant Flag mounted on the island yardarm
  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 128;
  flagCanvas.height = 64;
  const flctx = flagCanvas.getContext('2d')!;
  flctx.fillStyle = '#B91C1C';
  flctx.fillRect(0, 0, 128, 64);
  flctx.fillStyle = '#F8FAFC';
  for (let i = 1; i < 7; i += 2) {
    flctx.fillRect(0, (i * 64) / 7, 128, 64 / 7);
  }
  flctx.fillStyle = '#1E3A8A';
  flctx.fillRect(0, 0, 56, 35);
  const flagTex = new THREE.CanvasTexture(flagCanvas);
  flagTex.colorSpace = THREE.SRGBColorSpace;
  const flagGeo = new THREE.PlaneGeometry(2.1, 1.05, 8, 2);
  flagGeo.translate(1.05, 0, 0);
  const flagMesh = new THREE.Mesh(
    flagGeo,
    new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.72 }),
  );
  flagMesh.position.set(0.1, 10.6, 0.1);
  flagMesh.rotation.y = Math.PI / 2;
  island.add(flagMesh);

  group.add(island);

  // 8. Active Deck Support Vehicles: Sculpted P-25 Crash/Fire Truck, Mobile Crane, 2 Open-Cab Tow Tractors
  const fireTruck = new THREE.Group();
  const ftTireMat = new THREE.MeshStandardMaterial({ color: 0x15191f, roughness: 0.92, metalness: 0.04 });
  const ftBodyShape = new THREE.Shape();
  ftBodyShape.moveTo(-1.62, 0.28);
  ftBodyShape.lineTo(1.58, 0.28);
  ftBodyShape.lineTo(1.62, 1.18); // rear equipment bay
  ftBodyShape.lineTo(-0.36, 1.24);
  ftBodyShape.lineTo(-0.56, 1.62); // angled crash-cab roofline
  ftBodyShape.lineTo(-1.26, 1.56);
  ftBodyShape.lineTo(-1.66, 0.88); // sloped panoramic cab nose!
  ftBodyShape.closePath();
  const ftBodyGeo = new THREE.ExtrudeGeometry(ftBodyShape, {
    depth: 1.44,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  ftBodyGeo.rotateY(-Math.PI / 2);
  ftBodyGeo.translate(0.72, 0, 0);
  const ftBody = new THREE.Mesh(ftBodyGeo, fireRedMat);
  ftBody.castShadow = true;
  fireTruck.add(ftBody);

  const ftStripe = new THREE.Mesh(new THREE.BoxGeometry(1.60, 0.14, 3.04), yellowMat);
  ftStripe.position.set(0, 0.62, 0.02);
  fireTruck.add(ftStripe);

  // Sloped wrap-around dark glass cab windshield
  const ftGlass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.44, 0.68), glassMat);
  ftGlass.position.set(0, 1.24, -1.32);
  ftGlass.rotation.x = 0.56;
  fireTruck.add(ftGlass);

  // Side recessed metallic equipment bay louvers / roll-up shutters (both flanks)
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.48, metalness: 0.62 });
  for (const s of [-1, 1]) {
    for (const sz of [0.05, 0.92]) {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.68), shutterMat);
      bay.position.set(s * 0.78, 0.84, sz);
      fireTruck.add(bay);
    }
  }
  // Articulated roof water-cannon turret + front bumper monitor + rear hose reel
  const ftTurretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.3, 8), darkSteelMat);
  ftTurretBase.position.set(0, 1.66, -0.22);
  const ftCannon = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.95, 8), whiteMat);
  ftCannon.rotation.x = Math.PI / 2 - 0.25;
  ftCannon.position.set(0, 1.84, -0.64);
  const ftBumperNoz = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.45, 6), whiteMat);
  ftBumperNoz.rotation.x = Math.PI / 2;
  ftBumperNoz.position.set(0, 0.56, -1.82);
  const ftReel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.72, 10), darkSteelMat);
  ftReel.rotation.z = Math.PI / 2;
  ftReel.position.set(0, 1.32, 1.12);
  // HDR Bloom Amber Emergency Lightbar
  const ftLight = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.14, 0.24),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 2.5,
      toneMapped: false,
    }),
  );
  ftLight.position.set(0, 1.68, -0.84);
  fireTruck.add(ftTurretBase, ftCannon, ftBumperNoz, ftReel, ftLight);
  const ftWheelGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.26, 12);
  ftWheelGeo.rotateZ(Math.PI / 2);
  const ftRimGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.275, 8);
  ftRimGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.82, -1.02],
    [0.82, -1.02],
    [-0.82, 0.98],
    [0.82, 0.98],
  ] as [number, number][]) {
    const w = new THREE.Mesh(ftWheelGeo, ftTireMat);
    w.position.set(wx, 0.29, wz);
    const rim = new THREE.Mesh(ftRimGeo, shutterMat);
    rim.position.set(wx, 0.29, wz);
    fireTruck.add(w, rim);
  }
  fireTruck.position.set(4.4, DECK_TOP_Y, 3.6);
  fireTruck.rotation.y = 0.14;
  group.add(fireTruck);

  // Articulated 2-Bone IK Mobile Deck Knuckle-Boom Crane (real Law-of-Cosines IK target tracking!)
  const craneBase = new THREE.Group();
  craneBase.position.set(6.8, DECK_TOP_Y, 1.2);
  const cbMesh = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.9, 1.95), yellowMat);
  cbMesh.position.y = 0.45;
  cbMesh.castShadow = true;
  craneBase.add(cbMesh);

  const craneArm = new THREE.Group(); // baseYaw turntable
  craneArm.position.set(0, 0.98, 0);
  const turretDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.42, 10), darkSteelMat);
  turretDrum.position.y = 0.12;
  craneArm.add(turretDrum);

  const upperLen = 2.6;
  const foreLen = 2.25;
  const shoulder = new THREE.Group();
  shoulder.position.set(0, 0.34, 0);
  const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, upperLen, 0.36), yellowMat);
  upperBeam.position.y = upperLen * 0.5;
  upperBeam.castShadow = true;
  const pistonCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, upperLen * 0.65, 8), darkSteelMat);
  pistonCyl.position.set(0, upperLen * 0.38, -0.24);
  shoulder.add(upperBeam, pistonCyl);

  const elbow = new THREE.Group();
  elbow.position.set(0, upperLen, 0);
  const jointPin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.46, 8), darkSteelMat);
  jointPin.rotation.z = Math.PI / 2;
  elbow.add(jointPin);
  const foreBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, foreLen, 0.28), yellowMat);
  foreBeam.position.y = foreLen * 0.5;
  foreBeam.castShadow = true;
  elbow.add(foreBeam);

  const hook = new THREE.Group();
  hook.position.set(0, foreLen, 0);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.35, 6), darkSteelMat);
  cable.position.y = -0.68;
  const loadBlock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.42), darkSteelMat);
  loadBlock.position.y = -1.42;
  hook.add(cable, loadBlock);
  elbow.add(hook);

  shoulder.add(elbow);
  craneArm.add(shoulder);
  craneBase.add(craneArm);
  group.add(craneBase);

  // 2 Tow tractors cruising on deck tracks (Tractor #1 pulls an ammo/fuel cart!)
  const tow1 = makeTowTractor(yellowMat, darkSteelMat);
  const ammoCart = new THREE.Group();
  const cartBed = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 1.55), yellowMat);
  cartBed.position.set(0, 0.3, 2.15);
  ammoCart.add(cartBed);
  const cartMissile = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.4, 8), whiteMat);
  cartMissile.rotation.x = Math.PI / 2;
  cartMissile.position.set(-0.18, 0.56, 2.15);
  ammoCart.add(cartMissile);
  const cartMissile2 = cartMissile.clone();
  cartMissile2.position.x = 0.18;
  ammoCart.add(cartMissile2);
  tow1.add(ammoCart);
  group.add(tow1);

  const tow2 = makeTowTractor(yellowMat, darkSteelMat);
  group.add(tow2);

  // Single tidy Ordnance Staging Pallet beside Island Base (keeps flight deck uncluttered!)
  const ordMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.45 });
  const bombYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  for (const [ox, oz] of [
    [5.8, 15.6],
  ] as [number, number][]) {
    const pallet = new THREE.Group();
    pallet.position.set(ox, DECK_TOP_Y, oz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 1.9), darkSteelMat);
    base.position.y = 0.08;
    pallet.add(base);
    for (const bx of [-0.28, 0.28]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 8), ordMat);
      m.rotation.x = Math.PI / 2;
      m.position.set(bx, 0.3, 0);
      pallet.add(m);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.16, 8), bombYellowMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(bx, 0.3, -0.45);
      pallet.add(band);
    }
    group.add(pallet);
  }

  // 9. Authentic U.S. Navy "Rainbow" Flight-Deck Crew (true human-to-jet scale, full PPE, strict clearance!)
  const crewSpots: {
    x: number;
    z: number;
    yaw: number;
    hex: number;
    wands?: boolean;
    crouched?: boolean;
    withHose?: boolean;
    catapultIndex?: number;
  }[] = [
    // Yellow — Aircraft directors/shooters guiding jets with illuminated wands
    { x: -0.1, z: -23.6, yaw: -1.35, hex: 0xfacc15, wands: true, catapultIndex: 0 },
    { x: 4.35, z: -21.8, yaw: -1.35, hex: 0xfacc15, wands: true, catapultIndex: 1 },
    { x: -8.1, z: -10.8, yaw: -0.95, hex: 0xfacc15, wands: true, catapultIndex: 2 },
    // Green — Catapult, arresting-gear & maintenance crews crouched checking gear/hookups
    { x: -0.15, z: -20.5, yaw: -1.1, hex: 0x22c55e, crouched: true },
    { x: -3.85, z: -6.9, yaw: -0.9, hex: 0x22c55e, crouched: true },
    { x: 5.05, z: 5.1, yaw: -0.5, hex: 0x22c55e },
    // Blue — Plane handlers & chock/chain crews securing parked Growler & Hawkeye
    { x: -3.45, z: 19.6, yaw: -1.2, hex: 0x2563eb, crouched: true },
    { x: 1.45, z: 17.8, yaw: 1.1, hex: 0x2563eb, crouched: true },
    // Purple — Fuel ("grapes") crews with JP-5 fuel hose reels beside parked aprons
    { x: 6.3, z: -13.2, yaw: -1.2, hex: 0xa855f7, withHose: true },
    { x: 2.35, z: 13.0, yaw: 0.5, hex: 0xa855f7, withHose: true },
    // Red — Ordnance crew staging weapons beside pallet
    { x: 4.85, z: 15.6, yaw: 1.4, hex: 0xef4444 },
    // White — Safety officers observing from foul lines
    { x: 0.0, z: -14.6, yaw: 0.15, hex: 0xf8fafc },
    { x: 2.6, z: 21.8, yaw: -0.45, hex: 0xf8fafc },
  ];
  for (let i = 0; i < crewSpots.length; i++) {
    const cs = crewSpots[i];
    const fig = makeDeckCrewFigure(cs.hex, {
      withWands: Boolean(cs.wands),
      crouched: Boolean(cs.crouched),
      withHose: Boolean(cs.withHose),
    });
    fig.group.position.set(cs.x, DECK_TOP_Y, cs.z);
    fig.group.rotation.y = cs.yaw;
    group.add(fig.group);
    if (cs.wands) {
      crewDirectors.push({
        group: fig.group,
        leftArm: fig.leftArm,
        rightArm: fig.rightArm,
        phase: i * 1.3,
        baseX: cs.x,
        baseZ: cs.z,
        baseYaw: cs.yaw,
        catapultIndex: cs.catapultIndex,
      });
    } else if (cs.crouched) {
      crouchCrew.push({
        group: fig.group,
        torso: fig.torso,
        phase: i * 0.9,
      });
    } else if (cs.hex === 0xf8fafc) {
      lookouts.push({ head: fig.head, phase: i * 1.7 });
    }
  }

  // 2 Actively Walking Deck Inspectors patrolling strictly open walkway lanes
  const walkerSpecs: { hex: number; axis: 'z' | 'x'; fixed: number; min: number; max: number; phase: number }[] = [
    { hex: 0xf8fafc, axis: 'z', fixed: 3.4, min: -4.5, max: 3.0, phase: 0 },
    { hex: 0xef4444, axis: 'z', fixed: 4.1, min: 7.5, max: 14.2, phase: 2.1 },
  ];
  for (const ws of walkerSpecs) {
    const wfig = makeDeckCrewFigure(ws.hex);
    wfig.group.position.set(ws.fixed, DECK_TOP_Y, ws.min);
    group.add(wfig.group);
    walkingCrew.push({
      group: wfig.group,
      leftArm: wfig.leftArm,
      rightArm: wfig.rightArm,
      phase: ws.phase,
      axis: ws.axis,
      fixed: ws.fixed,
      min: ws.min,
      max: ws.max,
    });
  }

  // Crisp V-Kelvin Wake trailing behind carrier stern (+Z)
  const wakeMesh = makeShipWake(wakeTex, 22.5, 74, 65, 0.80);
  group.add(wakeMesh);

  return {
    group,
    radars,
    beacon,
    jbds,
    ciwsTurrets,
    flagMesh,
    towTractors: [
      { mesh: tow1, phase: 0, track: 'starboard' },
      { mesh: tow2, phase: Math.PI, track: 'aft' },
    ],
    walkingCrew,
    craneArm,
    ikCrane: {
      baseYaw: craneArm,
      shoulder,
      elbow,
      hook,
      upperLen,
      foreLen,
    },
    crewDirectors,
    crouchCrew,
    lookouts,
    deckFloodLights,
    wakeMesh,
  };
}

/** Build sleek composite twin-tail carrier Fighter Jet (delegates to museum-grade F/A-18E/F-35C builder) */
export function buildFighterJet(
  accentHex: number,
  isInteractive = true,
  liveryTex?: THREE.CanvasTexture,
  bumpTex?: THREE.CanvasTexture,
): FighterJetRig {
  return buildRealisticFighterJet(accentHex, isInteractive, liveryTex, bumpTex);
}

/** Build Naval MH-60R Seahawk ASW Helicopter (delegates to realistic builder) */
export function buildSeahawkHelicopter(accentHex = 0x64748b, isInteractive = false): HelicopterRig {
  return buildRealisticSeahawk(accentHex, isInteractive);
}

/** Build vertical-launch SM-6 / Tomahawk Destroyer Missile (delegates to realistic multi-stage builder) */
export function buildMissile(accentHex: number, isInteractive = true): MissileRig {
  return buildRealisticMissile(accentHex, isInteractive);
}

/** Build accompanying Guided-Missile Destroyer (Arleigh Burke-class Flight III with SPY-6, Mk 41 VLS, CIWS & Harpoons) */
export function buildDestroyer(
  hullTex: THREE.CanvasTexture,
  wakeTex: THREE.CanvasTexture,
  vlsTex?: THREE.CanvasTexture,
  hullRelief?: { bumpMap?: THREE.CanvasTexture; roughnessMap?: THREE.CanvasTexture },
  voronoiSteel?: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture },
): DestroyerRig {
  const group = new THREE.Group();
  const ciwsTurrets: THREE.Object3D[] = [];
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x7b8896,
    map: hullTex,
    bumpMap: hullRelief?.bumpMap,
    bumpScale: 0.095,
    roughnessMap: hullRelief?.roughnessMap,
    roughness: hullRelief?.roughnessMap ? 1.0 : 0.70,
    metalness: 0.16,
    envMapIntensity: 0.34,
  });
  addHullSurfCollar(group, 2.75, 25.0, -0.4);
  const darkMat = new THREE.MeshPhysicalMaterial({
    color: 0x28333f,
    bumpMap: voronoiSteel?.bumpMap,
    bumpScale: 0.055,
    roughnessMap: voronoiSteel?.roughnessMap,
    roughness: voronoiSteel?.roughnessMap ? 0.96 : 0.70,
    metalness: 0.28,
    clearcoat: 0.0,
    envMapIntensity: 0.38,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x6b2422, roughness: 0.9, metalness: 0.06, envMapIntensity: 0.22 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xc2cbd4, roughness: 0.88, metalness: 0.04, envMapIntensity: 0.22 });
  const spyMat = new THREE.MeshPhysicalMaterial({ color: 0x384552, roughness: 0.76, metalness: 0.20, clearcoat: 0.0, envMapIntensity: 0.34 });
  const glassMat = createInteriorMappedGlassMaterial();

  // Streamlined Hull with subtle Flight III flared transom
  const shape = new THREE.Shape();
  shape.moveTo(-2.22, -11.6);
  shape.lineTo(2.22, -11.6);
  shape.lineTo(2.6, -2.0);
  shape.lineTo(2.26, 6.5);
  shape.lineTo(0, 13.2);
  shape.lineTo(-2.26, 6.5);
  shape.lineTo(-2.6, -2.0);
  shape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.55, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.16, bevelSegments: 2 });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.rotateY(Math.PI);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 1.64;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Narrower lower waterline hull tier creating a true flared clipper bow & hull tumblehome
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-1.82, -11.4);
  lowerShape.lineTo(1.82, -11.4);
  lowerShape.lineTo(2.12, -2.0);
  lowerShape.lineTo(1.74, 6.2);
  lowerShape.lineTo(0, 11.4);
  lowerShape.lineTo(-1.74, 6.2);
  lowerShape.lineTo(-2.12, -2.0);
  lowerShape.closePath();
  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, { depth: 0.92, bevelEnabled: false });
  lowerGeo.rotateX(Math.PI / 2);
  lowerGeo.rotateY(Math.PI);
  const lower = new THREE.Mesh(lowerGeo, bootMat);
  lower.position.y = 0.34;
  group.add(lower);

  // Painted Bow Hull Numbers "104" on Port & Starboard steel flanks
  const badge104Mat = new THREE.MeshBasicMaterial({
    map: makeBadgeTexture('104', '#7B8894', '#DCE3EA'),
    transparent: true,
    opacity: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), badge104Mat);
    b.rotation.y = s * (Math.PI / 2 - 0.18);
    b.position.set(s * 1.98, 1.05, -8.8);
    group.add(b);
  }

  // Faceted Stealth Mk 45 5-inch Gun Turret (animates gentle sweep!)
  const gunTurret = new THREE.Group();
  gunTurret.position.set(0, 1.78, -8.1);
  const turretHouse = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.72, 0.76, 6), hullMat);
  turretHouse.position.y = 0.36;
  turretHouse.rotation.y = Math.PI / 6;
  turretHouse.castShadow = true;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 2.35, 8), darkMat);
  barrel.rotation.x = Math.PI / 2 - 0.14;
  barrel.position.set(0, 0.44, -1.48);
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.22, 8), darkMat);
  muzzle.rotation.x = Math.PI / 2 - 0.14;
  muzzle.position.set(0, 0.58, -2.55);
  gunTurret.add(turretHouse, barrel, muzzle);
  group.add(gunTurret);

  // Authentic 32-Cell Forward Mk 41 VLS Armored Steel Hatch Grid (named recessed socket!)
  const vlsMat = vlsTex
    ? new THREE.MeshStandardMaterial({ map: vlsTex, roughness: 0.52, metalness: 0.55 })
    : darkMat;
  const vlsFwd = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 2.65), vlsMat);
  vlsFwd.name = 'vlsCell_destroyer_fwd';
  vlsFwd.position.set(0, 1.72, -5.2);
  group.add(vlsFwd);

  // Flush Midship Aft Mk 41 VLS Hatch Grid atop deckhouse between funnels (keeps aft helipad 100% open!)
  const vlsAft = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 1.35), vlsMat);
  vlsAft.name = 'vlsCell_destroyer_aft';
  vlsAft.position.set(0, 3.69, 2.45);
  group.add(vlsAft);

  // Sloped Flight III Superstructure, Starboard Cooling Enclosure & Bridge
  const superBase = new THREE.Mesh(new THREE.BoxGeometry(3.45, 2.08, 7.8), hullMat);
  superBase.position.set(0, 2.65, -0.7);
  superBase.castShadow = true;
  superBase.receiveShadow = true;
  group.add(superBase);

  // Flight III signature enlarged starboard cooling & power deckhouse block
  const coolBlock = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.4, 3.6), hullMat);
  coolBlock.position.set(1.58, 2.36, 2.5);
  coolBlock.castShadow = true;
  group.add(coolBlock);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.38, 3.15), hullMat);
  bridge.position.set(0, 4.34, -2.1);
  bridge.castShadow = true;
  group.add(bridge);

  const win = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.42, 2.25), glassMat);
  win.position.set(0, 4.46, -2.5);
  group.add(win);

  // 4 Large Octagonal AN/SPY-6(V)1 Phased-Array Radar Panels (distinctive Flight III identifier!)
  const spyCoords: [number, number, number, number][] = [
    [-1.08, 3.45, -3.72, -0.25],
    [1.08, 3.45, -3.72, 0.25],
    [-1.72, 3.35, -1.65, -Math.PI / 2],
    [1.72, 3.35, -1.65, Math.PI / 2],
  ];
  for (const [sx, sy, sz, syaw] of spyCoords) {
    const panel = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.14, 8), spyMat);
    panel.rotation.x = Math.PI / 2;
    panel.rotation.z = Math.PI / 8;
    panel.rotation.y = syaw;
    panel.position.set(sx, sy, sz);
    group.add(panel);
  }

  // SLQ-32 ECM side wing pods beside the bridge
  for (const sx of [-1.85, 1.85]) {
    const ecm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.52, 1.1), darkMat);
    ecm.position.set(sx, 4.0, -1.6);
    group.add(ecm);
  }

  // Twin Angled Gas-Turbine Funnels with soot exhaust caps (centerline [0, 3.72, 2.45] stays open for midship missile!)
  for (const zf of [0.85, 4.05]) {
    const funnel = new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.65, 1.55), hullMat);
    funnel.position.set(0, 4.08, zf);
    funnel.rotation.x = 0.12;
    funnel.castShadow = true;
    group.add(funnel);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.28, 1.18), darkMat);
    cap.position.set(0, 4.92, zf + 0.1);
    cap.rotation.x = 0.12;
    group.add(cap);
    // Subtle dark soot ring around exhaust stack lip
    const sootBand = new THREE.Mesh(
      new THREE.BoxGeometry(1.82, 0.32, 1.58),
      new THREE.MeshStandardMaterial({ color: 0x181e26, roughness: 0.96, metalness: 0.04 }),
    );
    sootBand.position.set(0, 4.62, zf + 0.06);
    sootBand.rotation.x = 0.12;
    group.add(sootBand);
  }

  // Midship Angled Harpoon Anti-Ship Missile Canister Racks on port/starboard sides
  for (const s of [-1, 1]) {
    const rack = new THREE.Group();
    rack.position.set(s * 1.45, 2.6, 2.45);
    rack.rotation.y = s * -0.9;
    rack.rotation.x = 0.48;
    for (const c of [-0.14, 0.14]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.45, 8), whiteMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.x = c;
      rack.add(tube);
    }
    group.add(rack);
  }

  // 2 White Phalanx CIWS Gatling Defense Turrets (forward bridge & aft hangar roof)
  for (const [cx, cy, cz] of [
    [0, 5.05, -3.15],
    [0, 3.55, 5.15],
  ] as [number, number, number][]) {
    const ciws = new THREE.Group();
    ciws.position.set(cx, cy, cz);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.32, 8), darkMat);
    base.position.y = 0.16;
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.56, 8), whiteMat);
    dome.position.y = 0.58;
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), whiteMat);
    top.position.y = 0.86;
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.65, 6), darkMat);
    gun.rotation.x = Math.PI / 2 - 0.32;
    gun.position.set(0, 0.52, -0.38);
    ciws.add(base, dome, top, gun);
    group.add(ciws);
    ciwsTurrets.push(ciws);
  }

  // Slanted 4-leg open lattice mast frame with cross-yardarms & twin white SATCOM radomes
  const mastLegs: [number, number, number, number][] = [
    [-0.48, -1.95, 0.14, 0.16],
    [0.48, -1.95, -0.14, 0.16],
    [-0.58, -1.05, 0.16, -0.18],
    [0.58, -1.05, -0.16, -0.18],
  ];
  for (const [lx, lz, rz, rx] of mastLegs) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.095, 4.1, 6), darkMat);
    leg.position.set(lx, 6.45, lz);
    leg.rotation.set(rx, 0, rz);
    group.add(leg);
  }
  for (const [cy, cw] of [[6.2, 1.5], [7.2, 2.25], [8.05, 1.1]] as [number, number][]) {
    const yard = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.10, 0.12), darkMat);
    yard.position.set(0, cy, -1.48);
    group.add(yard);
  }
  for (const [rx, ry, rz] of [
    [-0.82, 5.28, -1.0],
    [0.82, 5.28, -1.0],
  ] as [number, number, number][]) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), whiteMat);
    dome.position.set(rx, ry, rz);
    group.add(dome);
  }

  // Recessed side RHIB lifeboat alcoves along midship flanks
  const rhibMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.48 });
  for (const s of [-1, 1]) {
    const alcove = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 2.2), darkMat);
    alcove.position.set(s * 1.98, 2.22, 0.35);
    const rhib = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.15, 4, 8), rhibMat);
    rhib.rotation.x = Math.PI / 2;
    rhib.position.set(s * 2.15, 2.18, 0.35);
    group.add(alcove, rhib);
  }

  // Mast HDR Aviation Beacon & Port/Starboard Nav Lights
  const mastBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 6, 6),
    new THREE.MeshStandardMaterial({
      color: 0xfda4af,
      emissive: new THREE.Color(0xf43f5e),
      emissiveIntensity: 2.6,
      toneMapped: false,
    }),
  );
  mastBeacon.position.set(0, 8.85, -1.35);
  group.add(mastBeacon);

  const radar = new THREE.Group();
  radar.position.set(0, 8.45, -1.35);
  const rBar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.24), whiteMat);
  radar.add(rBar);
  group.add(radar);

  // Dual Aft MH-60 Helicopter Hangar Doors with red/white safety striping
  const hangarBlock = new THREE.Mesh(new THREE.BoxGeometry(3.35, 1.85, 2.2), hullMat);
  hangarBlock.position.set(0, 2.58, 4.9);
  hangarBlock.castShadow = true;
  group.add(hangarBlock);
  for (const dx of [-0.82, 0.82]) {
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.32), new THREE.MeshBasicMaterial({ color: 0x111827 }));
    door.position.set(dx, 2.42, 6.02);
    group.add(door);
    const header = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.16), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
    header.position.set(dx, 3.16, 6.03);
    group.add(header);
  }

  // Aft Helipad with painted "H" & perimeter safety net curbs (keeps [0, 1.76, 8.2] missile mount clear!)
  const heloPad = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 4.4),
    new THREE.MeshStandardMaterial({ map: makeHelipadTexture(), roughness: 0.85 }),
  );
  heloPad.rotation.x = -Math.PI / 2;
  heloPad.position.set(0, 1.72, 8.2);
  group.add(heloPad);
  const padCurbMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.65 });
  for (const sx of [-1.96, 1.96]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 4.2), padCurbMat);
    curb.position.set(sx, 1.76, 8.2);
    group.add(curb);
  }

  // Bridge-wing lookout platforms + scanning sailors & aft helo-deck prep crew
  const lookouts: { head: THREE.Object3D; phase: number }[] = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 1.15), hullMat);
    wing.position.set(s * 1.92, 4.25, -2.3);
    wing.castShadow = true;
    group.add(wing);
    const lookout = makeDeckCrewFigure(0xf8fafc, { scale: 0.56 });
    lookout.group.position.set(s * 1.92, 4.32, -2.3);
    lookout.group.rotation.y = s * -0.35;
    group.add(lookout.group);
    lookouts.push({ head: lookout.head, phase: s < 0 ? 0.4 : 2.1 });
  }
  for (const [hx, hhex, hyaw] of [
    [-1.62, 0xfacc15, -0.8],
    [1.62, 0x22c55e, 0.8],
  ] as [number, number, number][]) {
    const hCrew = makeDeckCrewFigure(hhex, { scale: 0.58 });
    hCrew.group.position.set(hx, 1.72, 6.95);
    hCrew.group.rotation.y = hyaw;
    group.add(hCrew.group);
  }

  // Thin mast guy-wire rigging + instanced life-raft canisters along Destroyer deck edges
  const ddgRigPts = [
    0, 8.2, -1.4, -1.5, 4.2, -3.2,
    0, 8.2, -1.4, 1.5, 4.2, -3.2,
    0, 8.2, -1.4, -1.4, 3.8, 0.6,
    0, 8.2, -1.4, 1.4, 3.8, 0.6,
  ];
  const ddgRigGeo = new THREE.BufferGeometry();
  ddgRigGeo.setAttribute('position', new THREE.Float32BufferAttribute(ddgRigPts, 3));
  group.add(new THREE.LineSegments(ddgRigGeo, new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.65 })));
  const ddgRaftCoords: [number, number, number][] = [
    [-2.05, 1.88, -1.8], [-2.05, 1.88, -0.8], [2.05, 1.88, -1.8], [2.05, 1.88, -0.8],
  ];
  const ddgRaftGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.5, 8);
  ddgRaftGeo.rotateX(Math.PI / 2);
  const ddgRafts = new THREE.InstancedMesh(ddgRaftGeo, whiteMat, ddgRaftCoords.length);
  const _ddgM4 = new THREE.Matrix4();
  ddgRaftCoords.forEach(([rx, ry, rz], i) => {
    _ddgM4.makeTranslation(rx, ry, rz);
    ddgRafts.setMatrixAt(i, _ddgM4);
  });
  ddgRafts.instanceMatrix.needsUpdate = true;
  group.add(ddgRafts);

  const wakeMesh = makeShipWake(wakeTex, 9.6, 38, 30, 0.74);
  group.add(wakeMesh);

  return { group, radar, gunTurret, ciwsTurrets, lookouts, wakeMesh };
}

/** Build Naval Fast Combat Support Ship (T-AOE) with rescue RIBs, fuel manifolds, soot funnels & clear helipads */
export function buildSupplyShip(
  hullTex: THREE.CanvasTexture,
  wakeTex: THREE.CanvasTexture,
  hullRelief?: { bumpMap?: THREE.CanvasTexture; roughnessMap?: THREE.CanvasTexture },
  voronoiSteel?: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture },
): SupplyShipRig {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x72808e,
    map: hullTex,
    bumpMap: hullRelief?.bumpMap,
    bumpScale: 0.095,
    roughnessMap: hullRelief?.roughnessMap,
    roughness: hullRelief?.roughnessMap ? 1.0 : 0.70,
    metalness: 0.16,
    envMapIntensity: 0.34,
  });
  addHullSurfCollar(group, 3.6, 27.5, -0.5);
  const rustDeckMat = new THREE.MeshPhysicalMaterial({
    color: 0x454f5c,
    bumpMap: voronoiSteel?.bumpMap,
    bumpScale: 0.055,
    roughnessMap: voronoiSteel?.roughnessMap,
    roughness: 0.96,
    metalness: 0.12,
    envMapIntensity: 0.28,
  });
  const darkMat = new THREE.MeshPhysicalMaterial({
    color: 0x28323e,
    bumpMap: voronoiSteel?.bumpMap,
    bumpScale: 0.055,
    roughnessMap: voronoiSteel?.roughnessMap,
    roughness: 0.96,
    metalness: 0.28,
    clearcoat: 0.0,
    envMapIntensity: 0.48,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x732826, roughness: 0.9, metalness: 0.05, envMapIntensity: 0.25 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.88, metalness: 0.04, envMapIntensity: 0.28 });
  const rescueOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42 });
  const yellowCurbMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.6 });

  // Wide tanker/supply hull
  const shape = new THREE.Shape();
  shape.moveTo(-3.1, -13.5);
  shape.lineTo(3.1, -13.5);
  shape.lineTo(3.6, -4.0);
  shape.lineTo(3.5, 9.0);
  shape.lineTo(0, 14.2);
  shape.lineTo(-3.5, 9.0);
  shape.lineTo(-3.6, -4.0);
  shape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.85, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.18, bevelSegments: 2 });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.rotateY(Math.PI);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 2.02;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Flared clipper waterline taper under Supply Ship hull
  const sLowerShape = new THREE.Shape();
  sLowerShape.moveTo(-2.6, -13.2);
  sLowerShape.lineTo(2.6, -13.2);
  sLowerShape.lineTo(3.0, -4.0);
  sLowerShape.lineTo(2.75, 8.6);
  sLowerShape.lineTo(0, 12.6);
  sLowerShape.lineTo(-2.75, 8.6);
  sLowerShape.lineTo(-3.0, -4.0);
  sLowerShape.closePath();
  const sLowerGeo = new THREE.ExtrudeGeometry(sLowerShape, { depth: 1.0, bevelEnabled: false });
  sLowerGeo.rotateX(Math.PI / 2);
  sLowerGeo.rotateY(Math.PI);
  const lower = new THREE.Mesh(sLowerGeo, bootMat);
  lower.position.y = 0.36;
  group.add(lower);

  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.16, 22), rustDeckMat);
  mainDeck.position.set(0, 2.08, -1.0);
  group.add(mainDeck);

  // Painted Bow Hull Number "6" (Supply-class T-AOE-6) on Port & Starboard bow flanks
  const badge6Mat = new THREE.MeshBasicMaterial({
    map: makeBadgeTexture('6', '#6F7F8F', '#F8FAFC'),
    transparent: true,
    opacity: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), badge6Mat);
    b.rotation.y = s * (Math.PI / 2 - 0.14);
    b.position.set(s * 3.12, 1.38, -9.8);
    group.add(b);
  }

  // Tall Aft Bridge & Accommodation Block
  const aftTower = new THREE.Mesh(
    new THREE.BoxGeometry(5.4, 4.6, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x8e9bab, roughness: 0.9, metalness: 0.06, envMapIntensity: 0.25 }),
  );
  aftTower.position.set(0, 4.35, 8.6);
  aftTower.castShadow = true;
  group.add(aftTower);

  const aftWin = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.55, 4.4),
    new THREE.MeshPhysicalMaterial({
      color: 0x0d1d2d,
      roughness: 0.08,
      metalness: 0.84,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.35,
    }),
  );
  aftWin.position.set(0, 5.75, 8.3);
  group.add(aftWin);

  // Twin Exhaust Funnels with dark soot caps atop aft accommodation block
  for (const fx of [-1.45, 1.45]) {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.1, 1.1), hullMat);
    stack.position.set(fx, 7.25, 9.65);
    stack.castShadow = true;
    group.add(stack);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.36, 1.16), darkMat);
    cap.position.set(fx, 8.32, 9.65);
    group.add(cap);
  }

  // Twin SATCOM radome spheres flanking aft bridge roof
  for (const rx of [-1.75, 1.75]) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), whiteMat);
    dome.position.set(rx, 6.95, 7.35);
    group.add(dome);
  }

  // Twin Orange Rescue RIB Lifeboats hung on side davits (clear of helipads!)
  for (const s of [-1, 1]) {
    const rib = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.45, 4, 8), rescueOrangeMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.set(s * 3.15, 3.85, 8.6);
    group.add(rib);
    const davit = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.14), darkMat);
    davit.position.set(s * 2.85, 4.18, 8.6);
    group.add(davit);
  }

  // Radar mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 3.0, 6), darkMat);
  mast.position.set(0, 8.0, 8.4);
  group.add(mast);
  const radar = new THREE.Group();
  radar.position.set(0, 9.6, 8.4);
  radar.add(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 0.24), whiteMat));
  group.add(radar);
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 6, 6),
    new THREE.MeshStandardMaterial({
      color: 0xfda4af,
      emissive: new THREE.Color(0xf43f5e),
      emissiveIntensity: 2.5,
      toneMapped: false,
    }),
  );
  beacon.position.set(0, 9.95, 8.4);
  group.add(beacon);

  // 3 Prominent Starboard-edge UNREP A-Frame Derrick Rigs & Fuel Hose Manifolds angled toward the carrier
  // (No overhead crossbeam across centerline so all 3 helicopters launch straight upward unobstructed!)
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.86, metalness: 0.08 });
  for (const gz of [-6.4, -0.6, 5.2]) {
    // Twin angled A-frame kingpost legs + diagonal cross-strut
    for (const lz of [-0.42, 0.42]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 4.9, 6), darkMat);
      leg.position.set(2.92, 4.45, gz + lz);
      leg.rotation.x = lz < 0 ? 0.12 : -0.12;
      leg.castShadow = true;
      group.add(leg);
    }
    const crossHead = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 1.1), darkMat);
    crossHead.position.set(2.92, 6.72, gz);
    group.add(crossHead);
    const manifold = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 1.0, 8), rescueOrangeMat);
    manifold.position.set(2.92, 2.58, gz + 0.55);
    group.add(manifold);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 4.2, 6), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.48 }));
    arm.position.set(3.88, 5.68, gz);
    arm.rotation.z = -1.05;
    group.add(arm);
    // Cylindrical coiled JP-5 transfer hoses resting alongside each UNREP station
    const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.15, 10), hoseMat);
    hose.rotation.x = Math.PI / 2;
    hose.position.set(2.55, 2.38, gz - 0.85);
    group.add(hose);
  }

  // Port-side supply ISO containers & stacked cylindrical fuel drums tucked clear of rotor centerline
  const containerColors = [0xb45309, 0x3f6212, 0x1d4ed8, 0x991b1b];
  for (let i = 0; i < 4; i++) {
    const col = containerColors[i % containerColors.length];
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.88, 2.2),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 }),
    );
    box.position.set(-2.65, 2.54, -7.2 + i * 3.4);
    box.castShadow = true;
    group.add(box);
  }
  const drumMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.35 });
  for (const dz of [-5.5, -2.1, 1.3]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.1, 8), drumMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(-2.55, 3.12, dz);
    group.add(pipe);
  }

  // 3 Unobstructed Painted Helipads with yellow safety edge curbs along open centerline
  const padTex = makeHelipadTexture();
  const padMat = new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.86 });
  for (const pz of [-9.6, -2.6, 4.0]) {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.8), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, 2.18, pz);
    pad.receiveShadow = true;
    group.add(pad);
    for (const sx of [-2.12, 2.12]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 4.6), yellowCurbMat);
      curb.position.set(sx, 2.2, pz);
      group.add(curb);
    }
  }

  // Cargo crane positioned safely on starboard edge aft of forward pad
  const crane = new THREE.Group();
  crane.position.set(2.8, 2.15, 1.8);
  const cPost = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.9, 8), yellowCurbMat);
  cPost.position.y = 0.95;
  const cBoom = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 3.8), yellowCurbMat);
  cBoom.position.set(0, 2.5, -1.5);
  cBoom.rotation.x = 0.45;
  crane.add(cPost, cBoom);
  group.add(crane);

  // Bridge-wing lookouts & high-vis UNREP/VERTREP deck crew watching cargo transfer
  const lookouts: { head: THREE.Object3D; phase: number }[] = [];
  for (const s of [-1, 1]) {
    const lookout = makeDeckCrewFigure(0xf8fafc, { scale: 0.56 });
    lookout.group.position.set(s * 2.05, 6.65, 6.65);
    lookout.group.rotation.y = s * -0.28;
    group.add(lookout.group);
    lookouts.push({ head: lookout.head, phase: s < 0 ? 1.1 : 3.2 });
  }
  const supDeckCrew: [number, number, number, number][] = [
    [2.05, 2.2, 0xfacc15, -1.2],
    [-1.78, -12.6, 0x22c55e, 0.6],
  ];
  for (const [dx, dz, hex, dyaw] of supDeckCrew) {
    const dc = makeDeckCrewFigure(hex, { scale: 0.58 });
    dc.group.position.set(dx, 2.18, dz);
    dc.group.rotation.y = dyaw;
    group.add(dc.group);
  }

  // Instanced life-raft canisters along Supply Ship catwalk flanks
  const supRaftCoords: [number, number, number][] = [
    [-3.15, 2.42, -5.2], [-3.15, 2.42, -4.1], [3.15, 2.42, -3.2], [3.15, 2.42, -2.1],
  ];
  const supRaftGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.56, 8);
  supRaftGeo.rotateX(Math.PI / 2);
  const supRafts = new THREE.InstancedMesh(supRaftGeo, new THREE.MeshStandardMaterial({ color: 0xc2cbd4, roughness: 0.88, metalness: 0.04 }), supRaftCoords.length);
  const _supM4 = new THREE.Matrix4();
  supRaftCoords.forEach(([rx, ry, rz], i) => {
    _supM4.makeTranslation(rx, ry, rz);
    supRafts.setMatrixAt(i, _supM4);
  });
  supRafts.instanceMatrix.needsUpdate = true;
  group.add(supRafts);

  const wakeMesh = makeShipWake(wakeTex, 10.8, 42, 34, 0.72);
  group.add(wakeMesh);

  return { group, crane, radar, lookouts, wakeMesh };
}

/** Build Virginia-class Attack Submarine (LatheGeometry teardrop hull, shrouded 7-blade pump-jet, VLS hatches & photonics masts) */
export function buildSubmarine(
  wakeTex: THREE.CanvasTexture,
  subTex?: THREE.CanvasTexture,
): SubmarineRig {
  const group = new THREE.Group();
  const hull = new THREE.Group();

  // Sleek matte-black rubberized anechoic-tile submarine hull with subtle wet seawater sheen
  const subMat = new THREE.MeshPhysicalMaterial({
    color: subTex ? 0xd2d8de : 0x151b21,
    map: subTex,
    roughness: 0.56,
    metalness: 0.24,
    clearcoat: 0.22,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.62,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    color: 0x0e141b,
    roughness: 0.52,
    metalness: 0.32,
    envMapIntensity: 0.55,
  });
  addHullSurfCollar(group, 1.78, 17.6, -0.2);

  // Smooth hydrodynamic teardrop hull profile via LatheGeometry (blunt rounded bow -> tapering stern)
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24; // 0 = bow (-8.5), 1 = stern (+8.2)
    const z = THREE.MathUtils.lerp(-8.5, 8.2, t);
    let r = 1.48;
    if (t < 0.22) {
      r = 1.48 * Math.pow(Math.sin((t / 0.22) * Math.PI * 0.5), 0.55);
    } else if (t > 0.68) {
      r = 1.48 * (1 - Math.pow((t - 0.68) / 0.32, 1.45) * 0.76);
    }
    pts.push(new THREE.Vector2(Math.max(r, 0.05), z));
  }
  const bodyGeo = new THREE.LatheGeometry(pts, 24);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, subMat);
  body.scale.set(1.0, 0.82, 1.0);
  body.position.set(0, -0.32, 0);
  body.castShadow = true;
  hull.add(body);

  // Authentic 12-Tube Forward VLS Payload Hatch Outlines etched flush on bow deck
  const vlsSubGroup = new THREE.Group();
  vlsSubGroup.name = 'vlsCell_sub_01';
  const hatchLineMat = new THREE.MeshBasicMaterial({ color: 0x64748b, side: THREE.DoubleSide });
  for (let r = 0; r < 4; r++) {
    for (let c = -1; c <= 1; c++) {
      const hRing = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.19, 10), hatchLineMat);
      hRing.rotation.x = -Math.PI / 2;
      hRing.position.set(c * 0.44, 0.88, -5.6 + r * 0.52);
      vlsSubGroup.add(hRing);
    }
  }
  hull.add(vlsSubGroup);

  // Forward retractable bow diving planes
  const bowPlanes = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.12, 0.76), tileMat);
  bowPlanes.position.set(0, -0.05, -4.4);
  hull.add(bowPlanes);

  // Stern cruciform rudders & horizontal diving fins
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.35, 1.3), tileMat);
  rudder.position.set(0, 0.16, 6.75);
  hull.add(rudder);
  const sternPlanes = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.14, 1.15), tileMat);
  sternPlanes.position.set(0, -0.32, 6.7);
  hull.add(sternPlanes);

  // Virginia-class Shrouded 7-Blade Pump-Jet Propulsor at the stern!
  const shroud = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.68, 0.88, 18, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65, side: THREE.DoubleSide }),
  );
  shroud.rotation.x = Math.PI / 2;
  shroud.position.set(0, -0.32, 8.15);
  hull.add(shroud);

  const pumpJetRotor = new THREE.Group();
  pumpJetRotor.position.set(0, -0.32, 8.15);
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xa17a3a, roughness: 0.28, metalness: 0.86 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.22), brassMat);
    blade.position.set(Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0);
    blade.rotation.z = -a;
    blade.rotation.x = 0.42;
    pumpJetRotor.add(blade);
  }
  hull.add(pumpJetRotor);

  // Forward-Raked Rounded Sail (Fairwater) breaking cleanly above ocean surface
  const sailShape = new THREE.Shape();
  sailShape.moveTo(-1.8, 0);
  sailShape.lineTo(1.75, 0);
  sailShape.quadraticCurveTo(1.92, 0.5, 1.48, 2.25);
  sailShape.lineTo(-1.05, 2.25);
  sailShape.quadraticCurveTo(-1.6, 1.0, -2.35, 0); // Forward-raked fillet base!
  sailShape.closePath();
  const sailGeo = new THREE.ExtrudeGeometry(sailShape, { depth: 1.12, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 2 });
  sailGeo.translate(0, 0, -0.56);
  sailGeo.rotateY(-Math.PI / 2);
  const sail = new THREE.Mesh(sailGeo, subMat);
  sail.position.set(0, 0.38, -1.65);
  sail.castShadow = true;
  hull.add(sail);

  // Recessed Bridge Cockpit cutout atop sail
  const bridgeRecess = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.18, 1.25), tileMat);
  bridgeRecess.position.set(0, 2.7, -1.85);
  hull.add(bridgeRecess);

  // Twin Non-Penetrating Squared-Off Digital Photonics Masts + ESM + Snorkel (Virginia-class!)
  const mastMetal = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.25 });
  const photo1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 0.16), mastMetal);
  photo1.position.set(-0.26, 3.25, -2.05);
  const photo1Pod = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.38), tileMat);
  photo1Pod.position.set(-0.26, 4.12, -2.12);
  const photo2 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.25, 0.14), tileMat);
  photo2.position.set(0.26, 3.05, -2.25);
  const snorkel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.1, 8), tileMat);
  snorkel.position.set(-0.18, 3.0, -1.05);
  hull.add(photo1, photo1Pod, photo2, snorkel);

  const mastRadar = new THREE.Group();
  mastRadar.position.set(0.24, 3.48, -1.25);
  const mPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.4, 6), tileMat);
  mPole.position.y = -0.5;
  const mDish = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.12, 0.18), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
  mDish.position.y = 0.22;
  mastRadar.add(mPole, mDish);
  hull.add(mastRadar);

  group.add(hull);

  // White frothy waterline wash hugging the submarine hull so you spot it effortlessly in the ocean!
  const foamCanvas = document.createElement('canvas');
  foamCanvas.width = 256;
  foamCanvas.height = 512;
  const fctx = foamCanvas.getContext('2d')!;
  const grad = fctx.createRadialGradient(128, 256, 22, 128, 256, 128);
  grad.addColorStop(0, 'rgba(205,235,250,0.46)');
  grad.addColorStop(0.55, 'rgba(170,220,242,0.32)');
  grad.addColorStop(1, 'rgba(170,220,242,0)');
  fctx.fillStyle = grad;
  fctx.fillRect(0, 0, 256, 512);
  const foamTex = new THREE.CanvasTexture(foamCanvas);
  foamTex.colorSpace = THREE.SRGBColorSpace;

  const surfaceFoam = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 22),
    new THREE.MeshBasicMaterial({
      map: foamTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  surfaceFoam.rotation.x = -Math.PI / 2;
  surfaceFoam.position.set(0, 0.1, 0.4);
  surfaceFoam.renderOrder = 3;
  group.add(surfaceFoam);

  const wakeMesh = makeShipWake(wakeTex, 6.0, 32, 23, 0.76);
  group.add(wakeMesh);

  return { group, hull, mastRadar, pumpJetRotor, surfaceFoam, wakeMesh };
}

export interface CruiserRig {
  group: THREE.Group;
  radar: THREE.Object3D;
  gunFwd: THREE.Object3D;
  gunAft: THREE.Object3D;
  wakeMesh: THREE.Mesh;
}

/** Build Ticonderoga-class Aegis Guided-Missile Cruiser (CG-52) with double 61-cell VLS decks, dual 5-inch guns & tall twin superstructure */
export function buildCruiser(
  hullTex: THREE.CanvasTexture,
  wakeTex: THREE.CanvasTexture,
  vlsTex?: THREE.CanvasTexture,
  hullRelief?: { bumpMap?: THREE.CanvasTexture; roughnessMap?: THREE.CanvasTexture },
  voronoiSteel?: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture },
): CruiserRig {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x7b8896,
    map: hullTex,
    bumpMap: hullRelief?.bumpMap,
    bumpScale: 0.095,
    roughnessMap: hullRelief?.roughnessMap,
    roughness: hullRelief?.roughnessMap ? 1.0 : 0.70,
    metalness: 0.16,
    envMapIntensity: 0.34,
  });
  addHullSurfCollar(group, 2.85, 27.6, -0.4);
  const darkMat = new THREE.MeshPhysicalMaterial({
    color: 0x28333f,
    bumpMap: voronoiSteel?.bumpMap,
    bumpScale: 0.055,
    roughnessMap: voronoiSteel?.roughnessMap,
    roughness: voronoiSteel?.roughnessMap ? 0.96 : 0.70,
    metalness: 0.28,
    clearcoat: 0.0,
    envMapIntensity: 0.38,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x6b2422, roughness: 0.9, metalness: 0.06, envMapIntensity: 0.22 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xc2cbd4, roughness: 0.88, metalness: 0.04, envMapIntensity: 0.22 });
  const spyMat = new THREE.MeshPhysicalMaterial({ color: 0x384552, roughness: 0.76, metalness: 0.20, clearcoat: 0.0, envMapIntensity: 0.34 });
  const glassMat = createInteriorMappedGlassMaterial();

  // Long cruiser hull (173m proportions)
  const shape = new THREE.Shape();
  shape.moveTo(-2.1, -13.2);
  shape.lineTo(2.1, -13.2);
  shape.lineTo(2.5, -2.5);
  shape.lineTo(2.2, 7.6);
  shape.lineTo(0, 14.6);
  shape.lineTo(-2.2, 7.6);
  shape.lineTo(-2.5, -2.5);
  shape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.55, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.16, bevelSegments: 2 });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.rotateY(Math.PI);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 1.70;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Flared clipper lower hull tier tapering cleanly toward waterline
  const cgLowerShape = new THREE.Shape();
  cgLowerShape.moveTo(-1.72, -13.0);
  cgLowerShape.lineTo(1.72, -13.0);
  cgLowerShape.lineTo(2.02, -2.5);
  cgLowerShape.lineTo(1.68, 7.2);
  cgLowerShape.lineTo(0, 12.8);
  cgLowerShape.lineTo(-1.68, 7.2);
  cgLowerShape.lineTo(-2.02, -2.5);
  cgLowerShape.closePath();
  const cgLowerGeo = new THREE.ExtrudeGeometry(cgLowerShape, { depth: 0.96, bevelEnabled: false });
  cgLowerGeo.rotateX(Math.PI / 2);
  cgLowerGeo.rotateY(Math.PI);
  const lower = new THREE.Mesh(cgLowerGeo, bootMat);
  lower.position.y = 0.36;
  group.add(lower);

  // Bow Hull Badge "52"
  const badge52Mat = new THREE.MeshBasicMaterial({
    map: makeBadgeTexture('52', '#7B8894', '#DCE3EA'),
    transparent: true,
    opacity: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.05), badge52Mat);
    b.rotation.y = s * (Math.PI / 2 - 0.16);
    b.position.set(s * 1.98, 1.08, -10.2);
    group.add(b);
  }

  // Twin Mk 45 5-inch Guns (Forward AND Aft — Ticonderoga signature!)
  const makeGun = (zPos: number, yaw: number) => {
    const gun = new THREE.Group();
    gun.position.set(0, 1.85, zPos);
    gun.rotation.y = yaw;
    const house = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.68, 0.72, 6), hullMat);
    house.position.y = 0.36;
    house.rotation.y = Math.PI / 6;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.095, 2.25, 8), darkMat);
    barrel.rotation.x = Math.PI / 2 - 0.14;
    barrel.position.set(0, 0.44, -1.42);
    gun.add(house, barrel);
    group.add(gun);
    return gun;
  };
  const gunFwd = makeGun(-9.6, 0);
  const gunAft = makeGun(10.6, Math.PI);

  // Double 61-Cell Mk 41 VLS Missile Decks (Fore & Aft, named flush sockets!)
  const vlsMat = vlsTex
    ? new THREE.MeshStandardMaterial({ map: vlsTex, roughness: 0.5, metalness: 0.55 })
    : darkMat;
  const vlsFwd = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 2.85), vlsMat);
  vlsFwd.name = 'vlsCell_cruiser_fwd';
  vlsFwd.position.set(0, 1.78, -6.5);
  const vlsAft = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 2.85), vlsMat);
  vlsAft.name = 'vlsCell_cruiser_aft';
  vlsAft.position.set(0, 1.78, 7.6);
  group.add(vlsFwd, vlsAft);

  // Tall Distinctive Boxy Two-Block Ticonderoga Superstructure
  const fwdBlock = new THREE.Mesh(new THREE.BoxGeometry(3.45, 3.0, 4.8), hullMat);
  fwdBlock.position.set(0, 3.22, -2.5);
  fwdBlock.castShadow = true;
  group.add(fwdBlock);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.25, 1.25, 2.8), hullMat);
  bridge.position.set(0, 5.25, -3.2);
  bridge.castShadow = true;
  group.add(bridge);

  const win = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.44, 2.0), glassMat);
  win.position.set(0, 5.38, -3.65);
  group.add(win);

  const aftBlock = new THREE.Mesh(new THREE.BoxGeometry(3.45, 2.4, 5.4), hullMat);
  aftBlock.position.set(0, 2.92, 3.2);
  aftBlock.castShadow = true;
  group.add(aftBlock);

  // 4 Octagonal AN/SPY-1 Aegis Phased-Array Radar Faces
  for (const [sx, sy, sz, syaw] of [
    [-1.08, 4.1, -4.92, 0],
    [1.08, 4.1, -4.92, 0],
    [-1.74, 3.9, 1.5, Math.PI / 2],
    [1.74, 3.9, 1.5, Math.PI / 2],
  ] as [number, number, number, number][]) {
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.14, 8), spyMat);
    face.rotation.x = Math.PI / 2;
    face.rotation.z = Math.PI / 8;
    face.rotation.y = syaw;
    face.position.set(sx, sy, sz);
    group.add(face);
  }

  // Dual Slanted 4-Leg Open Lattice Masts + Spinning Radar + SATCOM Radomes + Side RHIB Alcoves
  const cgFwdLegs: [number, number, number, number][] = [
    [-0.45, -2.9, 0.12, 0.14], [0.45, -2.9, -0.12, 0.14],
    [-0.50, -2.1, 0.14, -0.14], [0.50, -2.1, -0.14, -0.14],
  ];
  for (const [lx, lz, rz, rx] of cgFwdLegs) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 4.7, 6), darkMat);
    leg.position.set(lx, 7.55, lz);
    leg.rotation.set(rx, 0, rz);
    group.add(leg);
  }
  const cgAftLegs: [number, number, number, number][] = [
    [-0.36, 2.75, 0.12, 0.12], [0.36, 2.75, -0.12, 0.12],
    [-0.40, 3.45, 0.12, -0.12], [0.40, 3.45, -0.12, -0.12],
  ];
  for (const [lx, lz, rz, rx] of cgAftLegs) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 3.9, 6), darkMat);
    leg.position.set(lx, 6.15, lz);
    leg.rotation.set(rx, 0, rz);
    group.add(leg);
  }
  const yardFwd = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.11, 0.12), darkMat);
  yardFwd.position.set(0, 8.2, -2.5);
  const yardAft = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.10, 0.12), darkMat);
  yardAft.position.set(0, 7.0, 3.1);
  group.add(yardFwd, yardAft);

  const cgRhibMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.48 });
  for (const s of [-1, 1]) {
    const alcove = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 2.2), darkMat);
    alcove.position.set(s * 1.98, 2.24, 0.35);
    const rhib = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.15, 4, 8), cgRhibMat);
    rhib.rotation.x = Math.PI / 2;
    rhib.position.set(s * 2.16, 2.20, 0.35);
    group.add(alcove, rhib);
  }

  const radar = new THREE.Group();
  radar.position.set(0, 9.85, -2.5);
  radar.add(new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.18, 0.25), whiteMat));
  group.add(radar);

  for (const [dx, dy, dz] of [
    [-0.95, 5.15, -1.2],
    [0.95, 5.15, -1.2],
  ] as [number, number, number][]) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), whiteMat);
    dome.position.set(dx, dy, dz);
    group.add(dome);
  }

  // Twin side Phalanx CIWS turrets
  for (const sx of [-1.82, 1.82]) {
    const ciws = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.85, 8), whiteMat);
    ciws.position.set(sx, 3.7, 0.4);
    group.add(ciws);
  }

  // Harpoon canister rack aft
  const harpoon = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.48, 1.1), whiteMat);
  harpoon.position.set(0, 2.35, 11.9);
  group.add(harpoon);

  // Thin mast guy-wire rigging + instanced life-raft canisters along Cruiser deck edges
  const cgRigPts = [
    0, 9.6, -2.5, -1.5, 4.9, -4.4,
    0, 9.6, -2.5, 1.5, 4.9, -4.4,
    0, 9.6, -2.5, 0, 7.6, 3.1,
    0, 7.6, 3.1, -1.5, 4.1, 4.8,
    0, 7.6, 3.1, 1.5, 4.1, 4.8,
  ];
  const cgRigGeo = new THREE.BufferGeometry();
  cgRigGeo.setAttribute('position', new THREE.Float32BufferAttribute(cgRigPts, 3));
  group.add(new THREE.LineSegments(cgRigGeo, new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.65 })));
  const cgRaftCoords: [number, number, number][] = [
    [-2.05, 1.92, -0.8], [-2.05, 1.92, 0.2], [2.05, 1.92, -0.8], [2.05, 1.92, 0.2],
  ];
  const cgRaftGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.5, 8);
  cgRaftGeo.rotateX(Math.PI / 2);
  const cgRafts = new THREE.InstancedMesh(cgRaftGeo, whiteMat, cgRaftCoords.length);
  const _cgM4 = new THREE.Matrix4();
  cgRaftCoords.forEach(([rx, ry, rz], i) => {
    _cgM4.makeTranslation(rx, ry, rz);
    cgRafts.setMatrixAt(i, _cgM4);
  });
  cgRafts.instanceMatrix.needsUpdate = true;
  group.add(cgRafts);

  const wakeMesh = makeShipWake(wakeTex, 9.8, 40, 32, 0.72);
  group.add(wakeMesh);

  return { group, radar, gunFwd, gunAft, wakeMesh };
}

/** Build sleek Stealth Outer Escort Frigate (Constellation / Type 26 FFG style) */
export function buildEscortFrigate(
  hullTex: THREE.CanvasTexture,
  wakeTex: THREE.CanvasTexture,
  hullRelief?: { bumpMap?: THREE.CanvasTexture; roughnessMap?: THREE.CanvasTexture },
  vlsTex?: THREE.CanvasTexture,
  withFwdVls = false,
): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x7b8896,
    map: hullTex,
    bumpMap: hullRelief?.bumpMap,
    bumpScale: 0.09,
    roughnessMap: hullRelief?.roughnessMap,
    roughness: hullRelief?.roughnessMap ? 1.0 : 0.70,
    metalness: 0.16,
    envMapIntensity: 0.34,
  });
  addHullSurfCollar(g, 2.25, 21.0, -0.4);
  const darkMat = new THREE.MeshPhysicalMaterial({
    color: 0x28333f,
    roughness: 0.70,
    metalness: 0.28,
    clearcoat: 0.0,
    envMapIntensity: 0.38,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xc2cbd4, roughness: 0.88, metalness: 0.04, envMapIntensity: 0.22 });
  const glassMat = createInteriorMappedGlassMaterial();

  const shape = new THREE.Shape();
  shape.moveTo(-1.75, -9.2);
  shape.lineTo(1.75, -9.2);
  shape.lineTo(2.05, -1.8);
  shape.lineTo(1.85, 5.2);
  shape.lineTo(0, 11.2);
  shape.lineTo(-1.85, 5.2);
  shape.lineTo(-2.05, -1.8);
  shape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.75, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.rotateY(Math.PI);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 1.46;
  hull.castShadow = true;
  hull.receiveShadow = true;
  g.add(hull);

  // Stealth 57mm bow gun cupola
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 0.56, 6), hullMat);
  gun.position.set(0, 1.76, -6.9);
  g.add(gun);
  const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.5, 6), darkMat);
  gunBarrel.rotation.x = Math.PI / 2 - 0.14;
  gunBarrel.position.set(0, 1.84, -7.8);
  g.add(gunBarrel);

  // Flush Recessed 16-Cell Mk 41 VLS Foredeck (between bow gun & bridge, keeps aft helipad clear!)
  if (withFwdVls) {
    const vlsCell = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.08, 1.65),
      vlsTex
        ? new THREE.MeshStandardMaterial({ map: vlsTex, roughness: 0.52, metalness: 0.55 })
        : darkMat,
    );
    vlsCell.name = 'vlsCell_frigate2_fwd';
    vlsCell.position.set(0, 1.50, -5.18);
    g.add(vlsCell);
  }

  // Sloped integrated superstructure & dark bridge windows
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.2, 6.4), hullMat);
  bridge.position.set(0, 2.55, -0.8);
  bridge.castShadow = true;
  g.add(bridge);
  const win = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.36, 1.65), glassMat);
  win.position.set(0, 3.25, -2.55);
  g.add(win);

  // Integrated stealth pyramid radar mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.72, 3.6, 4), hullMat);
  mast.rotation.y = Math.PI / 4;
  mast.position.set(0, 5.25, -1.6);
  mast.castShadow = true;
  g.add(mast);

  // White SATCOM radome + rotating mast top radar bar
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), whiteMat);
  dome.position.set(0, 4.15, 0.9);
  g.add(dome);
  const rBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.2), whiteMat);
  rBar.position.set(0, 7.1, -1.6);
  g.add(rBar);
  g.userData.radarBar = rBar;

  // Aft Helipad with painted "H"
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 3.6),
    new THREE.MeshStandardMaterial({ map: makeHelipadTexture(), roughness: 0.85 }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 1.54, 6.2);
  g.add(pad);

  // Hull number "62"
  const badge62Mat = new THREE.MeshBasicMaterial({
    map: makeBadgeTexture('62', '#7B8894', '#F8FAFC'),
    transparent: true,
    opacity: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.88), badge62Mat);
    b.rotation.y = s * (Math.PI / 2 - 0.18);
    b.position.set(s * 1.68, 0.92, -7.2);
    g.add(b);
  }

  g.add(makeShipWake(wakeTex, 7.6, 34, 26, 0.64));
  return g;
}

/** Build armored high-speed Navy RHIB / Security Patrol Boat weaving around the Strike Group */
export function buildPatrolBoat(wakeTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78, metalness: 0.16, envMapIntensity: 0.35 });
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0x1a222c, roughness: 0.94, metalness: 0.04, envMapIntensity: 0.2 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x6f7d8b, roughness: 0.82, metalness: 0.14, envMapIntensity: 0.32 });

  // Sleek planing hull + dark inflatable collar sponsons
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 3.3), hullMat);
  hull.position.set(0, 0.2, 0.15);
  hull.castShadow = true;
  g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.35, 4), hullMat);
  bow.rotation.x = -Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1.2, 1, 0.62);
  bow.position.set(0, 0.22, -2.05);
  g.add(bow);

  for (const sx of [-0.62, 0.62]) {
    const collar = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 2.9, 4, 8), tubeMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(sx, 0.26, 0.1);
    g.add(collar);
  }

  // Pilot console & mast + tiny HDR blue/amber patrol beacon
  const consoleCab = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.62, 1.0), cabinMat);
  consoleCab.position.set(0, 0.66, -0.15);
  g.add(consoleCab);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.8, 6), tubeMat);
  mast.position.set(0, 1.15, 0.05);
  g.add(mast);
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 6, 6),
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 2.5,
      toneMapped: false,
    }),
  );
  beacon.position.set(0, 1.56, 0.05);
  g.add(beacon);

  // 2 Compact tactical RHIB security sailors wearing dark float vests & helmets
  for (const [cx, cz] of [
    [-0.22, 0.42],
    [0.22, 0.56],
  ] as [number, number][]) {
    const sailor = makeDeckCrewFigure(0x1f2937, { scale: 0.44 });
    sailor.group.position.set(cx, 0.36, cz);
    g.add(sailor.group);
  }

  // Dynamic frothy wake trailing astern
  g.add(makeShipWake(wakeTex, 2.8, 14.5, 8.6, 0.62));
  return g;
}

