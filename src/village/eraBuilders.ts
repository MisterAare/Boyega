import * as THREE from 'three';
import { HutArchitecture } from '../data/villageData';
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

// =========================================================================
// AFTERNOON: SUNLIT MODERN FINANCIAL DISTRICT (VALENPORT CITY SKYLINE)
// (Curtain-wall glass towers, horizontal-striped skyscrapers & limestone fins)
// =========================================================================

function buildModernWell(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Circular limestone plaza fountain + sunlit glass & steel monument ring
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.26, 1.34, 0.22, 24), d), mats.modernConcrete, [0, 0.11, 0]);
  addPart(g, trackGeo(new THREE.CircleGeometry(1.06, 24), d), mats.water, [0, 0.23, 0], [-Math.PI / 2, 0, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.38, 0.48, 0.56, 16), d), mats.modernCharcoal, [0, 0.42, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.64, 0.56, 0.1, 16), d), mats.modernSteel, [0, 0.72, 0]);
  // Sculptural steel arches + crisp modern glass lantern crown
  addPart(g, trackGeo(new THREE.TorusGeometry(0.74, 0.055, 8, 20, Math.PI), d), mats.modernSteel, [0, 0.86, 0]);
  addPart(g, trackGeo(new THREE.TorusGeometry(0.74, 0.055, 8, 20, Math.PI), d), mats.modernSteel, [0, 0.86, 0], [0, Math.PI / 2, 0]);
  addPart(g, trackGeo(new THREE.SphereGeometry(0.15, 12, 12), d), mats.modernGlass, [0, 1.68, 0]);
  return g;
}

function buildModernCottage(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Limestone vertical-fin commercial office (inspired by right-side building in photo)
  addPart(g, trackGeo(new THREE.BoxGeometry(2.85, 0.22, 2.25), d), mats.modernConcrete, [0, 0.11, 0]);
  // Ground-floor reflective storefront glazing + gold street-level accent fascia
  addPart(g, trackGeo(new THREE.BoxGeometry(2.5, 0.72, 1.85), d), mats.modernGlass, [0, 0.58, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.62, 0.12, 1.96), d), mats.modernGoldTrim, [0, 0.98, 0]);
  // Upper curtain-wall core framed by rhythmic vertical limestone fins
  addPart(g, trackGeo(new THREE.BoxGeometry(2.42, 1.48, 1.78), d), mats.modernGlass, [0, 1.76, 0]);
  const finGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.56, 1.9), d);
  for (const fx of [-1.05, -0.52, 0.0, 0.52, 1.05]) {
    addPart(g, finGeo, mats.modernConcrete, [fx, 1.8, 0]);
  }
  // Yellow/gold corporate corner crest + clean charcoal parapet
  addPart(g, trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.12), d), mats.modernGoldTrim, [0.95, 2.18, 0.92]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.68, 0.14, 2.02), d), mats.modernCharcoal, [0, 2.6, 0]);
  return g;
}

function buildModernWatchtower(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Tall horizontal-striped charcoal & cream landmark skyscraper (center tower in reference photo)
  addPart(g, trackGeo(new THREE.BoxGeometry(2.55, 0.26, 2.4), d), mats.modernConcrete, [0, 0.13, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.15, 0.68, 1.98), d), mats.modernGlass, [0, 0.58, 0]);
  // Slender horizontal-striped skyscraper shaft
  addPart(g, trackGeo(new THREE.BoxGeometry(1.78, 2.86, 1.62), d), mats.modernStriped, [0, 2.34, 0]);
  // Crisp corner mullions
  const colGeo = trackGeo(new THREE.BoxGeometry(0.14, 2.9, 0.14), d);
  for (const [cx, cz] of [
    [-0.84, -0.76],
    [0.84, -0.76],
    [-0.84, 0.76],
    [0.84, 0.76],
  ]) {
    addPart(g, colGeo, mats.modernCharcoal, [cx, 2.36, cz]);
  }
  // Stepped dark slate mechanical penthouse crown
  addPart(g, trackGeo(new THREE.BoxGeometry(1.88, 0.22, 1.7), d), mats.modernCharcoal, [0, 3.88, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.25, 0.16, 1.15), d), mats.modernConcrete, [0, 4.06, 0]);
  return g;
}

function buildModernWorkshop(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Clean white podium + stepped curtain-wall glass office block (left foreground style)
  addPart(g, trackGeo(new THREE.BoxGeometry(2.8, 0.22, 2.15), d), mats.modernConcrete, [0, 0.11, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.55, 0.72, 1.9), d), mats.modernConcrete, [0, 0.58, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.2, 0.42, 1.94), d), mats.modernGlass, [0, 0.58, 0]);
  // Asymmetric glass corporate wing + crisp white spandrel frames
  addPart(g, trackGeo(new THREE.BoxGeometry(2.35, 1.72, 1.68), d), mats.modernGlass, [-0.1, 1.82, -0.06]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.48, 0.12, 1.78), d), mats.modernConcrete, [-0.1, 1.48, -0.06]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.48, 0.12, 1.78), d), mats.modernConcrete, [-0.1, 2.18, -0.06]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.48, 0.14, 1.78), d), mats.modernCharcoal, [-0.1, 2.74, -0.06]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.92, 0.36, 0.85), d), mats.modernSteel, [0.55, 2.98, -0.2]);
  return g;
}

function buildModernWindmill(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { group: THREE.Group; blades: THREE.Group } {
  const g = new THREE.Group();
  // Tall blue curtain-wall glass corporate tower crowned with eco aero-turbine
  addPart(g, trackGeo(new THREE.BoxGeometry(2.55, 0.26, 2.35), d), mats.modernConcrete, [0, 0.13, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.05, 2.8, 1.85), d), mats.modernGlass, [0, 1.66, 0]);
  // Horizontal limestone floor bands + lobby canopy
  addPart(g, trackGeo(new THREE.BoxGeometry(2.14, 0.12, 1.94), d), mats.modernConcrete, [0, 1.05, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.14, 0.12, 1.94), d), mats.modernConcrete, [0, 2.15, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.18, 0.18, 1.96), d), mats.modernSteel, [0, 3.12, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.1, 0.1, 0.65), d), mats.modernSteel, [0, 0.88, 1.1]);
  // Rooftop nacelle mast
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.52, 12), d), mats.modernCharcoal, [0, 3.44, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.68, 12), d), mats.modernSteel, [0, 3.74, 0.1], [Math.PI / 2, 0, 0]);

  const blades = new THREE.Group();
  blades.position.set(0, 3.74, 0.48);
  addPart(blades, trackGeo(new THREE.ConeGeometry(0.2, 0.38, 12), d), mats.modernGoldTrim, [0, 0, 0.1], [Math.PI / 2, 0, 0]);
  const aeroBladeGeo = trackGeo(new THREE.BoxGeometry(0.13, 1.68, 0.045), d);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI * 2) / 3;
    addPart(arm, aeroBladeGeo, mats.modernConcrete, [0, 0.86, 0], [0, 0.22, 0]);
    blades.add(arm);
  }
  g.add(blades);
  return { group: g, blades };
}

function buildModernLodge(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Ascott-inspired stepped twin blue curtain-wall glass commercial towers on clean podium
  addPart(g, trackGeo(new THREE.BoxGeometry(2.8, 0.24, 2.2), d), mats.modernConcrete, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.45, 0.56, 1.9), d), mats.modernCharcoal, [0, 0.52, 0]);
  // Primary tall curtain-wall slab + offset stepped glass wing
  addPart(g, trackGeo(new THREE.BoxGeometry(1.38, 2.45, 1.65), d), mats.modernGlass, [-0.52, 1.75, -0.05]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.18, 1.95, 1.52), d), mats.modernGlass, [0.64, 1.5, 0.08]);
  // Crisp metallic parapet trims & subtle gold signage plate at crown
  addPart(g, trackGeo(new THREE.BoxGeometry(1.44, 0.14, 1.72), d), mats.modernSteel, [-0.52, 3.0, -0.05]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.45, 0.14, 0.08), d), mats.modernGoldTrim, [-0.52, 2.8, 0.8]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.24, 0.12, 1.58), d), mats.modernSteel, [0.64, 2.5, 0.08]);
  return g;
}

function buildModernStudyHall(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Downtown limestone & glass academic auditorium with sunlit stone colonnade
  addPart(g, trackGeo(new THREE.BoxGeometry(1.4, 0.18, 0.6), d), mats.modernConcrete, [0, 0.09, 1.15]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.84, 0.24, 2.1), d), mats.modernConcrete, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.45, 1.62, 1.75), d), mats.modernGlass, [0, 1.05, 0]);
  // Rhythmic limestone facade fins
  const finGeo = trackGeo(new THREE.BoxGeometry(0.16, 1.72, 1.88), d);
  for (const fx of [-1.06, -0.52, 0.52, 1.06]) {
    addPart(g, finGeo, mats.modernConcrete, [fx, 1.08, 0.04]);
  }
  addPart(g, trackGeo(new THREE.BoxGeometry(2.8, 0.16, 2.08), d), mats.modernConcrete, [0, 1.96, 0.02]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.68, 0.85, 1.38), d), mats.modernGlass, [0, 2.46, -0.05]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.78, 0.12, 1.48), d), mats.modernCharcoal, [0, 2.94, -0.05]);
  return g;
}

function buildModernShireMound(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Sunlit urban glass eco-conservatory podium nestled in trimmed plaza greenery
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.62, 1.74, 0.24, 22), d), mats.modernConcrete, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.42, 1.48, 0.36, 22), d), mats.bushFoliage, [0, 0.4, 0]);
  addPart(g, trackGeo(new THREE.SphereGeometry(1.24, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), d), mats.modernGlass, [0, 0.52, 0]);
  addPart(g, trackGeo(new THREE.TorusGeometry(1.24, 0.045, 6, 22, Math.PI), d), mats.modernSteel, [0, 0.52, 0]);
  addPart(g, trackGeo(new THREE.TorusGeometry(1.24, 0.045, 6, 22, Math.PI), d), mats.modernSteel, [0, 0.52, 0], [0, Math.PI / 2, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.95, 0.82, 0.56), d), mats.modernConcrete, [0, 0.58, 1.18]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.65, 0.65, 0.12), d), mats.modernGlass, [0, 0.55, 1.44]);
  return g;
}

function buildModernWatermill(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { group: THREE.Group; wheel: THREE.Group } {
  const g = new THREE.Group();
  // Canal-side glass & limestone innovation studio + steel turbine wheel
  addPart(g, trackGeo(new THREE.BoxGeometry(2.5, 0.28, 1.95), d), mats.modernConcrete, [0, 0.14, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.22, 1.62, 1.66), d), mats.modernGlass, [0, 1.08, 0]);
  // Limestone piers + gold waterfront trim
  addPart(g, trackGeo(new THREE.BoxGeometry(0.2, 1.72, 1.78), d), mats.modernConcrete, [-0.95, 1.1, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.2, 1.72, 1.78), d), mats.modernConcrete, [0.95, 1.1, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.38, 0.12, 1.82), d), mats.modernSteel, [0, 1.95, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.55, 0.65, 1.32), d), mats.modernStriped, [-0.15, 2.32, -0.05]);

  const wheel = new THREE.Group();
  wheel.position.set(1.28, 0.88, 0);
  const rimGeo = trackGeo(new THREE.TorusGeometry(0.7, 0.075, 8, 18), d);
  addPart(wheel, rimGeo, mats.modernSteel, [0, 0, 0], [0, Math.PI / 2, 0]);
  addPart(wheel, rimGeo, mats.modernSteel, [0.22, 0, 0], [0, Math.PI / 2, 0]);
  addPart(wheel, trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 10), d), mats.modernPoleGreen, [0.05, 0, 0], [0, 0, Math.PI / 2]);
  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.05, 0.24), d);
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    addPart(wheel, bladeGeo, mats.modernGoldTrim, [0.11, Math.sin(angle) * 0.68, Math.cos(angle) * 0.68], [-angle, 0, 0]);
  }
  g.add(wheel);
  return { group: g, wheel };
}

function buildModernCastle(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Valenport Financial Skyline Twin-Tower Complex (blue curtain-wall tower + horizontal-striped tower + retail podium)
  addPart(g, trackGeo(new THREE.BoxGeometry(3.85, 0.28, 3.1), d), mats.modernConcrete, [0, 0.14, 0]);
  // Street-level glass podium with gold signage rib
  addPart(g, trackGeo(new THREE.BoxGeometry(3.45, 0.72, 2.55), d), mats.modernGlass, [0, 0.64, -0.1]);
  addPart(g, trackGeo(new THREE.BoxGeometry(3.55, 0.12, 2.65), d), mats.modernConcrete, [0, 1.04, -0.1]);
  // Left Flagship Horizontal-Striped Skyscraper
  addPart(g, trackGeo(new THREE.BoxGeometry(1.42, 3.25, 1.52), d), mats.modernStriped, [-0.88, 2.68, -0.22]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.5, 0.18, 1.6), d), mats.modernCharcoal, [-0.88, 4.38, -0.22]);
  // Right Sleek Blue Curtain-Wall Corporate Tower
  addPart(g, trackGeo(new THREE.BoxGeometry(1.56, 2.72, 1.68), d), mats.modernGlass, [0.92, 2.42, -0.1]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.64, 0.16, 1.76), d), mats.modernSteel, [0.92, 3.84, -0.1]);
  // Elevated glazed skybridge connecting both towers
  addPart(g, trackGeo(new THREE.BoxGeometry(0.95, 0.42, 0.68), d), mats.modernGlass, [0.02, 2.45, -0.15]);
  // Rooftop antenna spire & plaza bollards
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.035, 0.05, 0.72, 8), d), mats.modernSteel, [-0.88, 4.82, -0.22]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.6, 0.08, 0.65), d), mats.modernConcrete, [0, 0.32, 1.24]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.9, 0.14, 0.1), d), mats.modernGoldTrim, [0.92, 3.65, 0.75]);
  return g;
}

// =========================================================================
// EVENING / FUTURE: TOKYO BRUTALIST-ZEN CANTILEVERED ARCHITECTURE
// (Inspired by fluted dark basalt monoliths, warm amber glass & LED decks)
// =========================================================================

function buildFutureWell(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Dark basalt reflecting basin with cantilevered halo canopy & warm champagne light ring
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.3, 1.42, 0.24, 24), d), mats.brutalistSlate, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.TorusGeometry(1.26, 0.035, 8, 28), d), mats.amberLedStrip, [0, 0.24, 0], [Math.PI / 2, 0, 0]);
  addPart(g, trackGeo(new THREE.CircleGeometry(1.12, 24), d), mats.water, [0, 0.25, 0], [-Math.PI / 2, 0, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 1.35, 12), d), mats.flutedBasalt, [0, 0.85, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.3, 0.3, 0.28, 12), d), mats.amberGlass, [0, 1.15, 0]);
  // Floating circular architectural roof disc with amber edge strip
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.95, 0.85, 0.12, 24), d), mats.brutalistSlate, [0, 1.72, 0]);
  addPart(g, trackGeo(new THREE.TorusGeometry(0.94, 0.032, 8, 24), d), mats.amberLedStrip, [0, 1.66, 0], [Math.PI / 2, 0, 0]);
  return g;
}

function buildFutureCottage(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Fluted basalt residence with cantilevered warm-LED sky-deck & recessed amber glass lounge
  addPart(g, trackGeo(new THREE.BoxGeometry(2.6, 0.26, 2.2), d), mats.brutalistSlate, [0, 0.13, 0]);
  // Lower fluted monolith core
  addPart(g, trackGeo(new THREE.BoxGeometry(2.15, 0.92, 1.78), d), mats.flutedBasalt, [-0.15, 0.72, -0.08]);
  // Recessed glowing amber glass gallery level
  addPart(g, trackGeo(new THREE.BoxGeometry(2.05, 0.56, 1.65), d), mats.amberGlass, [0, 1.44, 0]);
  // Sweeping cantilevered terrace deck extending forward + right
  addPart(g, trackGeo(new THREE.BoxGeometry(2.95, 0.12, 2.55), d), mats.brutalistSlate, [0.22, 1.18, 0.28]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.97, 0.045, 2.57), d), mats.amberLedStrip, [0.22, 1.16, 0.28]);
  // Upper fluted concrete tower block with carved architectural niche
  addPart(g, trackGeo(new THREE.BoxGeometry(2.24, 1.15, 1.75), d), mats.flutedBasalt, [-0.1, 2.3, -0.1]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.75, 0.78, 0.2), d), mats.brutalistSlate, [-0.1, 2.42, 0.72]);
  // Bonsai planter accent on upper deck
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.18, 0.14, 0.16, 8), d), mats.brutalistSlate, [1.22, 1.32, 0.95]);
  addPart(g, trackGeo(new THREE.DodecahedronGeometry(0.24, 0), d), mats.bushFoliage, [1.22, 1.54, 0.95]);
  return g;
}

function buildFutureWatchtower(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Tall fluted basalt observatory spire with arched sky-recess & twin cantilevered landing wings
  addPart(g, trackGeo(new THREE.BoxGeometry(2.4, 0.34, 2.4), d), mats.brutalistSlate, [0, 0.17, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.88, 1.2, 1.88), d), mats.flutedBasalt, [0, 0.94, 0]);
  // Mid-level recessed glowing amber glass observation lounge
  addPart(g, trackGeo(new THREE.BoxGeometry(1.72, 0.62, 1.72), d), mats.amberGlass, [0, 1.84, 0]);
  // Cantilevered horizon deck with crisp amber LED edge
  addPart(g, trackGeo(new THREE.BoxGeometry(2.95, 0.12, 2.45), d), mats.brutalistSlate, [0, 1.54, 0.32]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.97, 0.045, 2.47), d), mats.amberLedStrip, [0, 1.52, 0.32]);
  // Soaring fluted upper monolith with vertical oval recess
  addPart(g, trackGeo(new THREE.BoxGeometry(1.92, 1.95, 1.78), d), mats.flutedBasalt, [0, 3.12, -0.05]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 1.25, 14), d), mats.brutalistSlate, [0, 3.38, 0.72]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.03, 0.045, 0.68, 8), d), mats.aerocraftHull, [0, 4.44, -0.05]);
  return g;
}

function buildFutureWorkshop(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Layered brutalist-zen R&D atelier with warm amber clerestory & hovering deck
  addPart(g, trackGeo(new THREE.BoxGeometry(2.75, 0.24, 2.15), d), mats.brutalistSlate, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.4, 0.85, 1.78), d), mats.flutedBasalt, [0, 0.66, -0.06]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.26, 0.56, 1.68), d), mats.amberGlass, [0, 1.35, 0]);
  // Cantilevered aerodynamic roof canopy with amber light band
  addPart(g, trackGeo(new THREE.BoxGeometry(2.95, 0.14, 2.35), d), mats.brutalistSlate, [0.14, 1.7, 0.18]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.97, 0.045, 2.37), d), mats.amberLedStrip, [0.14, 1.68, 0.18]);
  // Upper fluted studio block
  addPart(g, trackGeo(new THREE.BoxGeometry(1.75, 0.88, 1.45), d), mats.flutedBasalt, [-0.28, 2.2, -0.14]);
  return g;
}

function buildFutureWindmill(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { group: THREE.Group; blades: THREE.Group } {
  const g = new THREE.Group();
  // Fluted basalt eco-power monolith with glowing amber sky-atrium & sleek titanium aero rotor
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.26, 1.44, 0.3, 18), d), mats.brutalistSlate, [0, 0.15, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.08, 1.18, 0.72, 16), d), mats.amberGlass, [0, 0.64, 0]);
  // Cantilevered deck ring
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.44, 1.44, 0.12, 20), d), mats.brutalistSlate, [0, 1.04, 0]);
  addPart(g, trackGeo(new THREE.TorusGeometry(1.44, 0.032, 8, 24), d), mats.amberLedStrip, [0, 1.02, 0], [Math.PI / 2, 0, 0]);
  // Tapered fluted basalt tower
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.62, 0.96, 2.35, 16), d), mats.flutedBasalt, [0, 2.26, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.78, 12), d), mats.aerocraftHull, [0, 3.48, 0.14], [Math.PI / 2, 0, 0]);

  const blades = new THREE.Group();
  blades.position.set(0, 3.48, 0.56);
  addPart(blades, trackGeo(new THREE.ConeGeometry(0.24, 0.48, 12), d), mats.aerocraftCanopy, [0, 0, 0.12], [Math.PI / 2, 0, 0]);
  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.15, 1.95, 0.045), d);
  const tipGlowGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.18, 0.05), d);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI * 2) / 3;
    addPart(arm, bladeGeo, mats.aerocraftHull, [0, 0.98, 0], [0, 0.2, 0]);
    addPart(arm, tipGlowGeo, mats.amberLedStrip, [0, 1.9, 0], [0, 0.2, 0]);
    blades.add(arm);
  }
  g.add(blades);
  return { group: g, blades };
}

function buildFutureLodge(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Cantilevered twin-slab executive pavilion with recessed amber glass levels
  addPart(g, trackGeo(new THREE.BoxGeometry(2.7, 0.24, 2.15), d), mats.brutalistSlate, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.25, 0.72, 1.75), d), mats.amberGlass, [0, 0.6, 0]);
  // Mid cantilevered wing with champagne-amber perimeter ribbon
  addPart(g, trackGeo(new THREE.BoxGeometry(3.05, 0.14, 2.42), d), mats.brutalistSlate, [0.1, 1.02, 0.16]);
  addPart(g, trackGeo(new THREE.BoxGeometry(3.07, 0.045, 2.44), d), mats.amberLedStrip, [0.1, 1.0, 0.16]);
  // Upper fluted monolith wing
  addPart(g, trackGeo(new THREE.BoxGeometry(2.45, 1.15, 1.82), d), mats.flutedBasalt, [-0.08, 1.66, -0.08]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.1, 0.42, 1.56), d), mats.amberGlass, [-0.08, 2.42, -0.08]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.65, 0.14, 2.02), d), mats.brutalistSlate, [-0.08, 2.7, -0.04]);
  return g;
}

function buildFutureStudyHall(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Brutalist-zen circular sanctuary academy with fluted drum & warm amber colonnade
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.5, 1.62, 0.24, 20), d), mats.brutalistSlate, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.22, 1.28, 0.85, 20), d), mats.amberGlass, [0, 0.66, 0]);
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.92, 0.22), d);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    addPart(g, pillarGeo, mats.flutedBasalt, [Math.cos(ang) * 1.26, 0.68, Math.sin(ang) * 1.26], [0, -ang, 0]);
  }
  // Floating ring slab + upper fluted cylinder
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.58, 1.58, 0.14, 22), d), mats.brutalistSlate, [0, 1.16, 0]);
  addPart(g, trackGeo(new THREE.TorusGeometry(1.58, 0.032, 8, 24), d), mats.amberLedStrip, [0, 1.14, 0], [Math.PI / 2, 0, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.12, 1.16, 1.28, 20), d), mats.flutedBasalt, [0, 1.86, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.24, 16), d), mats.amberGlass, [0, 2.6, 0]);
  return g;
}

function buildFutureShireMound(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Living green cliffside garden berm fused with cantilevered dark basalt sky-pod
  addPart(g, trackGeo(new THREE.SphereGeometry(1.52, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), d), mats.mossRoof, [0, -0.04, 0], [0, 0, 0], [1.14, 0.86, 1.02]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.1, 0.16, 1.68), d), mats.brutalistSlate, [0, 0.86, 0.35]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.12, 0.045, 1.7), d), mats.amberLedStrip, [0, 0.84, 0.35]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.55, 0.68, 1.25), d), mats.amberGlass, [0, 1.26, 0.22]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.85, 0.45, 1.48), d), mats.flutedBasalt, [0, 1.8, 0.14]);
  return g;
}

function buildFutureWatermill(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { group: THREE.Group; wheel: THREE.Group } {
  const g = new THREE.Group();
  // Cantilevered hydro-pavilion projecting over riverbank with warm under-deck glow
  addPart(g, trackGeo(new THREE.BoxGeometry(2.45, 0.24, 1.92), d), mats.brutalistSlate, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.08, 0.72, 1.56), d), mats.amberGlass, [0, 0.6, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.68, 0.14, 2.08), d), mats.brutalistSlate, [0, 1.02, 0.12]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.7, 0.045, 2.1), d), mats.amberLedStrip, [0, 1.0, 0.12]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.18, 0.86, 1.62), d), mats.flutedBasalt, [-0.08, 1.52, -0.08]);

  const wheel = new THREE.Group();
  wheel.position.set(1.28, 0.88, 0);
  const rimGeo = trackGeo(new THREE.TorusGeometry(0.7, 0.065, 8, 20), d);
  addPart(wheel, rimGeo, mats.aerocraftHull, [0, 0, 0], [0, Math.PI / 2, 0]);
  addPart(wheel, rimGeo, mats.aerocraftHull, [0.22, 0, 0], [0, Math.PI / 2, 0]);
  addPart(wheel, trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 10), d), mats.brutalistSlate, [0.05, 0, 0], [0, 0, Math.PI / 2]);
  const paddleGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.05, 0.22), d);
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    addPart(wheel, paddleGeo, mats.amberLedStrip, [0.11, Math.sin(angle) * 0.68, Math.cos(angle) * 0.68], [-angle, 0, 0]);
  }
  g.add(wheel);
  return { group: g, wheel };
}

function buildFutureCastle(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Hero Tokyo Citadel Monolith (directly modeled after reference image):
  // Sculpted cliff plinth + lower illuminated deck + middle glowing lounges + towering fluted monolith with tall arched cutout + sweeping cantilevered aerocraft sky-deck!
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.75, 2.25, 0.42, 12), d), mats.brutalistSlate, [0, 0.21, 0]);

  // Lower cantilevered terrace apron with crisp warm champagne LED strip
  addPart(g, trackGeo(new THREE.BoxGeometry(3.4, 0.14, 3.05), d), mats.brutalistSlate, [0.15, 0.52, 0.45]);
  addPart(g, trackGeo(new THREE.BoxGeometry(3.42, 0.045, 3.07), d), mats.amberLedStrip, [0.15, 0.5, 0.45]);

  // Lower fluted core block
  addPart(g, trackGeo(new THREE.BoxGeometry(2.75, 0.92, 2.25), d), mats.flutedBasalt, [-0.15, 1.04, -0.1]);

  // Double-height recessed warm amber glass lounges
  addPart(g, trackGeo(new THREE.BoxGeometry(2.55, 0.72, 2.05), d), mats.amberGlass, [-0.1, 1.85, 0]);

  // Sweeping horizontal cantilevered sky-deck projecting forward (+Z & +X) like the photo!
  addPart(g, trackGeo(new THREE.BoxGeometry(4.15, 0.15, 3.45), d), mats.brutalistSlate, [0.45, 2.26, 0.55]);
  addPart(g, trackGeo(new THREE.BoxGeometry(4.17, 0.05, 3.47), d), mats.amberLedStrip, [0.45, 2.24, 0.55]);

  // Tiny sculpted pine tree nestled on the sky-deck edge (like the tree on the terrace in the photo)
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.05, 0.07, 0.36, 6), d), mats.timberDark, [1.85, 2.5, 1.45]);
  addPart(g, trackGeo(new THREE.DodecahedronGeometry(0.24, 0), d), mats.bushFoliage, [1.85, 2.75, 1.45], [0, 0, 0], [1.2, 0.8, 1.2]);

  // Upper grand vertical fluted basalt monolith rising cleanly with curved vertical arch recess
  addPart(g, trackGeo(new THREE.BoxGeometry(2.65, 2.45, 2.08), d), mats.flutedBasalt, [-0.15, 3.56, -0.18]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.52, 0.52, 1.75, 16), d), mats.brutalistSlate, [-0.15, 3.85, 0.74]);
  addPart(g, trackGeo(new THREE.SphereGeometry(0.52, 16, 10), d), mats.brutalistSlate, [-0.15, 2.98, 0.74]);

  // Crown accent mast
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.03, 0.05, 0.65, 8), d), mats.aerocraftHull, [-0.15, 5.1, -0.18]);
  return g;
}

export function buildModernByArchitecture(
  arch: HutArchitecture,
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { group: THREE.Group; windmillBlades?: THREE.Group; waterwheel?: THREE.Group } {
  switch (arch) {
    case 'well':
      return { group: buildModernWell(mats, d) };
    case 'cottage':
      return { group: buildModernCottage(mats, d) };
    case 'watchtower':
      return { group: buildModernWatchtower(mats, d) };
    case 'workshop':
      return { group: buildModernWorkshop(mats, d) };
    case 'windmill': {
      const { group, blades } = buildModernWindmill(mats, d);
      return { group, windmillBlades: blades };
    }
    case 'lodge':
      return { group: buildModernLodge(mats, d) };
    case 'studyhall':
      return { group: buildModernStudyHall(mats, d) };
    case 'shiremound':
      return { group: buildModernShireMound(mats, d) };
    case 'watermill': {
      const { group, wheel } = buildModernWatermill(mats, d);
      return { group, waterwheel: wheel };
    }
    case 'castle':
      return { group: buildModernCastle(mats, d) };
    case 'gallery':
    case 'observatory':
      return { group: buildModernStudyHall(mats, d) };
  }
}

export function buildEveningByArchitecture(
  arch: HutArchitecture,
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): {
  group: THREE.Group;
  windmillBlades?: THREE.Group;
  waterwheel?: THREE.Group;
} {
  switch (arch) {
    case 'well':
      return { group: buildFutureWell(mats, d) };
    case 'cottage':
      return { group: buildFutureCottage(mats, d) };
    case 'watchtower':
      return { group: buildFutureWatchtower(mats, d) };
    case 'workshop':
      return { group: buildFutureWorkshop(mats, d) };
    case 'windmill': {
      const { group, blades } = buildFutureWindmill(mats, d);
      return { group, windmillBlades: blades };
    }
    case 'lodge':
      return { group: buildFutureLodge(mats, d) };
    case 'studyhall':
      return { group: buildFutureStudyHall(mats, d) };
    case 'shiremound':
      return { group: buildFutureShireMound(mats, d) };
    case 'watermill': {
      const { group, wheel } = buildFutureWatermill(mats, d);
      return { group, waterwheel: wheel };
    }
    case 'castle':
      return { group: buildFutureCastle(mats, d) };
    case 'gallery':
    case 'observatory':
      return { group: buildFutureStudyHall(mats, d) };
  }
}

// =========================================================================
// STABLE & STREETLAMPS ERA VARIANTS
// =========================================================================

export function buildModernStable(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  addPart(g, trackGeo(new THREE.BoxGeometry(2.05, 0.08, 1.65), d), mats.modernCharcoal, [0, 0.04, 0]);
  const colGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.56, 8), d);
  for (const [px, pz] of [
    [-0.9, -0.68],
    [0.9, -0.68],
    [-0.9, 0.68],
    [0.9, 0.68],
  ]) {
    addPart(g, colGeo, mats.modernSteel, [px, 0.78, pz]);
  }
  addPart(g, trackGeo(new THREE.BoxGeometry(1.9, 1.32, 0.1), d), mats.modernConcrete, [0, 0.7, -0.7]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.1, 1.24, 1.4), d), mats.modernWood, [-0.92, 0.68, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.1, 1.24, 1.4), d), mats.modernWood, [0.92, 0.68, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.26, 0.12, 1.9), d), mats.modernCharcoal, [0, 1.64, 0], [0.1, 0, 0]);
  addPart(g, trackGeo(new THREE.SphereGeometry(0.09, 8, 8), d), mats.windowGlow, [0.9, 1.42, 0.72]);
  return g;
}

export function buildEveningStable(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Cantilevered dark basalt hovercraft sky-deck dock with champagne-amber perimeter LED strip
  addPart(g, trackGeo(new THREE.BoxGeometry(2.45, 0.12, 2.2), d), mats.brutalistSlate, [0, 0.06, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.47, 0.04, 2.22), d), mats.amberLedStrip, [0, 0.08, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.25, 1.35, 0.42), d), mats.flutedBasalt, [0, 0.78, -0.92]);
  // Overhanging aerodynamic dock shelter canopy
  addPart(g, trackGeo(new THREE.BoxGeometry(2.55, 0.14, 2.1), d), mats.brutalistSlate, [0, 1.54, -0.15]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.57, 0.04, 2.12), d), mats.amberLedStrip, [0, 1.52, -0.15]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.75, 0.35, 0.12), d), mats.amberGlass, [0, 1.05, -0.7]);
  return g;
}

export function buildModernLamp(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const lamp = new THREE.Group();
  // Tall forest-green city light pole + cantilevered arm + warm luminaire + traffic signal head (from Valenport photo)
  addPart(lamp, trackGeo(new THREE.CylinderGeometry(0.055, 0.08, 0.24, 8), d), mats.modernPoleGreen, [0, 0.12, 0]);
  addPart(lamp, trackGeo(new THREE.CylinderGeometry(0.032, 0.045, 1.75, 8), d), mats.modernPoleGreen, [0, 0.98, 0]);
  addPart(lamp, trackGeo(new THREE.BoxGeometry(0.38, 0.045, 0.055), d), mats.modernPoleGreen, [0.16, 1.82, 0]);
  addPart(lamp, trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 0.06, 10), d), mats.modernPoleGreen, [0.34, 1.78, 0]);
  addPart(lamp, trackGeo(new THREE.SphereGeometry(0.05, 8, 8), d), mats.windowGlow, [0.34, 1.73, 0]);
  // Compact traffic signal housing mounted mid-pole
  addPart(lamp, trackGeo(new THREE.BoxGeometry(0.08, 0.24, 0.08), d), mats.modernCharcoal, [-0.05, 1.32, 0]);
  return lamp;
}

export function buildEveningLamp(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const lamp = new THREE.Group();
  // Sleek dark-basalt low architectural bollard & warm champagne light fin
  addPart(lamp, trackGeo(new THREE.BoxGeometry(0.14, 0.72, 0.14), d), mats.brutalistSlate, [0, 0.36, 0]);
  addPart(lamp, trackGeo(new THREE.BoxGeometry(0.16, 0.18, 0.16), d), mats.amberLedStrip, [0, 0.72, 0]);
  addPart(lamp, trackGeo(new THREE.BoxGeometry(0.16, 0.06, 0.16), d), mats.brutalistSlate, [0, 0.83, 0]);
  return lamp;
}

// =========================================================================
// EXTRA PROCEDURAL ANIMALS: COWS, DUCKS & SOARING BIRDS
// =========================================================================

export function buildCowMesh(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { root: THREE.Group; body: THREE.Group; headPivot: THREE.Group; legs: THREE.Group[] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Rounded bovine barrel torso, organic hide patches, pink udder & hanging tail
  addPart(body, trackGeo(new THREE.CapsuleGeometry(0.225, 0.44, 6, 12), d), mats.cowHide, [0, 0.56, 0], [Math.PI / 2, 0, 0], [1.0, 1.0, 0.96]);
  addPart(body, trackGeo(new THREE.SphereGeometry(0.225, 10, 8), d), mats.cowPatch, [0.02, 0.58, 0.08], [0, 0, 0], [1.04, 0.94, 0.85]);
  addPart(body, trackGeo(new THREE.SphereGeometry(0.205, 10, 8), d), mats.cowPatch, [-0.03, 0.57, -0.22], [0, 0, 0], [1.02, 0.92, 0.72]);
  addPart(body, trackGeo(new THREE.SphereGeometry(0.085, 8, 6), d), mats.skin, [0, 0.37, -0.18], [0, 0, 0], [1.1, 0.75, 1.0]);

  // Tail with dark brush tip
  addPart(body, trackGeo(new THREE.CylinderGeometry(0.018, 0.012, 0.34, 6), d), mats.cowHide, [0, 0.46, -0.45], [0.22, 0, 0]);
  addPart(body, trackGeo(new THREE.ConeGeometry(0.03, 0.09, 6), d), mats.cowPatch, [0, 0.29, -0.49], [Math.PI, 0, 0]);

  // Leather neck collar + brass cowbell
  addPart(body, trackGeo(new THREE.TorusGeometry(0.14, 0.018, 5, 12), d), mats.horseSaddle, [0, 0.62, 0.36], [0.45, 0, 0]);
  addPart(body, trackGeo(new THREE.ConeGeometry(0.04, 0.07, 6), d), mats.brass, [0, 0.46, 0.44]);

  // Stout tapered legs with knee joints & dark hooves
  const upperGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.042, 0.19, 8), d);
  const lowerGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.032, 0.15, 8), d);
  const hoofGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.044, 0.045, 8), d);
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [
    [-0.135, 0.26],
    [0.135, 0.26],
    [-0.135, -0.26],
    [0.135, -0.26],
  ]) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.37, lz);
    addPart(leg, upperGeo, mats.cowHide, [0, -0.09, 0]);
    addPart(leg, lowerGeo, mats.cowHide, [0, -0.24, 0]);
    addPart(leg, hoofGeo, mats.cowPatch, [0, -0.34, 0.005]);
    body.add(leg);
    legs.push(leg);
  }

  // Broad sculpted cow head, soft pink muzzle, nostrils, eyes, ears & curved horns
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.62, 0.4);
  addPart(headPivot, trackGeo(new THREE.SphereGeometry(0.135, 10, 8), d), mats.cowPatch, [0, 0.04, 0.12], [0.22, 0, 0], [0.95, 0.95, 1.15]);
  addPart(headPivot, trackGeo(new THREE.SphereGeometry(0.09, 10, 8), d), mats.skin, [0, -0.02, 0.24], [0.2, 0, 0], [1.05, 0.72, 0.85]);
  const cEyeGeo = trackGeo(new THREE.SphereGeometry(0.018, 6, 6), d);
  addPart(headPivot, cEyeGeo, mats.castIron, [-0.1, 0.08, 0.17]);
  addPart(headPivot, cEyeGeo, mats.castIron, [0.1, 0.08, 0.17]);
  const cEarGeo = trackGeo(new THREE.CapsuleGeometry(0.025, 0.07, 4, 6), d);
  addPart(headPivot, cEarGeo, mats.cowPatch, [-0.15, 0.09, 0.08], [0, 0, 1.2]);
  addPart(headPivot, cEarGeo, mats.cowPatch, [0.15, 0.09, 0.08], [0, 0, -1.2]);
  const hornGeo = trackGeo(new THREE.ConeGeometry(0.026, 0.12, 6), d);
  addPart(headPivot, hornGeo, mats.sailCanvas, [-0.095, 0.16, 0.09], [0.2, 0, 0.62]);
  addPart(headPivot, hornGeo, mats.sailCanvas, [0.095, 0.16, 0.09], [0.2, 0, -0.62]);
  body.add(headPivot);
  for (const leg of legs) mergeStaticGroupByMaterial(leg, d);
  mergeStaticGroupByMaterial(headPivot, d);
  mergeStaticGroupByMaterial(body, d, { skipObjects: new Set([...legs, headPivot]) });

  return { root, body, headPivot, legs };
}

export function buildDuckMesh(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { root: THREE.Group; tailPivot: THREE.Group } {
  const root = new THREE.Group();
  // Streamlined waterfowl hull, folded wing flanks, S-neck, green head, eyes & wide rounded bill
  addPart(root, trackGeo(new THREE.SphereGeometry(0.135, 12, 8), d), mats.duckBody, [0, 0.08, 0], [0, 0, 0], [0.85, 0.72, 1.45]);
  addPart(root, trackGeo(new THREE.SphereGeometry(0.085, 8, 6), d), mats.deerCoat, [-0.085, 0.1, -0.02], [0, -0.1, 0.15], [0.35, 0.55, 1.3]);
  addPart(root, trackGeo(new THREE.SphereGeometry(0.085, 8, 6), d), mats.deerCoat, [0.085, 0.1, -0.02], [0, 0.1, -0.15], [0.35, 0.55, 1.3]);
  addPart(root, trackGeo(new THREE.CylinderGeometry(0.042, 0.056, 0.14, 8), d), mats.duckHead, [0, 0.16, 0.12], [0.25, 0, 0]);
  addPart(root, trackGeo(new THREE.SphereGeometry(0.072, 10, 8), d), mats.duckHead, [0, 0.23, 0.15], [0, 0, 0], [0.92, 0.95, 1.08]);
  addPart(root, trackGeo(new THREE.SphereGeometry(0.012, 6, 6), d), mats.castIron, [-0.055, 0.245, 0.18]);
  addPart(root, trackGeo(new THREE.SphereGeometry(0.012, 6, 6), d), mats.castIron, [0.055, 0.245, 0.18]);
  addPart(root, trackGeo(new THREE.CapsuleGeometry(0.024, 0.06, 4, 6), d), mats.duckBeak, [0, 0.215, 0.24], [Math.PI / 2, 0, 0], [1.25, 1.0, 0.52]);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.12, -0.18);
  addPart(tailPivot, trackGeo(new THREE.ConeGeometry(0.055, 0.14, 6), d), mats.duckBody, [0, 0.04, -0.04], [-0.92, 0, 0], [1.1, 1.0, 0.55]);
  root.add(tailPivot);
  mergeStaticGroupByMaterial(root, d, { skipObjects: new Set([tailPivot]) });
  return { root, tailPivot };
}

export function buildBirdMesh(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
  isHawk = false,
): { root: THREE.Group; leftWing: THREE.Group; rightWing: THREE.Group } {
  const root = new THREE.Group();
  const s = isHawk ? 1.55 : 1.15;
  const bodyMat = isHawk ? mats.horseCoat : mats.birdFeather;
  const wingMat = isHawk ? mats.deerCoat : mats.sailCanvas;
  const tipMat = isHawk ? mats.horseMane : mats.birdFeather;

  // Aerodynamic avian body, distinct head, eyes, curved/pointed beak & fanned tail wedge
  addPart(root, trackGeo(new THREE.CapsuleGeometry(0.056 * s, 0.14 * s, 5, 10), d), bodyMat, [0, 0, 0], [Math.PI / 2, 0, 0], [0.95, 1.0, 0.85]);
  addPart(root, trackGeo(new THREE.SphereGeometry(0.048 * s, 8, 8), d), bodyMat, [0, 0.015 * s, 0.11 * s]);
  addPart(root, trackGeo(new THREE.ConeGeometry(0.02 * s, 0.075 * s, 6), d), mats.duckBeak, [0, 0.008 * s, 0.18 * s], [Math.PI / 2 + (isHawk ? 0.18 : 0), 0, 0]);
  addPart(root, trackGeo(new THREE.CylinderGeometry(0.025 * s, 0.095 * s, 0.16 * s, 6), d), tipMat, [0, 0.008 * s, -0.17 * s], [Math.PI / 2, 0, 0], [1.15, 1.0, 0.16]);

  // Swept two-segment dihedral wings (inner covert + angled outer primary feather wingtip)
  const innerWingGeo = trackGeo(new THREE.CylinderGeometry(0.055 * s, 0.072 * s, 0.2 * s, 6), d);
  const outerWingGeo = trackGeo(new THREE.ConeGeometry(0.052 * s, 0.22 * s, 5), d);

  const leftWing = new THREE.Group();
  leftWing.position.set(-0.04 * s, 0.018 * s, 0.01 * s);
  addPart(leftWing, innerWingGeo, wingMat, [-0.1 * s, 0.01 * s, 0], [0, 0.12, Math.PI / 2 - 0.08], [0.22, 1.0, 1.0]);
  addPart(leftWing, outerWingGeo, tipMat, [-0.28 * s, 0.025 * s, -0.04 * s], [0, 0.28, Math.PI / 2 + 0.05], [0.18, 1.0, 1.0]);
  root.add(leftWing);

  const rightWing = new THREE.Group();
  rightWing.position.set(0.04 * s, 0.018 * s, 0.01 * s);
  addPart(rightWing, innerWingGeo, wingMat, [0.1 * s, 0.01 * s, 0], [0, -0.12, -Math.PI / 2 + 0.08], [0.22, 1.0, 1.0]);
  addPart(rightWing, outerWingGeo, tipMat, [0.28 * s, 0.025 * s, -0.04 * s], [0, -0.28, -Math.PI / 2 - 0.05], [0.18, 1.0, 1.0]);
  root.add(rightWing);

  mergeStaticGroupByMaterial(leftWing, d);
  mergeStaticGroupByMaterial(rightWing, d);
  mergeStaticGroupByMaterial(root, d, { skipObjects: new Set([leftWing, rightWing]) });

  return { root, leftWing, rightWing };
}

// =========================================================================
// VEHICLES PER ERA: MODERN ROADSTER CAR & EVENING CONVERTIBLE SEDAN
// =========================================================================

export interface ModernCarRig {
  root: THREE.Group;
  chassis: THREE.Group;
  wheels: THREE.Group[];
  driver: THREE.Group;
}

export function buildModernCar(mats: VillageMaterials, d: THREE.BufferGeometry[]): ModernCarRig {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  // Sleek convertible coupe body
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.92, 0.28, 1.88), d), mats.carPaint, [0, 0.34, 0]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.84, 0.18, 0.65), d), mats.carPaint, [0, 0.5, 0.56]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.84, 0.2, 0.55), d), mats.carPaint, [0, 0.52, -0.58]);
  // Dark interior cockpit bay
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.76, 0.12, 0.68), d), mats.modernCharcoal, [0, 0.44, -0.02]);
  // Raked windshield & roll hoop
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.82, 0.28, 0.06), d), mats.modernGlass, [0, 0.66, 0.28], [-0.46, 0, 0]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.82, 0.06, 0.12), d), mats.modernSteel, [0, 0.58, -0.34]);
  // Bumpers
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.96, 0.1, 0.12), d), mats.modernSteel, [0, 0.24, 0.94]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.96, 0.1, 0.12), d), mats.modernSteel, [0, 0.24, -0.94]);
  // Glowing headlights & red taillights
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.18, 0.1, 0.06), d), mats.windowGlow, [-0.3, 0.36, 0.95]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.18, 0.1, 0.06), d), mats.windowGlow, [0.3, 0.36, 0.95]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.2, 0.09, 0.06), d), mats.fireFlame, [-0.28, 0.38, -0.95]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.2, 0.09, 0.06), d), mats.fireFlame, [0.28, 0.38, -0.95]);

  // 4 spinning wheels
  const wheels: THREE.Group[] = [];
  const tireGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 14), d);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.15, 10), d);
  for (const [wx, wz] of [
    [-0.48, 0.6],
    [0.48, 0.6],
    [-0.48, -0.6],
    [0.48, -0.6],
  ]) {
    const w = new THREE.Group();
    w.position.set(wx, 0.22, wz);
    addPart(w, tireGeo, mats.modernCharcoal, [0, 0, 0], [0, 0, Math.PI / 2]);
    addPart(w, rimGeo, mats.modernSteel, [0, 0, 0], [0, 0, Math.PI / 2]);
    chassis.add(w);
    wheels.push(w);
  }

  // Explorer seated inside open car cockpit
  const driver = new THREE.Group();
  driver.position.set(0, 0.44, -0.04);
  addPart(driver, trackGeo(new THREE.BoxGeometry(0.32, 0.36, 0.2), d), mats.walkerJacket, [0, 0.18, 0]);
  addPart(driver, trackGeo(new THREE.SphereGeometry(0.145, 10, 10), d), mats.skin, [0, 0.48, 0.02]);
  addPart(
    driver,
    trackGeo(new THREE.SphereGeometry(0.155, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), d),
    mats.walkerHair,
    [0, 0.5, 0.01],
  );
  addPart(driver, trackGeo(new THREE.BoxGeometry(0.22, 0.036, 0.14), d), mats.timberDark, [0, 0.54, 0.13]);
  // Arms holding steering wheel
  addPart(driver, trackGeo(new THREE.BoxGeometry(0.09, 0.28, 0.09), d), mats.walkerJacket, [-0.18, 0.22, 0.14], [-1.05, 0, 0.1]);
  addPart(driver, trackGeo(new THREE.BoxGeometry(0.09, 0.28, 0.09), d), mats.walkerJacket, [0.18, 0.22, 0.14], [-1.05, 0, -0.1]);
  chassis.add(driver);

  return { root, chassis, wheels, driver };
}

export type EveningCarRig = ModernCarRig;

export function buildEveningCar(mats: VillageMaterials, d: THREE.BufferGeometry[]): EveningCarRig {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  // Sleek sculpted metallic delta-wing aerocraft (inspired directly by the hovercraft on the deck in the photo)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 1.25); // sharp aerodynamic nose (+Z forward)
  wingShape.quadraticCurveTo(0.22, 0.35, 1.02, -0.62); // swept starboard delta edge
  wingShape.quadraticCurveTo(0.45, -0.78, 0.16, -1.08);
  wingShape.lineTo(-0.16, -1.08);
  wingShape.quadraticCurveTo(-0.45, -0.78, -1.02, -0.62); // swept port delta edge
  wingShape.quadraticCurveTo(-0.22, 0.35, 0, 1.25);

  const deltaGeo = trackGeo(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 2,
    }),
    d,
  );
  deltaGeo.rotateX(Math.PI / 2);
  addPart(chassis, deltaGeo, mats.aerocraftHull, [0, 0.42, 0]);

  // Sculpted dorsal spine & forward-swept sleek fin (signature profile from reference craft)
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.24, 0.24, 1.48), d), mats.aerocraftHull, [0, 0.48, -0.14]);
  const spineShape = new THREE.Shape();
  spineShape.moveTo(-0.55, 0);
  spineShape.quadraticCurveTo(-0.1, 0.44, 0.45, 0.46);
  spineShape.quadraticCurveTo(0.15, 0.3, -0.25, 0.04);
  spineShape.closePath();
  const spineGeo = trackGeo(
    new THREE.ExtrudeGeometry(spineShape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 }),
    d,
  );
  spineGeo.rotateY(-Math.PI / 2);
  addPart(chassis, spineGeo, mats.aerocraftHull, [0.03, 0.52, -0.12]);

  // Smoked obsidian cockpit canopy + open/tinted top
  addPart(chassis, trackGeo(new THREE.SphereGeometry(0.26, 14, 10), d), mats.aerocraftCanopy, [0, 0.56, 0.22], [0, 0, 0], [0.85, 0.65, 1.9]);
  // Twin low-slung hover intake pods + warm champagne under-thruster strips
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.22, 0.14, 0.72), d), mats.brutalistSlate, [-0.38, 0.32, -0.18]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.22, 0.14, 0.72), d), mats.brutalistSlate, [0.38, 0.32, -0.18]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.18, 0.05, 0.52), d), mats.amberLedStrip, [-0.38, 0.24, -0.22]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.18, 0.05, 0.52), d), mats.amberLedStrip, [0.38, 0.24, -0.22]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.24, 0.06, 0.06), d), mats.amberLedStrip, [0, 0.38, -1.06]);

  // Explorer pilot visible through open/glass cockpit bay
  const driver = new THREE.Group();
  driver.position.set(0, 0.42, 0.18);
  addPart(driver, trackGeo(new THREE.BoxGeometry(0.26, 0.28, 0.16), d), mats.walkerJacket, [0, 0.14, 0]);
  addPart(driver, trackGeo(new THREE.SphereGeometry(0.125, 10, 10), d), mats.skin, [0, 0.38, 0.02]);
  addPart(
    driver,
    trackGeo(new THREE.SphereGeometry(0.135, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), d),
    mats.walkerHair,
    [0, 0.4, 0.01],
  );
  chassis.add(driver);

  return { root, chassis, wheels: [], driver };
}

// =========================================================================
// ERA BRIDGES & DISTINCT ENVIRONMENT PROPS
// =========================================================================

export function buildModernBridge(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const bridge = new THREE.Group();
  bridge.position.set(-2.5, 0.0, 15.3);
  bridge.rotation.y = 0.12;
  // Crisp limestone concrete deck + sunlit medium asphalt roadway + forest-green city railings
  addPart(bridge, trackGeo(new THREE.BoxGeometry(2.15, 0.22, 3.3), d), mats.modernConcrete, [0, 0.34, 0]);
  addPart(bridge, trackGeo(new THREE.BoxGeometry(1.78, 0.05, 3.24), d), mats.modernAsphalt, [0, 0.46, 0]);
  const railPostGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.65, 0.08), d);
  const railBarGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.06, 3.24), d);
  for (const sx of [-0.98, 0.98]) {
    addPart(bridge, railPostGeo, mats.modernPoleGreen, [sx, 0.72, -1.35]);
    addPart(bridge, railPostGeo, mats.modernPoleGreen, [sx, 0.72, 0]);
    addPart(bridge, railPostGeo, mats.modernPoleGreen, [sx, 0.72, 1.35]);
    addPart(bridge, railBarGeo, mats.modernPoleGreen, [sx, 1.02, 0]);
  }
  addPart(bridge, trackGeo(new THREE.SphereGeometry(0.09, 8, 8), d), mats.windowGlow, [-0.98, 1.12, 0]);
  addPart(bridge, trackGeo(new THREE.SphereGeometry(0.09, 8, 8), d), mats.windowGlow, [0.98, 1.12, 0]);
  return bridge;
}

export function buildEveningBridge(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const bridge = new THREE.Group();
  bridge.position.set(-2.5, 0.0, 15.3);
  bridge.rotation.y = 0.12;
  // Minimalist cantilevered dark-slate deck bridge with warm champagne-amber edge strips (like distant canyon bridge in photo)
  addPart(bridge, trackGeo(new THREE.BoxGeometry(2.25, 0.18, 3.4), d), mats.brutalistSlate, [0, 0.42, 0]);
  addPart(bridge, trackGeo(new THREE.BoxGeometry(2.29, 0.045, 3.42), d), mats.amberLedStrip, [0, 0.4, 0]);
  addPart(bridge, trackGeo(new THREE.BoxGeometry(1.65, 0.36, 0.45), d), mats.flutedBasalt, [0, 0.18, -1.45]);
  addPart(bridge, trackGeo(new THREE.BoxGeometry(1.65, 0.36, 0.45), d), mats.flutedBasalt, [0, 0.18, 1.45]);
  const parapetGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.24, 3.38), d);
  addPart(bridge, parapetGeo, mats.flutedBasalt, [-1.04, 0.62, 0]);
  addPart(bridge, parapetGeo, mats.flutedBasalt, [1.04, 0.62, 0]);
  return bridge;
}

export function buildModernEnvironmentProps(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): THREE.Group {
  const group = new THREE.Group();

  // Trimmed rectangular concrete hedge boxes & lush green boulevard street trees (from Valenport photo)
  const planterBoxGeo = trackGeo(new THREE.BoxGeometry(1.38, 0.22, 0.62), d);
  const hedgeGeo = trackGeo(new THREE.BoxGeometry(1.24, 0.34, 0.48), d);
  const treePlanterGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.62, 0.24, 10), d);
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.13, 1.35, 8), d);
  const canopyGeo = trackGeo(new THREE.IcosahedronGeometry(0.76, 1), d);

  const cityTreeSpots: [number, number, number][] = [
    [-2.7, -2.7, 0.95],
    [2.7, -2.7, 1.0],
    [-2.7, 2.7, 0.95],
    [2.7, 2.7, 1.0],
    [-9.5, -8.5, 1.05],
    [9.8, -8.5, 1.05],
    [10.2, 4.8, 1.0],
    [-8.6, 5.2, 1.02],
    [0.2, -11.5, 1.1],
    [16.5, -14.0, 1.12],
    [-16.5, -12.0, 1.1],
    [-17.2, 4.0, 1.05],
    [18.2, 8.2, 1.1],
    [-8.2, 14.2, 1.0],
    [5.6, 12.2, 1.05],
  ];

  for (const [px, pz, s] of cityTreeSpots) {
    const t = new THREE.Group();
    t.position.set(px, 0, pz);
    t.scale.setScalar(s);
    addPart(t, treePlanterGeo, mats.modernConcrete, [0, 0.12, 0]);
    addPart(t, trunkGeo, mats.timberDark, [0, 0.84, 0]);
    addPart(t, canopyGeo, mats.bushFoliage, [0, 1.85, 0], [0, px, 0], [1.08, 0.88, 1.08]);
    group.add(t);
  }

  // Sunlit concrete boulevard planter boxes with manicured rectangular hedges
  for (const [hx, hz, ry] of [
    [-4.3, 0, Math.PI / 2],
    [4.3, 0, Math.PI / 2],
    [0, -4.5, 0],
    [0, 4.5, 0],
    [8.2, -14.2, 0.3],
    [-10.4, 0.8, 0],
  ] as [number, number, number][]) {
    const p = new THREE.Group();
    p.position.set(hx, 0, hz);
    p.rotation.y = ry;
    addPart(p, planterBoxGeo, mats.modernConcrete, [0, 0.11, 0]);
    const h = addPart(p, hedgeGeo, mats.bushFoliage, [0, 0.34, 0]);
    h.receiveShadow = true;
    group.add(p);
  }

  // Outer-district Valenport financial skyline backdrop towers (clear of roads & stop doorways)
  const bgGlassTowers: [number, number, number, number, number, boolean][] = [
    [-19.2, -14.8, 2.5, 4.4, 2.2, false],
    [0.2, -19.8, 2.4, 5.2, 2.1, true],
    [19.6, -15.4, 2.6, 4.8, 2.3, false],
    [21.4, -2.5, 2.3, 4.2, 2.3, true],
    [-20.8, 1.8, 2.4, 3.8, 2.1, false],
  ];
  for (const [tx, tz, w, h, dLen, striped] of bgGlassTowers) {
    const b = new THREE.Group();
    b.position.set(tx, 0, tz);
    addPart(b, trackGeo(new THREE.BoxGeometry(w + 0.35, 0.35, dLen + 0.35), d), mats.modernConcrete, [0, 0.175, 0]);
    addPart(
      b,
      trackGeo(new THREE.BoxGeometry(w, h, dLen), d),
      striped ? mats.modernStriped : mats.modernGlass,
      [0, h * 0.5 + 0.35, 0],
    );
    addPart(b, trackGeo(new THREE.BoxGeometry(w + 0.08, 0.18, dLen + 0.08), d), mats.modernCharcoal, [0, h + 0.44, 0]);
    group.add(b);
  }

  return group;
}

export function buildEveningEnvironmentProps(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): THREE.Group {
  const group = new THREE.Group();

  // Rocky coastal cliff outcrops & tiered windswept Japanese pines + dark basalt light bollards
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(0.85, 0), d);
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 1.5, 7), d);
  const padGeo = trackGeo(new THREE.CylinderGeometry(0.75, 0.88, 0.24, 9), d);
  const bollardBaseGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.45, 0.16), d);
  const bollardGlowGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.08, 0.18), d);

  const zenPineSpots: [number, number, number][] = [
    [-4.2, -3.8, 1.0],
    [2.8, -2.6, 0.95],
    [-2.8, 2.8, 0.95],
    [3.8, -9.2, 1.1],
    [-9.8, -3.5, 1.05],
    [10.8, -7.2, 1.12],
    [12.2, 8.2, 1.08],
    [-3.4, 5.2, 0.95],
    [-12.2, 4.2, 1.12],
    [-18.0, -11.4, 1.25],
    [18.2, -5.6, 1.2],
    [-1.2, -16.8, 1.28],
    [9.4, -17.0, 1.2],
    [-18.6, 2.2, 1.22],
    [17.8, 10.6, 1.18],
    [-9.4, 13.6, 1.1],
    [2.6, 13.4, 1.15],
  ];

  for (const [px, pz, s] of zenPineSpots) {
    const t = new THREE.Group();
    t.position.set(px, 0, pz);
    t.scale.setScalar(s);
    addPart(t, rockGeo, mats.brutalistSlate, [0, 0.18, 0], [0, px * 0.7, 0], [1.15, 0.48, 0.95]);
    addPart(t, trunkGeo, mats.timberDark, [0, 0.9, 0], [0.08, 0, -0.06]);
    addPart(t, padGeo, mats.bushFoliage, [-0.28, 1.65, 0.12], [0, 0, 0.08], [0.95, 0.9, 0.95]);
    addPart(t, padGeo, mats.bushFoliage, [0.22, 1.98, -0.08], [0, 0, -0.06], [0.76, 0.85, 0.76]);
    group.add(t);
  }

  // Sculpted dark coastal cliff rocks flanking the stream cove
  for (const [rx, rz, rs] of [
    [-7.8, 14.5, 1.3],
    [5.2, 12.6, 1.25],
    [17.4, 9.2, 1.35],
    [-17.4, 15.2, 1.4],
  ] as [number, number, number][]) {
    addPart(group, rockGeo, mats.flutedBasalt, [rx, 0.32, rz], [0.2, rx, 0], [rs * 1.4, rs * 0.75, rs]);
  }

  // Warm champagne-amber bollard beacons around plaza & Citadel sky-port
  for (const [bx, bz] of [
    [-2.5, -2.5],
    [2.5, -2.5],
    [-2.5, 2.5],
    [2.5, 2.5],
    [-10.6, -13.6],
    [-16.4, -13.6],
  ] as [number, number][]) {
    addPart(group, bollardBaseGeo, mats.brutalistSlate, [bx, 0.22, bz]);
    addPart(group, bollardGlowGeo, mats.amberLedStrip, [bx, 0.46, bz]);
  }

  return group;
}

export interface PovCockpitRig {
  root: THREE.Group;
  dayGroup: THREE.Group;
  dayHeadPivot: THREE.Group;
  dayHandsPivot: THREE.Group;
  dayLeftEar: THREE.Group;
  dayRightEar: THREE.Group;
  afternoonGroup: THREE.Group;
  afternoonWheelPivot: THREE.Group;
  eveningGroup: THREE.Group;
  eveningYokePivot: THREE.Group;
  updateGauge: (
    speedKmh: number,
    distRemM: number,
    dir: 'straight' | 'left' | 'right' | 'landmark' | 'arrive',
    era: 'day' | 'afternoon' | 'evening',
  ) => void;
  dispose: () => void;
}

export function buildPovCockpits(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): PovCockpitRig {
  const root = new THREE.Group();
  root.visible = false;

  const extraTextures: THREE.Texture[] = [];
  const extraMaterials: THREE.Material[] = [];

  // Shared procedural CanvasTexture for live digital speedometer / turn readout in 3D cockpit
  const gaugeCanvas = document.createElement('canvas');
  gaugeCanvas.width = 256;
  gaugeCanvas.height = 96;
  const gCtx = gaugeCanvas.getContext('2d')!;
  const gaugeTex = new THREE.CanvasTexture(gaugeCanvas);
  gaugeTex.colorSpace = THREE.SRGBColorSpace;
  extraTextures.push(gaugeTex);

  const gaugeMat = new THREE.MeshBasicMaterial({
    map: gaugeTex,
    transparent: false,
  });
  extraMaterials.push(gaugeMat);

  const windshieldGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.12,
    roughness: 0.08,
    metalness: 0.1,
    depthWrite: false,
  });
  extraMaterials.push(windshieldGlassMat);

  const futureVisorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd7a3,
    transparent: true,
    opacity: 0.1,
    roughness: 0.08,
    metalness: 0.15,
    depthWrite: false,
  });
  extraMaterials.push(futureVisorGlassMat);

  let lastGaugeKey = '';
  const updateGauge = (
    speedKmh: number,
    distRemM: number,
    dir: 'straight' | 'left' | 'right' | 'landmark' | 'arrive',
    era: 'day' | 'afternoon' | 'evening',
  ) => {
    const key = `${speedKmh}|${distRemM}|${dir}|${era}`;
    if (key === lastGaugeKey) return;
    lastGaugeKey = key;

    const isFuture = era === 'evening';
    gCtx.fillStyle = isFuture ? '#14171c' : '#0f172a';
    gCtx.fillRect(0, 0, 256, 96);

    // Subtle top border bar
    gCtx.fillStyle = isFuture ? '#f59e0b' : '#a3e635';
    gCtx.fillRect(0, 0, 256, 5);

    // Speed readout on left
    gCtx.fillStyle = '#ffffff';
    gCtx.font = '700 42px monospace';
    gCtx.textAlign = 'left';
    gCtx.textBaseline = 'middle';
    gCtx.fillText(String(speedKmh).padStart(2, '0'), 16, 46);

    gCtx.fillStyle = '#94a3b8';
    gCtx.font = '600 16px sans-serif';
    gCtx.fillText('KM/H', 18, 76);

    // Vertical divider
    gCtx.fillStyle = 'rgba(255,255,255,0.16)';
    gCtx.fillRect(102, 16, 2, 64);

    // Direction arrow + remaining meters on right
    const arrow =
      dir === 'left'
        ? '↰'
        : dir === 'right'
          ? '↱'
          : dir === 'arrive'
            ? '⚑'
            : '↑';
    gCtx.fillStyle = isFuture ? '#fbbf24' : '#a3e635';
    gCtx.font = '700 32px sans-serif';
    gCtx.fillText(arrow, 118, 42);

    gCtx.fillStyle = '#f8fafc';
    gCtx.font = '700 24px monospace';
    gCtx.fillText(`${distRemM}m`, 156, 44);

    gCtx.fillStyle = '#94a3b8';
    gCtx.font = '500 13px sans-serif';
    gCtx.fillText(dir === 'arrive' ? 'ARRIVING' : 'ON ROUTE', 118, 74);

    gaugeTex.needsUpdate = true;
  };
  updateGauge(0, 0, 'straight', 'afternoon');

  // 1. DAY VILLAGE: First-person horseback saddle, brass bridle, moving ears & reins
  const dayGroup = new THREE.Group();
  root.add(dayGroup);

  const dayHeadPivot = new THREE.Group();
  dayHeadPivot.position.set(0, -0.34, -0.96);
  dayGroup.add(dayHeadPivot);

  addPart(dayHeadPivot, trackGeo(new THREE.BoxGeometry(0.18, 0.34, 0.22), d), mats.horseCoat, [0, -0.05, 0.06], [0.35, 0, 0]);
  addPart(dayHeadPivot, trackGeo(new THREE.BoxGeometry(0.065, 0.32, 0.09), d), mats.horseMane, [0, 0.04, 0.12], [0.35, 0, 0]);
  addPart(dayHeadPivot, trackGeo(new THREE.BoxGeometry(0.18, 0.16, 0.28), d), mats.horseCoat, [0, 0.12, -0.09], [0.24, 0, 0]);

  const dayLeftEar = new THREE.Group();
  dayLeftEar.position.set(-0.065, 0.18, -0.04);
  addPart(dayLeftEar, trackGeo(new THREE.ConeGeometry(0.032, 0.11, 6), d), mats.horseCoat, [0, 0.055, 0]);
  dayHeadPivot.add(dayLeftEar);

  const dayRightEar = new THREE.Group();
  dayRightEar.position.set(0.065, 0.18, -0.04);
  addPart(dayRightEar, trackGeo(new THREE.ConeGeometry(0.032, 0.11, 6), d), mats.horseCoat, [0, 0.055, 0]);
  dayHeadPivot.add(dayRightEar);

  // Leather bridle, cheek rings & twin reins toward hands
  addPart(dayHeadPivot, trackGeo(new THREE.BoxGeometry(0.2, 0.025, 0.025), d), mats.horseSaddle, [0, 0.12, -0.11]);
  addPart(dayHeadPivot, trackGeo(new THREE.TorusGeometry(0.02, 0.005, 6, 12), d), mats.brass, [-0.1, 0.1, -0.11], [0, Math.PI / 2, 0]);
  addPart(dayHeadPivot, trackGeo(new THREE.TorusGeometry(0.02, 0.005, 6, 12), d), mats.brass, [0.1, 0.1, -0.11], [0, Math.PI / 2, 0]);
  addPart(dayHeadPivot, trackGeo(new THREE.BoxGeometry(0.014, 0.014, 0.56), d), mats.horseSaddle, [-0.09, 0.04, 0.16], [0.18, -0.1, 0]);
  addPart(dayHeadPivot, trackGeo(new THREE.BoxGeometry(0.014, 0.014, 0.56), d), mats.horseSaddle, [0.09, 0.04, 0.16], [0.18, 0.1, 0]);

  const dayHandsPivot = new THREE.Group();
  dayHandsPivot.position.set(0, -0.27, -0.52);
  dayGroup.add(dayHandsPivot);
  addPart(dayHandsPivot, trackGeo(new THREE.BoxGeometry(0.26, 0.06, 0.09), d), mats.horseSaddle, [0, -0.06, -0.12]);
  addPart(dayHandsPivot, trackGeo(new THREE.BoxGeometry(0.065, 0.065, 0.24), d), mats.walkerJacket, [-0.15, -0.02, 0.08], [0.22, -0.18, 0]);
  addPart(dayHandsPivot, trackGeo(new THREE.BoxGeometry(0.065, 0.065, 0.24), d), mats.walkerJacket, [0.15, -0.02, 0.08], [0.22, 0.18, 0]);
  addPart(dayHandsPivot, trackGeo(new THREE.SphereGeometry(0.036, 8, 8), d), mats.skin, [-0.12, 0.01, -0.04]);
  addPart(dayHandsPivot, trackGeo(new THREE.SphereGeometry(0.036, 8, 8), d), mats.skin, [0.12, 0.01, -0.04]);

  // 2. MODERN CITY: First-person Valenport convertible car dashboard, live speed gauge, hood & windshield glass
  const afternoonGroup = new THREE.Group();
  root.add(afternoonGroup);

  addPart(afternoonGroup, trackGeo(new THREE.BoxGeometry(1.12, 0.08, 0.54), d), mats.carPaint, [0, -0.41, -1.16], [0.08, 0, 0]);
  addPart(afternoonGroup, trackGeo(new THREE.BoxGeometry(1.06, 0.16, 0.28), d), mats.modernCharcoal, [0, -0.34, -0.78]);
  // Live digital dash screen mounted cleanly in center instrument binnacle
  addPart(afternoonGroup, trackGeo(new THREE.PlaneGeometry(0.24, 0.09), d), gaugeMat, [0, -0.245, -0.665], [-0.28, 0, 0]);
  addPart(afternoonGroup, trackGeo(new THREE.BoxGeometry(0.26, 0.105, 0.02), d), mats.modernCharcoal, [0, -0.245, -0.68], [-0.28, 0, 0]);
  // Angled side A-pillars + subtle tinted windshield & side mirrors
  addPart(afternoonGroup, trackGeo(new THREE.BoxGeometry(0.038, 0.58, 0.045), d), mats.modernCharcoal, [-0.52, -0.02, -0.76], [0.42, 0, -0.14]);
  addPart(afternoonGroup, trackGeo(new THREE.BoxGeometry(0.038, 0.58, 0.045), d), mats.modernCharcoal, [0.52, -0.02, -0.76], [0.42, 0, 0.14]);
  addPart(afternoonGroup, trackGeo(new THREE.PlaneGeometry(1.04, 0.5), d), windshieldGlassMat, [0, -0.02, -0.78], [0.42, 0, 0]);
  addPart(afternoonGroup, trackGeo(new THREE.BoxGeometry(0.09, 0.055, 0.04), d), mats.carPaint, [-0.57, -0.22, -0.74]);
  addPart(afternoonGroup, trackGeo(new THREE.BoxGeometry(0.09, 0.055, 0.04), d), mats.carPaint, [0.57, -0.22, -0.74]);

  const afternoonWheelPivot = new THREE.Group();
  afternoonWheelPivot.position.set(0, -0.25, -0.54);
  afternoonWheelPivot.rotation.x = -0.34;
  afternoonGroup.add(afternoonWheelPivot);

  addPart(
    afternoonWheelPivot,
    trackGeo(new THREE.TorusGeometry(0.12, 0.017, 10, 28), d),
    mats.modernCharcoal,
    [0, 0, 0],
  );
  addPart(afternoonWheelPivot, trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.024, 12), d), mats.modernSteel, [0, 0, 0], [Math.PI / 2, 0, 0]);
  addPart(afternoonWheelPivot, trackGeo(new THREE.BoxGeometry(0.21, 0.02, 0.014), d), mats.modernSteel, [0, 0, 0]);
  addPart(afternoonWheelPivot, trackGeo(new THREE.BoxGeometry(0.022, 0.105, 0.014), d), mats.modernSteel, [0, -0.052, 0]);
  addPart(afternoonWheelPivot, trackGeo(new THREE.SphereGeometry(0.031, 8, 8), d), mats.skin, [-0.11, 0.04, 0.015]);
  addPart(afternoonWheelPivot, trackGeo(new THREE.SphereGeometry(0.031, 8, 8), d), mats.skin, [0.11, 0.04, 0.015]);
  addPart(afternoonGroup, trackGeo(new THREE.BoxGeometry(0.06, 0.06, 0.24), d), mats.walkerJacket, [-0.16, -0.29, -0.43], [0.22, -0.18, 0]);
  addPart(afternoonGroup, trackGeo(new THREE.BoxGeometry(0.06, 0.06, 0.24), d), mats.walkerJacket, [0.16, -0.29, -0.43], [0.22, 0.18, 0]);

  // 3. FUTURE TOWN: First-person Tokyo aerocraft titanium flight yoke, live holo speed screen & amber canopy
  const eveningGroup = new THREE.Group();
  root.add(eveningGroup);

  addPart(eveningGroup, trackGeo(new THREE.ConeGeometry(0.18, 0.56, 4), d), mats.aerocraftHull, [0, -0.4, -1.16], [-Math.PI / 2, Math.PI / 4, 0]);
  addPart(eveningGroup, trackGeo(new THREE.BoxGeometry(0.92, 0.12, 0.26), d), mats.brutalistSlate, [0, -0.34, -0.78]);
  addPart(eveningGroup, trackGeo(new THREE.BoxGeometry(0.46, 0.014, 0.025), d), mats.amberLedStrip, [0, -0.275, -0.68]);
  // Live holographic flight telemetry display on console
  addPart(eveningGroup, trackGeo(new THREE.PlaneGeometry(0.24, 0.09), d), gaugeMat, [0, -0.235, -0.66], [-0.32, 0, 0]);
  addPart(eveningGroup, trackGeo(new THREE.BoxGeometry(0.03, 0.55, 0.04), d), mats.brutalistSlate, [-0.54, -0.02, -0.78], [0.46, 0, -0.18]);
  addPart(eveningGroup, trackGeo(new THREE.BoxGeometry(0.03, 0.55, 0.04), d), mats.brutalistSlate, [0.54, -0.02, -0.78], [0.46, 0, 0.18]);
  addPart(eveningGroup, trackGeo(new THREE.PlaneGeometry(1.06, 0.52), d), futureVisorGlassMat, [0, -0.02, -0.8], [0.46, 0, 0]);

  const eveningYokePivot = new THREE.Group();
  eveningYokePivot.position.set(0, -0.25, -0.54);
  eveningGroup.add(eveningYokePivot);

  addPart(eveningYokePivot, trackGeo(new THREE.BoxGeometry(0.32, 0.028, 0.03), d), mats.aerocraftHull, [0, -0.01, 0]);
  addPart(eveningYokePivot, trackGeo(new THREE.BoxGeometry(0.12, 0.014, 0.034), d), mats.amberLedStrip, [0, 0.008, 0]);
  addPart(eveningYokePivot, trackGeo(new THREE.CylinderGeometry(0.02, 0.022, 0.13, 10), d), mats.brutalistSlate, [-0.155, 0.03, 0.01]);
  addPart(eveningYokePivot, trackGeo(new THREE.CylinderGeometry(0.02, 0.022, 0.13, 10), d), mats.brutalistSlate, [0.155, 0.03, 0.01]);
  addPart(eveningYokePivot, trackGeo(new THREE.SphereGeometry(0.032, 8, 8), d), mats.skin, [-0.155, 0.045, 0.025]);
  addPart(eveningYokePivot, trackGeo(new THREE.SphereGeometry(0.032, 8, 8), d), mats.skin, [0.155, 0.045, 0.025]);
  addPart(eveningGroup, trackGeo(new THREE.BoxGeometry(0.06, 0.06, 0.24), d), mats.walkerJacket, [-0.18, -0.29, -0.43], [0.22, -0.1, 0]);
  addPart(eveningGroup, trackGeo(new THREE.BoxGeometry(0.06, 0.06, 0.24), d), mats.walkerJacket, [0.18, -0.29, -0.43], [0.22, 0.1, 0]);

  return {
    root,
    dayGroup,
    dayHeadPivot,
    dayHandsPivot,
    dayLeftEar,
    dayRightEar,
    afternoonGroup,
    afternoonWheelPivot,
    eveningGroup,
    eveningYokePivot,
    updateGauge,
    dispose: () => {
      for (const t of extraTextures) t.dispose();
      for (const m of extraMaterials) m.dispose();
    },
  };
}


