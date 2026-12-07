import * as THREE from 'three';
import { HutArchitecture } from '../data/villageData';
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

// =========================================================================
// AFTERNOON: MODERN CONTEMPORARY TOWN ARCHITECTURE
// =========================================================================

function buildModernWell(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Circular marble/concrete plaza fountain
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.18, 1.24, 0.24, 24), d), mats.modernConcrete, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.CircleGeometry(1.02, 24), d), mats.water, [0, 0.25, 0], [-Math.PI / 2, 0, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.42, 0.5, 0.52, 16), d), mats.modernCharcoal, [0, 0.42, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.62, 0.56, 0.1, 16), d), mats.modernSteel, [0, 0.7, 0]);
  // Sculptural bronze arch ribs over fountain
  addPart(g, trackGeo(new THREE.TorusGeometry(0.74, 0.055, 8, 20, Math.PI), d), mats.modernCopper, [0, 0.85, 0]);
  addPart(g, trackGeo(new THREE.TorusGeometry(0.74, 0.055, 8, 20, Math.PI), d), mats.modernCopper, [0, 0.85, 0], [0, Math.PI / 2, 0]);
  addPart(g, trackGeo(new THREE.SphereGeometry(0.14, 12, 12), d), mats.windowGlow, [0, 1.64, 0]);
  return g;
}

function buildModernCottage(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Contemporary cantilevered concrete + cedar louver + glass villa
  addPart(g, trackGeo(new THREE.BoxGeometry(2.75, 0.22, 2.25), d), mats.modernCharcoal, [0, 0.11, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.4, 1.12, 1.85), d), mats.modernConcrete, [0, 0.78, 0]);
  // Floor-to-ceiling storefront glass facade
  addPart(g, trackGeo(new THREE.BoxGeometry(1.75, 0.92, 0.12), d), mats.modernGlass, [-0.15, 0.76, 0.92]);
  // Warm cedar entry frame
  addPart(g, trackGeo(new THREE.BoxGeometry(0.54, 0.98, 0.16), d), mats.modernWood, [0.82, 0.72, 0.91]);
  // Cantilevered upper floor terrace box
  addPart(g, trackGeo(new THREE.BoxGeometry(2.68, 0.98, 1.98), d), mats.modernConcrete, [0.1, 1.84, -0.06]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.9, 0.62, 0.12), d), mats.modernGlass, [0.1, 1.84, 0.92]);
  // Cedar sun louvers & sleek charcoal flat parapet
  addPart(g, trackGeo(new THREE.BoxGeometry(2.88, 0.14, 2.24), d), mats.modernCharcoal, [0.1, 2.38, -0.04]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.5, 0.45, 0.5), d), mats.modernSteel, [-0.85, 2.66, -0.5]);
  return g;
}

function buildModernWatchtower(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Sleek cylindrical glass & brushed steel observatory tower
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.38, 1.48, 0.3, 18), d), mats.modernCharcoal, [0, 0.15, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.02, 1.1, 1.35, 16), d), mats.modernConcrete, [0, 0.95, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.06, 1.06, 1.35, 16), d), mats.modernGlass, [0, 2.32, 0]);
  // Horizontal steel floor mullions
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.16, 1.16, 0.12, 16), d), mats.modernSteel, [0, 1.65, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.22, 1.16, 0.18, 16), d), mats.modernCharcoal, [0, 3.04, 0]);
  // Crown glass dome & telemetry dish mast
  addPart(g, trackGeo(new THREE.SphereGeometry(0.86, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), d), mats.modernSteel, [0, 3.12, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.035, 0.05, 0.72, 8), d), mats.modernCopper, [0, 4.18, 0]);
  // Glass entrance lobby
  addPart(g, trackGeo(new THREE.BoxGeometry(0.75, 0.92, 0.35), d), mats.modernGlass, [0, 0.62, 1.06]);
  return g;
}

function buildModernWorkshop(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Modern design studio with sawtooth clerestory skylights & cedar cladding
  addPart(g, trackGeo(new THREE.BoxGeometry(2.7, 0.24, 2.05), d), mats.modernCharcoal, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.5, 1.38, 1.82), d), mats.modernConcrete, [0, 0.92, 0]);
  // Sawtooth roof modules
  for (const sx of [-0.72, 0.1, 0.92]) {
    addPart(g, trackGeo(new THREE.BoxGeometry(0.82, 0.45, 1.88), d), mats.modernCharcoal, [sx, 1.82, 0], [0, 0, -0.34]);
    addPart(g, trackGeo(new THREE.BoxGeometry(0.08, 0.36, 1.76), d), mats.modernGlass, [sx + 0.36, 1.86, 0]);
  }
  addPart(g, trackGeo(new THREE.BoxGeometry(1.35, 0.98, 0.12), d), mats.modernGlass, [0.4, 0.88, 0.91]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.68, 1.02, 0.18), d), mats.modernWood, [-0.7, 0.75, 0.9]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.15, 0.08, 0.68), d), mats.modernSteel, [-0.55, 1.34, 1.2]);
  return g;
}

function buildModernWindmill(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { group: THREE.Group; blades: THREE.Group } {
  const g = new THREE.Group();
  // Sleek modern architectural eco-hub + white conical wind turbine tower
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.32, 1.46, 0.28, 18), d), mats.modernCharcoal, [0, 0.14, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.12, 1.24, 0.85, 16), d), mats.modernGlass, [0, 0.68, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.32, 0.64, 2.35, 16), d), mats.modernConcrete, [0, 2.25, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.72, 12), d), mats.modernSteel, [0, 3.45, 0.16], [Math.PI / 2, 0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.64, 0.82, 0.22), d), mats.modernWood, [0, 0.58, 1.16]);

  const blades = new THREE.Group();
  blades.position.set(0, 3.45, 0.56);
  const noseGeo = trackGeo(new THREE.ConeGeometry(0.22, 0.42, 12), d);
  addPart(blades, noseGeo, mats.modernCopper, [0, 0, 0.12], [Math.PI / 2, 0, 0]);

  const aeroBladeGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.9, 0.045), d);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI * 2) / 3;
    addPart(arm, aeroBladeGeo, mats.modernConcrete, [0, 0.96, 0], [0, 0.22, 0]);
    blades.add(arm);
  }
  g.add(blades);
  return { group: g, blades };
}

function buildModernLodge(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Contemporary glass commercial pavilion with cantilevered cedar canopy
  addPart(g, trackGeo(new THREE.BoxGeometry(2.78, 0.22, 2.15), d), mats.modernCharcoal, [0, 0.11, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.35, 1.05, 1.8), d), mats.modernGlass, [0, 0.74, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.74, 0.14, 2.18), d), mats.modernWood, [0, 1.32, 0.08]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.2, 0.98, 1.72), d), mats.modernConcrete, [0, 1.88, -0.05]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.88, 0.65, 0.12), d), mats.modernGlass, [0, 1.88, 0.84]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.58, 0.14, 1.98), d), mats.modernCharcoal, [0, 2.44, -0.04]);
  // Vertical decorative bronze fins
  const finGeo = trackGeo(new THREE.BoxGeometry(0.06, 1.0, 0.16), d);
  for (const fx of [-0.9, -0.45, 0.45, 0.9]) {
    addPart(g, finGeo, mats.modernCopper, [fx, 0.75, 0.95]);
  }
  return g;
}

function buildModernStudyHall(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Modern university library atrium with limestone columns & glass dome skylight
  addPart(g, trackGeo(new THREE.BoxGeometry(1.3, 0.18, 0.56), d), mats.modernCharcoal, [0, 0.09, 1.15]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.74, 0.24, 2.02), d), mats.modernCharcoal, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.48, 1.52, 1.76), d), mats.modernConcrete, [0, 1.0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.85, 1.15, 0.12), d), mats.modernGlass, [0, 0.96, 0.89]);
  // Architectural colonnade pillars
  const colGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 1.56, 10), d);
  for (const cx of [-1.05, -0.52, 0.52, 1.05]) {
    addPart(g, colGeo, mats.modernSteel, [cx, 1.02, 0.98]);
  }
  addPart(g, trackGeo(new THREE.BoxGeometry(2.78, 0.16, 2.08), d), mats.modernCharcoal, [0, 1.84, 0.04]);
  addPart(g, trackGeo(new THREE.SphereGeometry(0.74, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), d), mats.modernGlass, [0, 1.92, -0.05]);
  return g;
}

function buildModernShireMound(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Modern eco-botanical glass pavilion dome nestled into trimmed green lawn berm
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.58, 1.72, 0.24, 22), d), mats.modernCharcoal, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.SphereGeometry(1.38, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), d), mats.modernGlass, [0, 0.2, 0]);
  // Brushed aluminum rib rings
  addPart(g, trackGeo(new THREE.TorusGeometry(1.38, 0.045, 6, 22, Math.PI), d), mats.modernSteel, [0, 0.2, 0]);
  addPart(g, trackGeo(new THREE.TorusGeometry(1.38, 0.045, 6, 22, Math.PI), d), mats.modernSteel, [0, 0.2, 0], [0, Math.PI / 2, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.95, 0.95, 0.52), d), mats.modernWood, [0, 0.65, 1.2]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.62, 0.78, 0.12), d), mats.windowGlow, [0, 0.58, 1.44]);
  return g;
}

function buildModernWatermill(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { group: THREE.Group; wheel: THREE.Group } {
  const g = new THREE.Group();
  // Modern hydro-studio pavilion + steel turbine wheel
  addPart(g, trackGeo(new THREE.BoxGeometry(2.45, 0.28, 1.9), d), mats.modernCharcoal, [0, 0.14, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.22, 1.32, 1.66), d), mats.modernConcrete, [0, 0.94, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.62, 0.95, 0.12), d), mats.modernGlass, [0, 0.92, 0.84]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.55, 0.14, 2.02), d), mats.modernWood, [0, 1.72, 0], [0.12, 0, 0]);

  const wheel = new THREE.Group();
  wheel.position.set(1.26, 0.88, 0);
  const rimGeo = trackGeo(new THREE.TorusGeometry(0.7, 0.075, 8, 18), d);
  addPart(wheel, rimGeo, mats.modernSteel, [0, 0, 0], [0, Math.PI / 2, 0]);
  addPart(wheel, rimGeo, mats.modernSteel, [0.22, 0, 0], [0, Math.PI / 2, 0]);
  addPart(wheel, trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 10), d), mats.modernCopper, [0.05, 0, 0], [0, 0, Math.PI / 2]);
  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.05, 0.24), d);
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    addPart(wheel, bladeGeo, mats.modernCopper, [0.11, Math.sin(angle) * 0.68, Math.cos(angle) * 0.68], [-angle, 0, 0]);
  }
  g.add(wheel);
  return { group: g, wheel };
}

function buildModernCastle(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Contemporary hillside architectural estate & cultural gallery manor
  addPart(g, trackGeo(new THREE.BoxGeometry(3.6, 0.3, 3.0), d), mats.modernCharcoal, [0, 0.15, 0]);
  // Reflecting pool deck on terrace front
  addPart(g, trackGeo(new THREE.BoxGeometry(2.2, 0.08, 0.72), d), mats.water, [0, 0.32, 1.1]);
  // Left & Right modernist limestone + glass wings
  addPart(g, trackGeo(new THREE.BoxGeometry(1.15, 1.55, 2.2), d), mats.modernConcrete, [-1.05, 1.05, -0.15]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.15, 1.55, 2.2), d), mats.modernConcrete, [1.05, 1.05, -0.15]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.82, 1.15, 0.14), d), mats.modernGlass, [-1.05, 1.08, 0.94]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.82, 1.15, 0.14), d), mats.modernGlass, [1.05, 1.08, 0.94]);
  // Grand central two-story glass pavilion core
  addPart(g, trackGeo(new THREE.BoxGeometry(1.72, 2.45, 1.68), d), mats.modernGlass, [0, 1.52, -0.2]);
  addPart(g, trackGeo(new THREE.BoxGeometry(3.72, 0.15, 2.42), d), mats.modernWood, [0, 1.88, -0.15]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.96, 0.16, 1.88), d), mats.modernCharcoal, [0, 2.82, -0.2]);
  // Architectural rooftop pavilion crest
  addPart(g, trackGeo(new THREE.BoxGeometry(0.95, 0.65, 0.95), d), mats.modernConcrete, [0, 3.22, -0.2]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.035, 0.05, 0.95, 8), d), mats.modernCopper, [0, 3.95, -0.2]);
  // Entry timber bridge & bronze lanterns
  addPart(g, trackGeo(new THREE.BoxGeometry(0.9, 0.12, 0.75), d), mats.modernWood, [0, 0.34, 1.22]);
  addPart(g, trackGeo(new THREE.SphereGeometry(0.11, 10, 10), d), mats.windowGlow, [-0.58, 0.62, 1.48]);
  addPart(g, trackGeo(new THREE.SphereGeometry(0.11, 10, 10), d), mats.windowGlow, [0.58, 0.62, 1.48]);
  return g;
}

// =========================================================================
// EVENING: WARM LANTERN-LIT BRICK & LIMESTONE TOWN ARCHITECTURE
// =========================================================================

function buildEveningWell(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Illuminated stone & bronze courtyard fountain plaza
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.22, 1.32, 0.24, 16), d), mats.eveningLimestone, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.CircleGeometry(1.04, 18), d), mats.water, [0, 0.25, 0], [-Math.PI / 2, 0, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.38, 0.48, 0.62, 12), d), mats.eveningBrick, [0, 0.48, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.58, 0.52, 0.12, 14), d), mats.eveningLimestone, [0, 0.82, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 0.72, 10), d), mats.castIron, [0, 1.2, 0]);
  addPart(g, trackGeo(new THREE.SphereGeometry(0.18, 12, 12), d), mats.windowGlow, [0, 1.66, 0]);
  addPart(g, trackGeo(new THREE.ConeGeometry(0.24, 0.14, 10), d), mats.eveningSlate, [0, 1.84, 0]);
  return g;
}

function buildEveningCottage(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Cozy warm brick & limestone townhouse with dormer loft & glowing amber windows
  addPart(g, trackGeo(new THREE.BoxGeometry(2.68, 0.24, 2.15), d), mats.eveningLimestone, [0, 0.12, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.42, 1.35, 1.86), d), mats.eveningBrick, [0, 0.92, 0]);
  // Corner limestone quoins & cornice
  addPart(g, trackGeo(new THREE.BoxGeometry(2.5, 0.12, 1.94), d), mats.eveningLimestone, [0, 1.64, 0]);
  // Pitched slate roof
  const roofHalf = trackGeo(new THREE.BoxGeometry(2.74, 0.14, 1.42), d);
  addPart(g, roofHalf, mats.eveningSlate, [0, 2.16, 0.52], [0.62, 0, 0]);
  addPart(g, roofHalf, mats.eveningSlate, [0, 2.16, -0.52], [-0.62, 0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.78, 0.12, 0.16), d), mats.eveningLimestone, [0, 2.62, 0]);
  // Dormer window
  addPart(g, trackGeo(new THREE.BoxGeometry(0.68, 0.48, 0.52), d), mats.eveningLimestone, [0, 2.26, 0.68]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.46, 0.34, 0.12), d), mats.windowGlow, [0, 2.26, 0.92]);
  // Door & glowing parlor windows
  addPart(g, trackGeo(new THREE.BoxGeometry(0.62, 0.98, 0.16), d), mats.timberDark, [-0.54, 0.72, 0.92]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.88, 0.1, 0.45), d), mats.eveningSlate, [-0.54, 1.28, 1.06], [0.18, 0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.56, 0.58, 0.14), d), mats.windowGlow, [0.56, 0.96, 0.93]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.36, 0.92, 0.36), d), mats.eveningBrick, [0.76, 2.52, -0.32]);
  return g;
}

function buildEveningWatchtower(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Warm brick & limestone town clock & bell spire
  addPart(g, trackGeo(new THREE.BoxGeometry(2.35, 0.35, 2.35), d), mats.eveningLimestone, [0, 0.175, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.9, 1.55, 1.9), d), mats.eveningBrick, [0, 1.12, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.04, 0.14, 2.04), d), mats.eveningLimestone, [0, 1.94, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.66, 1.15, 1.66), d), mats.eveningLimestone, [0, 2.58, 0]);
  // Clock faces & glowing belfry lantern windows
  const clockGeo = trackGeo(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 16), d);
  addPart(g, clockGeo, mats.sailCanvas, [0, 2.6, 0.84], [Math.PI / 2, 0, 0]);
  addPart(g, clockGeo, mats.sailCanvas, [0.84, 2.6, 0], [0, 0, Math.PI / 2]);
  addPart(g, clockGeo, mats.sailCanvas, [-0.84, 2.6, 0], [0, 0, Math.PI / 2]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.56, 0.92, 0.18), d), mats.timberDark, [0, 0.78, 0.94]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.38, 0.56, 0.16), d), mats.windowGlow, [0, 1.4, 0.94]);
  // Slate spire roof & finial
  addPart(g, trackGeo(new THREE.ConeGeometry(1.36, 1.38, 4), d), mats.eveningSlate, [0, 3.84, 0], [0, Math.PI / 4, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.035, 0.05, 0.52, 8), d), mats.brass, [0, 4.66, 0]);
  return g;
}

function buildEveningWorkshop(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Red-brick creative guildhouse with pitched slate roof & warm lit shopfront
  addPart(g, trackGeo(new THREE.BoxGeometry(2.7, 0.25, 2.05), d), mats.eveningLimestone, [0, 0.125, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.45, 1.38, 1.82), d), mats.eveningBrick, [0, 0.94, 0]);
  const roofHalf = trackGeo(new THREE.BoxGeometry(2.76, 0.14, 1.38), d);
  addPart(g, roofHalf, mats.eveningSlate, [0, 2.04, 0.48], [0.62, 0, 0]);
  addPart(g, roofHalf, mats.eveningSlate, [0, 2.04, -0.48], [-0.62, 0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.8, 0.12, 0.16), d), mats.eveningLimestone, [0, 2.48, 0]);
  // Lit shopfront bay & timber awning
  addPart(g, trackGeo(new THREE.BoxGeometry(1.18, 0.88, 0.14), d), mats.windowGlow, [0.46, 0.92, 0.91]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.62, 0.98, 0.16), d), mats.timberDark, [-0.66, 0.74, 0.91]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.38, 0.09, 0.58), d), mats.timberWarm, [0, 1.4, 1.15], [0.22, 0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.36, 0.88, 0.36), d), mats.eveningLimestone, [-0.82, 2.42, -0.35]);
  return g;
}

function buildEveningWindmill(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { group: THREE.Group; blades: THREE.Group } {
  const g = new THREE.Group();
  // Brick & limestone heritage windmill tower with warm lit windows
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.18, 1.44, 1.25, 12), d), mats.eveningLimestone, [0, 0.625, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.88, 1.15, 1.8, 12), d), mats.eveningBrick, [0, 2.15, 0]);
  addPart(g, trackGeo(new THREE.ConeGeometry(1.12, 1.1, 12), d), mats.eveningSlate, [0, 3.55, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.56, 0.92, 0.24), d), mats.timberDark, [0, 0.5, 1.28]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.36, 0.44, 0.2), d), mats.windowGlow, [0, 1.9, 1.0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.55, 8), d), mats.castIron, [0, 2.7, 0.96], [Math.PI / 2, 0, 0]);

  const blades = new THREE.Group();
  blades.position.set(0, 2.7, 1.2);
  const sparGeo = trackGeo(new THREE.BoxGeometry(0.11, 1.75, 0.08), d);
  const canvasGeo = trackGeo(new THREE.BoxGeometry(0.46, 1.28, 0.03), d);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2 + 0.35;
    addPart(arm, sparGeo, mats.timberDark, [0, 0.88, 0]);
    addPart(arm, canvasGeo, mats.sailCanvas, [0.24, 1.05, 0.02]);
    blades.add(arm);
  }
  g.add(blades);
  return { group: g, blades };
}

function buildEveningLodge(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Evening brick-and-timber veranda townhouse with glowing upper balcony windows
  addPart(g, trackGeo(new THREE.BoxGeometry(2.65, 0.95, 1.98), d), mats.eveningLimestone, [0, 0.475, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.62, 1.08, 2.08), d), mats.eveningBrick, [0, 1.48, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.74, 0.14, 2.2), d), mats.timberDark, [0, 0.98, 0]);
  const roofHalf = trackGeo(new THREE.BoxGeometry(2.94, 0.14, 1.56), d);
  addPart(g, roofHalf, mats.eveningSlate, [0, 2.52, 0.56], [0.64, 0, 0]);
  addPart(g, roofHalf, mats.eveningSlate, [0, 2.52, -0.56], [-0.64, 0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.98, 0.14, 0.16), d), mats.eveningLimestone, [0, 2.98, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.6, 0.9, 0.15), d), mats.timberDark, [0, 0.45, 0.99]);
  for (const wx of [-0.68, 0, 0.68]) {
    addPart(g, trackGeo(new THREE.BoxGeometry(0.42, 0.48, 0.14), d), mats.windowGlow, [wx, 1.52, 1.05]);
  }
  addPart(g, trackGeo(new THREE.BoxGeometry(0.38, 1.15, 0.38), d), mats.eveningBrick, [0.9, 2.75, -0.45]);
  return g;
}

function buildEveningStudyHall(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Classical limestone & slate library atrium with glowing arched windows & lantern cupola
  addPart(g, trackGeo(new THREE.BoxGeometry(1.28, 0.2, 0.56), d), mats.eveningLimestone, [0, 0.1, 1.12]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.66, 0.3, 1.96), d), mats.eveningSlate, [0, 0.15, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.44, 1.44, 1.74), d), mats.eveningLimestone, [0, 1.02, 0]);
  const colGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.095, 1.44, 10), d);
  for (const cx of [-0.96, -0.46, 0.46, 0.96]) {
    addPart(g, colGeo, mats.eveningLimestone, [cx, 1.02, 0.94]);
  }
  addPart(g, trackGeo(new THREE.BoxGeometry(0.6, 0.96, 0.14), d), mats.timberDark, [0, 0.72, 0.88]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.34, 0.68, 0.14), d), mats.windowGlow, [-0.7, 1.08, 0.88]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.34, 0.68, 0.14), d), mats.windowGlow, [0.7, 1.08, 0.88]);
  const roofHalf = trackGeo(new THREE.BoxGeometry(2.74, 0.14, 1.38), d);
  addPart(g, roofHalf, mats.eveningSlate, [0, 2.18, 0.48], [0.6, 0, 0]);
  addPart(g, roofHalf, mats.eveningSlate, [0, 2.18, -0.48], [-0.6, 0, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.34, 0.38, 0.46, 8), d), mats.windowGlow, [0, 2.68, 0]);
  addPart(g, trackGeo(new THREE.ConeGeometry(0.46, 0.46, 8), d), mats.eveningSlate, [0, 3.08, 0]);
  return g;
}

function buildEveningShireMound(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Illuminated stone & moss garden conservatory cottage
  addPart(g, trackGeo(new THREE.SphereGeometry(1.55, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54), d), mats.mossRoof, [0, -0.05, 0], [0, 0, 0], [1.1, 0.92, 1.0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(1.22, 1.32, 1.05, 14, 1, false, -0.9, 1.8), d), mats.eveningLimestone, [0, 0.5, 0.16]);
  addPart(g, trackGeo(new THREE.TorusGeometry(0.48, 0.11, 8, 16), d), mats.timberDark, [0, 0.58, 1.3]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.44, 0.44, 0.1, 16), d), mats.timberWarm, [0, 0.58, 1.28], [Math.PI / 2, 0, 0]);
  const porthole = trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12), d);
  addPart(g, porthole, mats.windowGlow, [0.75, 0.72, 1.1], [Math.PI / 2, 0, 0.45]);
  addPart(g, porthole, mats.windowGlow, [-0.75, 0.72, 1.1], [Math.PI / 2, 0, -0.45]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 0.72, 8), d), mats.eveningBrick, [0.35, 1.55, -0.2], [0, 0, -0.08]);
  return g;
}

function buildEveningWatermill(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { group: THREE.Group; wheel: THREE.Group } {
  const g = new THREE.Group();
  // Warm brick & slate riverside watermill with glowing lantern windows
  addPart(g, trackGeo(new THREE.BoxGeometry(2.38, 0.36, 1.86), d), mats.eveningLimestone, [0, 0.18, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.2, 1.35, 1.68), d), mats.eveningBrick, [0, 1.04, 0]);
  const roofHalf = trackGeo(new THREE.BoxGeometry(2.5, 0.14, 1.34), d);
  addPart(g, roofHalf, mats.eveningSlate, [0, 2.16, 0.46], [0.64, 0, 0]);
  addPart(g, roofHalf, mats.eveningSlate, [0, 2.16, -0.46], [-0.64, 0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.55, 0.92, 0.15), d), mats.timberDark, [-0.32, 0.72, 0.85]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.44, 0.46, 0.14), d), mats.windowGlow, [0.55, 1.12, 0.85]);

  const wheel = new THREE.Group();
  wheel.position.set(1.25, 0.88, 0);
  const rimGeo = trackGeo(new THREE.TorusGeometry(0.7, 0.08, 8, 16), d);
  addPart(wheel, rimGeo, mats.castIron, [0, 0, 0], [0, Math.PI / 2, 0]);
  addPart(wheel, rimGeo, mats.castIron, [0.22, 0, 0], [0, Math.PI / 2, 0]);
  addPart(wheel, trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.65, 8), d), mats.modernCopper, [0.05, 0, 0], [0, 0, Math.PI / 2]);
  const paddleGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.06, 0.24), d);
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    addPart(wheel, paddleGeo, mats.modernCopper, [0.11, Math.sin(angle) * 0.68, Math.cos(angle) * 0.68], [-angle, 0, 0]);
  }
  g.add(wheel);
  return { group: g, wheel };
}

function buildEveningCastle(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group();
  // Grand warm-lit stone & brick manor citadel with corner slate turrets & glowing lanterns
  addPart(g, trackGeo(new THREE.BoxGeometry(3.5, 0.34, 2.9), d), mats.eveningSlate, [0, 0.17, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(3.2, 1.5, 2.4), d), mats.eveningLimestone, [0, 1.08, 0]);

  const turretBodyGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 2.35, 10), d);
  const turretRimGeo = trackGeo(new THREE.CylinderGeometry(0.49, 0.45, 0.22, 10), d);
  const turretRoofGeo = trackGeo(new THREE.ConeGeometry(0.58, 0.95, 10), d);
  const lanternGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 8), d);
  for (const [cx, cz] of [
    [-1.44, 1.16],
    [1.44, 1.16],
    [-1.44, -1.16],
    [1.44, -1.16],
  ]) {
    addPart(g, turretBodyGeo, mats.eveningBrick, [cx, 1.45, cz]);
    addPart(g, turretRimGeo, mats.eveningLimestone, [cx, 2.66, cz]);
    addPart(g, turretRoofGeo, mats.eveningSlate, [cx, 3.22, cz]);
    addPart(g, lanternGeo, mats.windowGlow, [cx, 2.28, cz + (cz > 0 ? 0.46 : -0.46)]);
  }

  // Central Manor Keep Spire
  addPart(g, trackGeo(new THREE.BoxGeometry(1.52, 2.75, 1.4), d), mats.eveningLimestone, [0, 1.65, -0.18]);
  addPart(g, trackGeo(new THREE.BoxGeometry(1.66, 0.2, 1.54), d), mats.eveningSlate, [0, 3.05, -0.18]);
  addPart(g, trackGeo(new THREE.ConeGeometry(1.18, 1.38, 4), d), mats.eveningBrick, [0, 3.82, -0.18], [0, Math.PI / 4, 0]);
  addPart(g, trackGeo(new THREE.CylinderGeometry(0.03, 0.04, 0.65, 6), d), mats.brass, [0, 4.65, -0.18]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.46, 0.22, 0.04), d), mats.windowGlow, [0.24, 4.78, -0.18]);

  // Gatehouse arch, oak double doors & warm lanterns
  addPart(g, trackGeo(new THREE.BoxGeometry(1.08, 2.02, 0.56), d), mats.eveningBrick, [0, 1.3, 1.14]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.68, 1.02, 0.14), d), mats.timberDark, [0, 0.84, 1.4]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.88, 0.1, 0.68), d), mats.eveningLimestone, [0, 0.22, 1.66], [0.14, 0, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.3, 0.46, 0.14), d), mats.windowGlow, [-0.36, 2.45, 0.5]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.3, 0.46, 0.14), d), mats.windowGlow, [0.36, 2.45, 0.5]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.3, 0.46, 0.14), d), mats.windowGlow, [0, 1.78, 1.4]);
  addPart(g, lanternGeo, mats.windowGlow, [-0.52, 1.15, 1.48]);
  addPart(g, lanternGeo, mats.windowGlow, [0.52, 1.15, 1.48]);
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
      return { group: buildEveningWell(mats, d) };
    case 'cottage':
      return { group: buildEveningCottage(mats, d) };
    case 'watchtower':
      return { group: buildEveningWatchtower(mats, d) };
    case 'workshop':
      return { group: buildEveningWorkshop(mats, d) };
    case 'windmill': {
      const { group, blades } = buildEveningWindmill(mats, d);
      return { group, windmillBlades: blades };
    }
    case 'lodge':
      return { group: buildEveningLodge(mats, d) };
    case 'studyhall':
      return { group: buildEveningStudyHall(mats, d) };
    case 'shiremound':
      return { group: buildEveningShireMound(mats, d) };
    case 'watermill': {
      const { group, wheel } = buildEveningWatermill(mats, d);
      return { group, waterwheel: wheel };
    }
    case 'castle':
      return { group: buildEveningCastle(mats, d) };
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
  // Warm brick & timber lantern-lit garage carport
  addPart(g, trackGeo(new THREE.BoxGeometry(2.15, 0.08, 1.72), d), mats.eveningLimestone, [0, 0.04, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.02, 1.34, 0.12), d), mats.eveningBrick, [0, 0.72, -0.74]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.12, 1.26, 1.46), d), mats.eveningBrick, [-0.94, 0.68, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(0.12, 1.26, 1.46), d), mats.eveningBrick, [0.94, 0.68, 0]);
  addPart(g, trackGeo(new THREE.BoxGeometry(2.3, 0.12, 1.92), d), mats.eveningSlate, [0, 1.64, 0], [0.1, 0, 0]);
  addPart(g, trackGeo(new THREE.SphereGeometry(0.1, 10, 10), d), mats.windowGlow, [0.94, 1.44, 0.74]);
  addPart(g, trackGeo(new THREE.SphereGeometry(0.1, 10, 10), d), mats.windowGlow, [-0.94, 1.44, 0.74]);
  return g;
}

export function buildModernLamp(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const lamp = new THREE.Group();
  addPart(lamp, trackGeo(new THREE.CylinderGeometry(0.035, 0.048, 1.6, 8), d), mats.modernSteel, [0, 0.8, 0]);
  addPart(lamp, trackGeo(new THREE.BoxGeometry(0.28, 0.06, 0.12), d), mats.modernCharcoal, [0.1, 1.62, 0]);
  addPart(lamp, trackGeo(new THREE.BoxGeometry(0.22, 0.04, 0.09), d), mats.windowGlow, [0.12, 1.58, 0]);
  return lamp;
}

export function buildEveningLamp(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const lamp = new THREE.Group();
  // Classic wrought-iron lamp post with warm amber globe lantern
  addPart(lamp, trackGeo(new THREE.CylinderGeometry(0.06, 0.095, 0.25, 8), d), mats.castIron, [0, 0.125, 0]);
  addPart(lamp, trackGeo(new THREE.CylinderGeometry(0.035, 0.055, 1.55, 8), d), mats.castIron, [0, 0.9, 0]);
  addPart(lamp, trackGeo(new THREE.SphereGeometry(0.145, 10, 10), d), mats.windowGlow, [0, 1.78, 0]);
  addPart(lamp, trackGeo(new THREE.ConeGeometry(0.18, 0.1, 8), d), mats.castIron, [0, 1.94, 0]);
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

  // Dairy cow barrel torso + brown patches
  addPart(body, trackGeo(new THREE.BoxGeometry(0.46, 0.42, 0.84), d), mats.cowHide, [0, 0.56, 0]);
  addPart(body, trackGeo(new THREE.BoxGeometry(0.48, 0.24, 0.32), d), mats.cowPatch, [0, 0.62, 0.06]);
  addPart(body, trackGeo(new THREE.BoxGeometry(0.48, 0.2, 0.22), d), mats.cowPatch, [0, 0.56, -0.26]);

  const legGeo = trackGeo(new THREE.BoxGeometry(0.085, 0.34, 0.085), d);
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [
    [-0.14, 0.28],
    [0.14, 0.28],
    [-0.14, -0.28],
    [0.14, -0.28],
  ]) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.36, lz);
    addPart(leg, legGeo, mats.cowHide, [0, -0.17, 0]);
    body.add(leg);
    legs.push(leg);
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.62, 0.42);
  addPart(headPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.24, 0.3), d), mats.cowPatch, [0, 0.04, 0.14], [0.2, 0, 0]);
  addPart(headPivot, trackGeo(new THREE.BoxGeometry(0.2, 0.12, 0.12), d), mats.skin, [0, -0.02, 0.28], [0.2, 0, 0]);
  // Little horns
  const hornGeo = trackGeo(new THREE.ConeGeometry(0.03, 0.11, 5), d);
  addPart(headPivot, hornGeo, mats.sailCanvas, [-0.1, 0.18, 0.1], [0, 0, 0.4]);
  addPart(headPivot, hornGeo, mats.sailCanvas, [0.1, 0.18, 0.1], [0, 0, -0.4]);
  body.add(headPivot);

  return { root, body, headPivot, legs };
}

export function buildDuckMesh(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { root: THREE.Group; tailPivot: THREE.Group } {
  const root = new THREE.Group();
  addPart(root, trackGeo(new THREE.SphereGeometry(0.14, 10, 8), d), mats.duckBody, [0, 0.08, 0], [0, 0, 0], [0.85, 0.75, 1.4]);
  addPart(root, trackGeo(new THREE.SphereGeometry(0.09, 8, 8), d), mats.duckHead, [0, 0.2, 0.14]);
  addPart(root, trackGeo(new THREE.BoxGeometry(0.07, 0.035, 0.1), d), mats.duckBeak, [0, 0.19, 0.24]);
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.12, -0.18);
  addPart(tailPivot, trackGeo(new THREE.ConeGeometry(0.06, 0.14, 5), d), mats.duckBody, [0, 0.04, -0.04], [-0.9, 0, 0]);
  root.add(tailPivot);
  return { root, tailPivot };
}

export function buildBirdMesh(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): { root: THREE.Group; leftWing: THREE.Group; rightWing: THREE.Group } {
  const root = new THREE.Group();
  addPart(root, trackGeo(new THREE.SphereGeometry(0.08, 8, 6), d), mats.birdFeather, [0, 0, 0], [0, 0, 0], [0.7, 0.7, 1.6]);

  const wingGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.02, 0.11), d);
  const leftWing = new THREE.Group();
  leftWing.position.set(-0.04, 0.02, 0);
  addPart(leftWing, wingGeo, mats.sailCanvas, [-0.12, 0, 0]);
  root.add(leftWing);

  const rightWing = new THREE.Group();
  rightWing.position.set(0.04, 0.02, 0);
  addPart(rightWing, wingGeo, mats.sailCanvas, [0.12, 0, 0]);
  root.add(rightWing);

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

  // Classic deep sapphire-navy evening convertible sedan with cream interior
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.94, 0.28, 1.92), d), mats.eveningCarPaint, [0, 0.34, 0]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.86, 0.18, 0.66), d), mats.eveningCarPaint, [0, 0.5, 0.58]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.86, 0.2, 0.56), d), mats.eveningCarPaint, [0, 0.52, -0.58]);
  // Cream interior upholstery
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.76, 0.12, 0.68), d), mats.eveningLimestone, [0, 0.44, -0.02]);
  // Raked windshield & chrome roll bar
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.82, 0.28, 0.06), d), mats.modernGlass, [0, 0.66, 0.28], [-0.46, 0, 0]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.82, 0.06, 0.12), d), mats.modernSteel, [0, 0.58, -0.34]);
  // Chrome bumpers
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.98, 0.1, 0.12), d), mats.modernSteel, [0, 0.24, 0.96]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.98, 0.1, 0.12), d), mats.modernSteel, [0, 0.24, -0.96]);
  // Bright warm evening headlights & red taillights
  addPart(chassis, trackGeo(new THREE.SphereGeometry(0.085, 8, 8), d), mats.windowGlow, [-0.32, 0.37, 0.97]);
  addPart(chassis, trackGeo(new THREE.SphereGeometry(0.085, 8, 8), d), mats.windowGlow, [0.32, 0.37, 0.97]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.2, 0.09, 0.06), d), mats.fireFlame, [-0.3, 0.38, -0.97]);
  addPart(chassis, trackGeo(new THREE.BoxGeometry(0.2, 0.09, 0.06), d), mats.fireFlame, [0.3, 0.38, -0.97]);

  const wheels: THREE.Group[] = [];
  const tireGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 14), d);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.15, 10), d);
  for (const [wx, wz] of [
    [-0.49, 0.62],
    [0.49, 0.62],
    [-0.49, -0.62],
    [0.49, -0.62],
  ]) {
    const w = new THREE.Group();
    w.position.set(wx, 0.22, wz);
    addPart(w, tireGeo, mats.modernCharcoal, [0, 0, 0], [0, 0, Math.PI / 2]);
    addPart(w, rimGeo, mats.modernSteel, [0, 0, 0], [0, 0, Math.PI / 2]);
    chassis.add(w);
    wheels.push(w);
  }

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
  addPart(driver, trackGeo(new THREE.BoxGeometry(0.09, 0.28, 0.09), d), mats.walkerJacket, [-0.18, 0.22, 0.14], [-1.05, 0, 0.1]);
  addPart(driver, trackGeo(new THREE.BoxGeometry(0.09, 0.28, 0.09), d), mats.walkerJacket, [0.18, 0.22, 0.14], [-1.05, 0, -0.1]);
  chassis.add(driver);

  return { root, chassis, wheels, driver };
}

// =========================================================================
// ERA BRIDGES & DISTINCT ENVIRONMENT PROPS
// =========================================================================

export function buildModernBridge(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const bridge = new THREE.Group();
  bridge.position.set(-2.5, 0.0, 15.3);
  bridge.rotation.y = 0.12;
  // Clean concrete deck + brushed steel arched railings + solar lights
  addPart(bridge, trackGeo(new THREE.BoxGeometry(2.05, 0.22, 3.25), d), mats.modernConcrete, [0, 0.34, 0]);
  addPart(bridge, trackGeo(new THREE.BoxGeometry(1.75, 0.05, 3.2), d), mats.modernCharcoal, [0, 0.46, 0]);
  const railPostGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.65, 0.08), d);
  const railBarGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.06, 3.2), d);
  for (const sx of [-0.94, 0.94]) {
    addPart(bridge, railPostGeo, mats.modernSteel, [sx, 0.72, -1.35]);
    addPart(bridge, railPostGeo, mats.modernSteel, [sx, 0.72, 0]);
    addPart(bridge, railPostGeo, mats.modernSteel, [sx, 0.72, 1.35]);
    addPart(bridge, railBarGeo, mats.modernSteel, [sx, 1.02, 0]);
  }
  addPart(bridge, trackGeo(new THREE.SphereGeometry(0.09, 8, 8), d), mats.windowGlow, [-0.94, 1.12, 0]);
  addPart(bridge, trackGeo(new THREE.SphereGeometry(0.09, 8, 8), d), mats.windowGlow, [0.94, 1.12, 0]);
  return bridge;
}

export function buildEveningBridge(mats: VillageMaterials, d: THREE.BufferGeometry[]): THREE.Group {
  const bridge = new THREE.Group();
  bridge.position.set(-2.5, 0.0, 15.3);
  bridge.rotation.y = 0.12;
  // Classic stone & wrought-iron arched town bridge with warm globe lamps
  addPart(bridge, trackGeo(new THREE.BoxGeometry(2.15, 0.22, 3.3), d), mats.eveningLimestone, [0, 0.34, 0]);
  addPart(bridge, trackGeo(new THREE.BoxGeometry(1.78, 0.05, 3.26), d), mats.modernCharcoal, [0, 0.46, 0]);
  const railPostGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.68, 0.09), d);
  const archGeo = trackGeo(new THREE.TorusGeometry(1.52, 0.045, 6, 18, Math.PI), d);
  const globeGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 8), d);
  for (const sx of [-0.96, 0.96]) {
    addPart(bridge, railPostGeo, mats.castIron, [sx, 0.72, -1.42]);
    addPart(bridge, railPostGeo, mats.castIron, [sx, 0.72, 1.42]);
    addPart(bridge, archGeo, mats.castIron, [sx, 0.44, 0], [0, Math.PI / 2, 0]);
    addPart(bridge, globeGeo, mats.windowGlow, [sx, 1.12, -1.42]);
    addPart(bridge, globeGeo, mats.windowGlow, [sx, 1.12, 1.42]);
  }
  return bridge;
}

export function buildModernEnvironmentProps(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): THREE.Group {
  const group = new THREE.Group();

  // Trimmed manicured ornamental city park trees & stone planters in the modern city plazas
  const planterGeo = trackGeo(new THREE.CylinderGeometry(0.7, 0.78, 0.32, 12), d);
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 1.5, 8), d);
  const canopyGeo = trackGeo(new THREE.IcosahedronGeometry(0.86, 1), d);
  const hedgeGeo = trackGeo(new THREE.BoxGeometry(1.4, 0.42, 0.55), d);

  const cityParkSpots: [number, number, number][] = [
    [-2.5, -2.5, 0.95],
    [2.5, -2.5, 1.0],
    [-2.5, 2.5, 0.95],
    [2.5, 2.5, 1.0],
    [-9.5, -8.5, 1.1],
    [9.8, -8.5, 1.05],
    [10.2, 4.8, 1.0],
    [-8.6, 5.2, 1.05],
    [0.2, -11.5, 1.15],
    [16.5, -14.0, 1.2],
    [-16.5, -12.0, 1.15],
    [-17.2, 4.0, 1.1],
    [18.2, 8.2, 1.15],
    [-8.2, 14.2, 1.05],
    [5.6, 12.2, 1.1],
  ];

  for (const [px, pz, s] of cityParkSpots) {
    const t = new THREE.Group();
    t.position.set(px, 0, pz);
    t.scale.setScalar(s);
    addPart(t, planterGeo, mats.modernConcrete, [0, 0.16, 0]);
    addPart(t, trunkGeo, mats.modernWood, [0, 0.95, 0]);
    addPart(t, canopyGeo, mats.bushFoliage, [0, 2.05, 0], [0, px, 0], [1, 0.92, 1]);
    group.add(t);
  }

  // Modern sculpted hedges lining main downtown squares
  for (const [hx, hz, ry] of [
    [-4.2, 0, Math.PI / 2],
    [4.2, 0, Math.PI / 2],
    [0, -4.4, 0],
    [0, 4.4, 0],
    [8.2, -14.2, 0.3],
    [-10.4, 0.8, 0],
  ] as [number, number, number][]) {
    const h = addPart(group, hedgeGeo, mats.bushFoliage, [hx, 0.21, hz], [0, ry, 0]);
    h.receiveShadow = true;
  }

  return group;
}

export function buildEveningEnvironmentProps(
  mats: VillageMaterials,
  d: THREE.BufferGeometry[],
): THREE.Group {
  const group = new THREE.Group();

  // Warm brick & limestone park planters, cypress/ornamental trees, hedges & garden bollards
  const planterGeo = trackGeo(new THREE.CylinderGeometry(0.72, 0.8, 0.32, 10), d);
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 1.45, 8), d);
  const canopyGeo = trackGeo(new THREE.ConeGeometry(0.72, 1.85, 8), d);
  const hedgeGeo = trackGeo(new THREE.BoxGeometry(1.45, 0.44, 0.56), d);
  const bollardPostGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.075, 0.48, 8), d);
  const bollardGlowGeo = trackGeo(new THREE.SphereGeometry(0.075, 8, 8), d);

  const eveningParkSpots: [number, number, number][] = [
    [-4.2, -3.8, 0.96],
    [2.6, -2.6, 0.95],
    [-2.6, 2.6, 0.95],
    [3.8, -9.2, 1.1],
    [-9.8, -3.5, 1.05],
    [10.8, -7.2, 1.08],
    [12.2, 8.2, 1.05],
    [-3.4, 5.2, 0.95],
    [-12.2, 4.2, 1.1],
    [-17.8, -11.4, 1.2],
    [18.2, -5.6, 1.15],
    [-1.2, -16.8, 1.25],
    [9.4, -17.0, 1.15],
    [-18.6, 2.2, 1.15],
    [17.8, 10.6, 1.15],
    [-9.4, 13.6, 1.08],
  ];

  for (const [px, pz, s] of eveningParkSpots) {
    const t = new THREE.Group();
    t.position.set(px, 0, pz);
    t.scale.setScalar(s);
    addPart(t, planterGeo, mats.eveningBrick, [0, 0.16, 0]);
    addPart(t, trunkGeo, mats.timberDark, [0, 0.9, 0]);
    addPart(t, canopyGeo, mats.bushFoliage, [0, 2.25, 0]);
    group.add(t);
  }

  for (const [hx, hz, ry] of [
    [-4.2, 0.4, Math.PI / 2],
    [4.0, -0.4, Math.PI / 2],
    [0.2, -4.4, 0],
    [-0.4, 4.4, 0],
    [-9.8, -10.8, 0.3],
    [10.2, -13.2, -0.25],
  ] as [number, number, number][]) {
    const h = addPart(group, hedgeGeo, mats.bushFoliage, [hx, 0.22, hz], [0, ry, 0]);
    h.receiveShadow = true;
  }

  for (const [bx, bz] of [
    [-2.4, -2.4],
    [2.4, -2.4],
    [-2.4, 2.4],
    [2.4, 2.4],
    [-10.8, -13.6],
    [-16.4, -13.6],
  ] as [number, number][]) {
    addPart(group, bollardPostGeo, mats.castIron, [bx, 0.24, bz]);
    addPart(group, bollardGlowGeo, mats.windowGlow, [bx, 0.52, bz]);
  }

  return group;
}

