import * as THREE from 'three';
import type { TownAtmosphere } from '../data/villageData';

// ─────────────────────────────────────────────────────────────────────────────
// 1. RAYMARCHED VOLUMETRIC CLOUDS (3D FBM + Henyey-Greenstein Silver Lining)
// ─────────────────────────────────────────────────────────────────────────────

export interface RaymarchedCloudSystem {
  mesh: THREE.Mesh;
  update: (time: number) => void;
  setAtmosphere: (atm: TownAtmosphere) => void;
  setLightningFlash: (strength: number) => void;
  dispose: () => void;
}

export function createRaymarchedCloudDome(isHighQuality: boolean): RaymarchedCloudSystem {
  const steps = isHighQuality ? 7 : 4;
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(48, 68, 28).normalize() },
    uSunColor: { value: new THREE.Color(0xfff5e0) },
    uCloudLit: { value: new THREE.Color(0xf8fbff) },
    uCloudShadow: { value: new THREE.Color(0x6c89a6) },
    uCoverage: { value: 0.52 },
    uOpacity: { value: 0.88 },
    uFlash: { value: 0.0 },
  };

  const geo = new THREE.SphereGeometry(275, 28, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uCloudLit;
      uniform vec3 uCloudShadow;
      uniform float uCoverage;
      uniform float uOpacity;
      uniform float uFlash;
      varying vec3 vDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(
            mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
            mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x),
            f.y
          ),
          mix(
            mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
            mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x),
            f.y
          ),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.56;
        for (int i = 0; i < 3; i++) {
          v += a * noise3(p);
          p = p * 2.06 + vec3(0.7, 1.3, 0.4);
          a *= 0.46;
        }
        return v;
      }

      float cloudDensity(vec3 p, float heightFrac) {
        // Anvil-shaped cumulus vertical profile
        float hMask = smoothstep(0.0, 0.22, heightFrac) * smoothstep(1.0, 0.45, heightFrac);
        vec3 q = p * 0.015 + vec3(uTime * 0.028, 0.0, uTime * 0.012);
        float d = fbm(q) - (1.0 - uCoverage);
        return max(d * hMask * 2.6, 0.0);
      }

      void main() {
        vec3 rd = normalize(vDir);
        if (rd.y < 0.03) discard;

        // Intersect ray with elevated cloud slab [y = 42 .. 76]
        float tMin = 42.0 / max(rd.y, 0.04);
        float tMax = 76.0 / max(rd.y, 0.04);
        float tSpan = min(tMax - tMin, 140.0);
        float dt = tSpan / float(${steps});

        vec3 sunD = normalize(uSunDir);
        float cosTheta = dot(rd, sunD);
        // Henyey-Greenstein forward scattering phase (silver lining!)
        float g = 0.62;
        float hg = (1.0 - g * g) / (4.0 * 3.14159 * pow(1.0 + g * g - 2.0 * g * cosTheta, 1.5));
        float silver = clamp(hg * 0.42, 0.0, 1.3);

        vec3 colAcc = vec3(0.0);
        float trans = 1.0;

        for (int i = 0; i < ${steps}; i++) {
          float fi = (float(i) + 0.5) / float(${steps});
          vec3 pos = rd * (tMin + fi * tSpan);
          float dens = cloudDensity(pos, fi);
          if (dens > 0.01) {
            // Directional sun self-shadow sample only on visibly dense cloud pockets
            float lightTrans = dens > 0.08
              ? exp(-cloudDensity(pos + sunD * 14.0, min(fi + 0.25, 1.0)) * 1.45)
              : 1.0;
            vec3 cLit = uCloudLit + uSunColor * silver * 0.45 + vec3(0.65, 0.80, 1.0) * uFlash;
            vec3 cShad = uCloudShadow + vec3(0.22, 0.30, 0.44) * uFlash;
            vec3 sampleCol = mix(cShad, cLit, clamp(lightTrans * 0.9 + fi * 0.25, 0.0, 1.0));
            float alpha = 1.0 - exp(-dens * dt * 0.075);
            colAcc += sampleCol * alpha * trans;
            trans *= (1.0 - alpha);
            if (trans < 0.06) break;
          }
        }

        float horizonFade = smoothstep(0.03, 0.22, rd.y);
        float finalAlpha = (1.0 - trans) * horizonFade * uOpacity;
        if (finalAlpha < 0.01) discard;
        gl_FragColor = vec4(colAcc / max(1.0 - trans, 0.001), finalAlpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -1;

  return {
    mesh,
    update: (t: number) => {
      uniforms.uTime.value = t;
    },
    setAtmosphere: (atm: TownAtmosphere) => {
      if (atm === 'morning') {
        uniforms.uSunDir.value.set(62, 34, 42).normalize();
        uniforms.uSunColor.value.setHex(0xffd2a1);
        uniforms.uCloudLit.value.setHex(0xffe7d1);
        uniforms.uCloudShadow.value.setHex(0x6d6884);
        uniforms.uCoverage.value = 0.56;
        uniforms.uOpacity.value = 0.86;
      } else if (atm === 'night') {
        uniforms.uSunDir.value.set(-42, 54, 28).normalize();
        uniforms.uSunColor.value.setHex(0x9ec5fe);
        uniforms.uCloudLit.value.setHex(0x3a5274);
        uniforms.uCloudShadow.value.setHex(0x0c1729);
        uniforms.uCoverage.value = 0.60;
        uniforms.uOpacity.value = 0.84;
      } else {
        uniforms.uSunDir.value.set(48, 68, 28).normalize();
        uniforms.uSunColor.value.setHex(0xfff5e0);
        uniforms.uCloudLit.value.setHex(0xf7fbff);
        uniforms.uCloudShadow.value.setHex(0x6c8ba8);
        uniforms.uCoverage.value = 0.50;
        uniforms.uOpacity.value = 0.84;
      }
    },
    setLightningFlash: (strength: number) => {
      uniforms.uFlash.value = strength;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. FRACTAL LIGHTNING (Recursive Midpoint-Displacement Branching Bolts)
// ─────────────────────────────────────────────────────────────────────────────

export interface FractalLightningSystem {
  group: THREE.Group;
  update: (dt: number, elapsed: number, atmosphere: TownAtmosphere) => number;
  triggerNow: (originX?: number, originZ?: number) => void;
  dispose: () => void;
}

function generateFractalSegments(
  start: THREE.Vector3,
  end: THREE.Vector3,
  jitter: number,
  depth: number,
  out: THREE.Vector3[],
): void {
  if (depth <= 0) {
    out.push(start.clone(), end.clone());
    return;
  }
  const mid = start.clone().add(end).multiplyScalar(0.5);
  mid.x += (Math.random() - 0.5) * jitter;
  mid.z += (Math.random() - 0.5) * jitter;
  mid.y += (Math.random() - 0.5) * jitter * 0.3;

  generateFractalSegments(start, mid, jitter * 0.54, depth - 1, out);
  generateFractalSegments(mid, end, jitter * 0.54, depth - 1, out);

  // Forked secondary branch on upper-mid subdivisions
  if (depth >= 2 && Math.random() < 0.44) {
    const dir = end.clone().sub(start).normalize();
    const forkEnd = mid
      .clone()
      .addScaledVector(dir, start.distanceTo(end) * (0.42 + Math.random() * 0.35));
    forkEnd.x += (Math.random() - 0.5) * jitter * 1.45;
    forkEnd.z += (Math.random() - 0.5) * jitter * 1.1;
    generateFractalSegments(mid, forkEnd, jitter * 0.48, depth - 2, out);
  }
}

export function createFractalLightningSystem(): FractalLightningSystem {
  const group = new THREE.Group();
  const mainMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(1.4, 2.2, 4.2), // HDR emissive cyan-white triggers Bloom!
    transparent: true,
    opacity: 0,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const flashLight = new THREE.PointLight(0x9bd2ff, 0, 260, 1.4);
  flashLight.position.set(18, 62, -135);
  group.add(flashLight);

  let boltLine: THREE.LineSegments | null = null;
  let flashTime = 99;
  let nextStrike = 4.2;

  const rebuildBolt = (originX: number, originZ: number) => {
    if (boltLine) {
      boltLine.geometry.dispose();
      group.remove(boltLine);
    }
    const pts: THREE.Vector3[] = [];
    const top = new THREE.Vector3(originX, 74, originZ);
    const bot = new THREE.Vector3(originX + (Math.random() - 0.5) * 20, -0.5, originZ + (Math.random() - 0.5) * 14);
    generateFractalSegments(top, bot, 22, 5, pts);
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    boltLine = new THREE.LineSegments(geo, mainMat);
    group.add(boltLine);
    flashLight.position.set(originX, 58, originZ);
    flashTime = 0;
  };

  return {
    group,
    triggerNow: (originX = -25 + Math.random() * 110, originZ = -132 - Math.random() * 34) => {
      rebuildBolt(originX, originZ);
    },
    update: (dt: number, _elapsed: number, atmosphere: TownAtmosphere): number => {
      nextStrike -= dt;
      const intervalMin = atmosphere === 'night' ? 3.8 : 11.5;
      const intervalVar = atmosphere === 'night' ? 4.4 : 7.0;
      if (nextStrike <= 0) {
        const bx = -65 + Math.random() * 170;
        const bz = -132 - Math.random() * 32;
        rebuildBolt(bx, bz);
        nextStrike = intervalMin + Math.random() * intervalVar;
      }

      flashTime += dt;
      let intensity = 0;
      if (flashTime < 0.55) {
        // Realistic double-strike lightning flicker decay envelope
        const p = flashTime;
        const pulse1 = Math.exp(-p * 14.0);
        const pulse2 = p > 0.14 ? Math.exp(-(p - 0.14) * 18.0) * 0.85 : 0;
        intensity = Math.min(1, pulse1 + pulse2) * (atmosphere === 'night' ? 1.0 : 0.42);
      }

      mainMat.opacity = intensity;
      flashLight.intensity = intensity * (atmosphere === 'night' ? 11.0 : 3.2);
      return intensity;
    },
    dispose: () => {
      if (boltLine) {
        boltLine.geometry.dispose();
        group.remove(boltLine);
      }
      mainMat.dispose();
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. VERLET CLOTH SIMULATION (Naval Ensign Flag + Sailing Cutter Canvas Sails!)
// ─────────────────────────────────────────────────────────────────────────────

interface ClothNode {
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
  pinned: boolean;
}

interface ClothLink {
  a: number;
  b: number;
  restLen: number;
}

export class VerletClothMesh {
  public readonly mesh: THREE.Mesh;
  private readonly cols: number;
  private readonly rows: number;
  private readonly nodes: ClothNode[] = [];
  private readonly links: ClothLink[] = [];
  private readonly posAttr: THREE.BufferAttribute;

  constructor(
    geometry: THREE.PlaneGeometry,
    material: THREE.Material,
    cols: number,
    rows: number,
    pinFn: (col: number, row: number) => boolean,
  ) {
    this.cols = cols;
    this.rows = rows;
    this.mesh = new THREE.Mesh(geometry, material);
    this.posAttr = geometry.attributes.position as THREE.BufferAttribute;

    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const idx = r * (cols + 1) + c;
        const x = this.posAttr.getX(idx);
        const y = this.posAttr.getY(idx);
        const z = this.posAttr.getZ(idx);
        this.nodes.push({
          x, y, z,
          px: x, py: y, pz: z,
          pinned: pinFn(c, r),
        });
      }
    }

    const addLink = (a: number, b: number) => {
      const na = this.nodes[a];
      const nb = this.nodes[b];
      this.links.push({
        a,
        b,
        restLen: Math.hypot(nb.x - na.x, nb.y - na.y, nb.z - na.z),
      });
    };

    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const i = r * (cols + 1) + c;
        if (c < cols) addLink(i, i + 1);
        if (r < rows) addLink(i, i + (cols + 1));
        if (c < cols && r < rows) {
          addLink(i, i + (cols + 1) + 1);
          addLink(i + 1, i + (cols + 1));
        }
      }
    }
  }

  public step(
    dt: number,
    elapsed: number,
    windX: number,
    windY: number,
    windZ: number,
    gustAmp = 0.65,
  ): void {
    const dtSq = Math.min(dt, 0.032) ** 2;
    const damp = 0.965;

    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.pinned) continue;
      const vx = (n.x - n.px) * damp;
      const vy = (n.y - n.py) * damp;
      const vz = (n.z - n.pz) * damp;
      n.px = n.x;
      n.py = n.y;
      n.pz = n.z;

      const gust = Math.sin(elapsed * 4.2 - n.x * 1.6 + n.y * 0.9) * gustAmp;
      const flutter = Math.cos(elapsed * 7.8 + n.x * 2.4) * gustAmp * 0.45;
      n.x += vx + (windX + gust * 0.35) * dtSq;
      n.y += vy + (windY - 1.2) * dtSq;
      n.z += vz + (windZ + flutter) * dtSq;
    }

    // 4 relaxation iterations for taut billowing canvas with zero explode
    for (let iter = 0; iter < 4; iter++) {
      for (let i = 0; i < this.links.length; i++) {
        const l = this.links[i];
        const a = this.nodes[l.a];
        const b = this.nodes[l.b];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dy, dz) || 0.0001;
        const diff = (dist - l.restLen) / dist;
        if (a.pinned && b.pinned) continue;
        if (a.pinned) {
          b.x -= dx * diff;
          b.y -= dy * diff;
          b.z -= dz * diff;
        } else if (b.pinned) {
          a.x += dx * diff;
          a.y += dy * diff;
          a.z += dz * diff;
        } else {
          const half = diff * 0.5;
          a.x += dx * half;
          a.y += dy * half;
          a.z += dz * half;
          b.x -= dx * half;
          b.y -= dy * half;
          b.z -= dz * half;
        }
      }
    }

    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      this.posAttr.setXYZ(i, n.x, n.y, n.z);
    }
    this.posAttr.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

export interface SailingCutterRig {
  group: THREE.Group;
  mainSail: VerletClothMesh;
  jibSail: VerletClothMesh;
}

/** Graceful Classic Naval Academy White Sailing Cutter with two Verlet Cloth-Simulated Sails! */
export function buildSailingCutterWithClothSails(wakeTex: THREE.CanvasTexture): SailingCutterRig {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.22,
    metalness: 0.14,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const navyStripe = new THREE.MeshStandardMaterial({ color: 0x0f2d4c, roughness: 0.38, metalness: 0.2 });
  const teakMat = new THREE.MeshStandardMaterial({ color: 0x9c6d3f, roughness: 0.72 });
  const mastMat = new THREE.MeshPhysicalMaterial({ color: 0xdbe2ea, roughness: 0.28, metalness: 0.82 });
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xfaf7f0,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });

  // Tapered classic sailboat hull
  const shape = new THREE.Shape();
  shape.moveTo(-1.25, -4.6);
  shape.lineTo(1.25, -4.6);
  shape.quadraticCurveTo(1.65, -0.4, 1.35, 2.2);
  shape.quadraticCurveTo(0.85, 4.4, 0, 5.4);
  shape.quadraticCurveTo(-0.85, 4.4, -1.35, 2.2);
  shape.quadraticCurveTo(-1.65, -0.4, -1.25, -4.6);

  const hullGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.15, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
  hullGeo.rotateX(-Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = -0.35;
  hull.castShadow = true;
  group.add(hull);

  // Teak deck inset & cabin coachroof
  const deckGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
  deckGeo.rotateX(-Math.PI / 2);
  const deck = new THREE.Mesh(deckGeo, teakMat);
  deck.scale.set(0.92, 1, 0.94);
  deck.position.y = 0.84;
  group.add(deck);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 2.4), navyStripe);
  cabin.position.set(0, 1.1, 0.2);
  cabin.castShadow = true;
  group.add(cabin);

  // Tall aluminum mast + boom + bowsprit
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 10.6, 8), mastMat);
  mast.position.set(0, 5.8, -0.3);
  mast.castShadow = true;
  group.add(mast);

  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 8), mastMat);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 1.85, 2.0);
  group.add(boom);

  // 1) Mainsail — Verlet Cloth Mesh pinned along the mast edge (col === 0) and boom corners
  const mainGeo = new THREE.PlaneGeometry(4.4, 7.6, 6, 8);
  // Taper into classic bermuda triangle sail profile before cloth initialization
  const mp = mainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i) + 2.2; // [0..4.4] from mast aft
    const y = mp.getY(i); // [-3.8..3.8]
    const hFrac = (y + 3.8) / 7.6; // 0 at boom, 1 at masthead
    const widthTaper = Math.max(0.1, 1 - hFrac * 0.9);
    mp.setXYZ(i, x * widthTaper, y, Math.sin(x * 0.5) * 0.18);
  }
  mainGeo.computeVertexNormals();
  const mainSail = new VerletClothMesh(mainGeo, sailMat, 6, 8, (c, r) => c === 0 || (r === 8 && c === 6));
  mainSail.mesh.position.set(0, 5.65, -0.2);
  mainSail.mesh.rotation.y = -Math.PI / 2; // aligns mast edge along +Z boom!
  mainSail.mesh.castShadow = true;
  group.add(mainSail.mesh);

  // 2) Jib Foresail — Verlet Cloth Mesh pinned at bow stay (col === 0, bottom) and masthead
  const jibGeo = new THREE.PlaneGeometry(3.2, 6.4, 5, 6);
  const jp = jibGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < jp.count; i++) {
    const x = jp.getX(i) + 1.6;
    const y = jp.getY(i);
    const hFrac = (y + 3.2) / 6.4;
    const widthTaper = Math.max(0.08, 1 - hFrac * 0.92);
    jp.setXYZ(i, x * widthTaper, y, Math.sin(x * 0.7) * 0.14);
  }
  jibGeo.computeVertexNormals();
  const jibSail = new VerletClothMesh(jibGeo, sailMat, 5, 6, (c, r) => c === 0 || (r === 6 && c === 5));
  jibSail.mesh.position.set(0, 5.1, -3.55);
  jibSail.mesh.rotation.y = -Math.PI / 2 + 0.08;
  jibSail.mesh.castShadow = true;
  group.add(jibSail.mesh);

  // Crisp Kelvin foam wake behind cutter
  const wake = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 18),
    new THREE.MeshBasicMaterial({ map: wakeTex, transparent: true, opacity: 0.56, depthWrite: false }),
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, 0.12, 11.2);
  group.add(wake);

  return { group, mainSail, jibSail };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. GPU INSTANCING (Carrier Deck Stanchions, Coastal Boulders & Soaring Seabirds)
// ─────────────────────────────────────────────────────────────────────────────

/** 68 steel carrier deck mooring bollards & catwalk stanchions rendered in 1 GPU draw call */
export function buildInstancedCarrierBollards(deckY: number): THREE.InstancedMesh {
  const count = 64;
  const geo = new THREE.CylinderGeometry(0.11, 0.15, 0.42, 6);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x3b4855,
    metalness: 0.85,
    roughness: 0.34,
    clearcoat: 0.25,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.castShadow = false;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let idx = 0;

  // Starboard catwalk edge stanchions (outside jet wings!)
  for (let i = 0; i < 32; i++) {
    const z = -26 + i * 1.65;
    const x = z < -18 ? 4.9 + (z + 26) * 0.42 : 8.7;
    dummy.position.set(x, deckY + 0.21, z);
    dummy.scale.setScalar(0.88 + ((i * 37) % 10) * 0.025);
    dummy.rotation.y = (i * 1.3) % Math.PI;
    dummy.updateMatrix();
    mesh.setMatrixAt(idx, dummy.matrix);
    col.setHSL(0.58, 0.14, 0.28 + ((i * 13) % 7) * 0.03);
    mesh.setColorAt(idx, col);
    idx++;
  }
  // Port catwalk edge stanchions
  for (let i = 0; i < 32; i++) {
    const z = -24 + i * 1.62;
    const x = z < -12 ? -7.4 - (z + 24) * 0.32 : -10.8;
    dummy.position.set(x, deckY + 0.21, z);
    dummy.scale.setScalar(0.88 + ((i * 19) % 10) * 0.025);
    dummy.rotation.y = (i * 0.9) % Math.PI;
    dummy.updateMatrix();
    mesh.setMatrixAt(idx, dummy.matrix);
    col.setHSL(0.58, 0.14, 0.28 + ((i * 17) % 7) * 0.03);
    mesh.setColorAt(idx, col);
    idx++;
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/** 18 weathered basalt coastal rocks surrounding the distant headland shoals in 1 draw call */
export function buildInstancedCoastalRocks(): THREE.InstancedMesh {
  const count = 18;
  const geo = new THREE.DodecahedronGeometry(1.6, 1);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x525d5b,
    roughness: 0.92,
    metalness: 0.08,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + Math.sin(i * 7.1) * 0.15;
    const r = 34 + (i % 5) * 4.2 + Math.sin(i * 3.7) * 2.5;
    dummy.position.set(Math.cos(ang) * r * 1.35, -0.35 + (i % 3) * 0.35, Math.sin(ang) * r * 0.85);
    const sx = 0.8 + ((i * 17) % 10) * 0.18;
    const sy = 0.55 + ((i * 23) % 8) * 0.14;
    const sz = 0.8 + ((i * 29) % 10) * 0.16;
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(i * 0.3, i * 1.1, i * 0.5);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.45, 0.06, 0.28 + ((i * 11) % 6) * 0.04);
    mesh.setColorAt(i, col);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export interface InstancedSeabirds {
  mesh: THREE.InstancedMesh;
  update: (elapsed: number) => void;
}

/** 12 soaring oceanic seabirds animated in 1 GPU draw call over the strike group wake */
export function buildInstancedSeabirds(): InstancedSeabirds {
  const count = 12;
  // Crisp V-wing bird silhouette
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    // Left wing
    0, 0, -0.25, -1.0, 0.18, 0.22, 0, 0, 0.28,
    // Right wing
    0, 0, -0.25, 0, 0, 0.28, 1.0, 0.18, 0.22,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const seeds = Array.from({ length: count }, (_, i) => ({
    radius: 26 + (i % 7) * 8.5,
    speed: 0.14 + (i % 5) * 0.032,
    phase: (i / count) * Math.PI * 2,
    height: 20.5 + (i % 6) * 2.8,
    flapRate: 3.6 + (i % 4) * 0.9,
    centerX: (i % 3 === 0 ? -24 : 26) + ((i * 7) % 16) - 8,
    centerZ: -12 + ((i * 11) % 36) - 18,
  }));

  const update = (elapsed: number) => {
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const ang = elapsed * s.speed + s.phase;
      const x = s.centerX + Math.cos(ang) * s.radius;
      const z = s.centerZ + Math.sin(ang) * (s.radius * 0.72);
      const y = s.height + Math.sin(elapsed * 0.9 + s.phase) * 1.4;
      const nx = s.centerX + Math.cos(ang + 0.05) * s.radius;
      const nz = s.centerZ + Math.sin(ang + 0.05) * (s.radius * 0.72);
      dummy.position.set(x, y, z);
      dummy.lookAt(nx, y, nz);
      dummy.rotateZ(-0.22 + Math.sin(elapsed * s.flapRate + s.phase) * 0.18);
      const flapScaleY = 0.65 + Math.sin(elapsed * s.flapRate + s.phase) * 0.65;
      dummy.scale.set(0.85, flapScaleY, 0.85);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);

  return { mesh, update };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. ANALYTIC 2-BONE INVERSE KINEMATICS SOLVER (Law of Cosines)
// ─────────────────────────────────────────────────────────────────────────────

export function solveTwoBoneIK(
  rig: {
    baseYaw: THREE.Group;
    shoulder: THREE.Group;
    elbow: THREE.Group;
    hook: THREE.Group;
    upperLen: number;
    foreLen: number;
  },
  targetLocalX: number,
  targetLocalY: number,
  targetLocalZ: number,
): void {
  // 1) Base turntable yaw toward target in XZ plane
  const yaw = Math.atan2(targetLocalX, targetLocalZ);
  rig.baseYaw.rotation.y = yaw;

  // 2) Planar reach (r, h) from shoulder joint origin
  const r = Math.hypot(targetLocalX, targetLocalZ);
  const h = targetLocalY;
  const maxReach = (rig.upperLen + rig.foreLen) * 0.98;
  const minReach = Math.abs(rig.upperLen - rig.foreLen) * 1.15;
  const dist = THREE.MathUtils.clamp(Math.hypot(r, h), minReach, maxReach);

  // 3) Law of Cosines for elbow & shoulder angles (elbow-up crane posture)
  const l1 = rig.upperLen;
  const l2 = rig.foreLen;
  const cosElbow = THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - dist * dist) / (2 * l1 * l2), -1, 1);
  const elbowInterior = Math.acos(cosElbow);
  const elbowBend = Math.PI - elbowInterior; // bend forward

  const targetElev = Math.atan2(h, r);
  const cosAlpha = THREE.MathUtils.clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const alpha = Math.acos(cosAlpha);

  // Local +Y is straight up along boom -> rotation around X tilts toward +Z
  const shoulderAngleFromUp = Math.PI * 0.5 - (targetElev + alpha);
  rig.shoulder.rotation.x = shoulderAngleFromUp;
  rig.elbow.rotation.x = elbowBend;
  // Keep hoist cable & block hanging plumb under gravity!
  rig.hook.rotation.x = -(shoulderAngleFromUp + elbowBend);
}
