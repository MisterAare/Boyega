export type FleetTabId =
  | 'summary'
  | 'tech-core'
  | 'data-analyst'
  | 'bi-experience'
  | 'market-intel'
  | 'education'
  | 'certifications'
  | 'skills'
  | 'hobbies'
  | 'viz-projects'
  | 'ml-projects'
  | 'contact';

export type VesselKind = 'carrier' | 'destroyer' | 'supply' | 'cruiser' | 'submarine' | 'frigate1' | 'frigate2';
export type LaunchActionKind = 'jet' | 'missile' | 'helicopter';
export type CameraPresetId =
  | 'overview'
  | 'flightDeck'
  | 'escortScreen'
  | 'topDown'
  | 'carrier'
  | 'destroyer'
  | 'cruiser'
  | 'supply'
  | 'submarine'
  | 'frigate1'
  | 'frigate2'
  | 'jetPilot'
  | 'heloPilot'
  | 'carrierCaptain';
export type FpvMode = 'none' | 'jetPilot' | 'heloPilot' | 'carrierCaptain';
export type LaunchPhase = 'parked' | 'preparing' | 'launch' | 'airborne' | 'returning';

export interface FleetTabSpec {
  id: FleetTabId;
  code: string;
  callsign: string;
  tabLabel: string;
  shortSubtitle: string;
  vessel: VesselKind;
  action: LaunchActionKind;
  accentHex: string;
  accentNum: number;
  // Local mount position relative to its parent vessel group
  localPos: [number, number, number];
  localYaw: number;
  // Carrier catapult details (only used when vessel === 'carrier')
  catapultIndex?: 0 | 1 | 2 | 3;
  catStart?: [number, number];
  catEnd?: [number, number];
  launchYaw?: number;
  // Recessed VLS hatch cell name (only used when action === 'missile')
  vlsCellId?: string;
}

/** Named local-space carrier catapult track vectors (exclusive lane locks enforce 1 jet per lane) */
export const CARRIER_CATAPULT_SOCKETS: Record<
  0 | 1 | 2 | 3,
  { id: string; start: [number, number]; end: [number, number]; yaw: number; jbdIndex: number }
> = {
  0: { id: 'cat_bow_port', start: [-3.2, -22.8], end: [-3.2, -31.2], yaw: 0.0, jbdIndex: 0 },
  1: { id: 'cat_bow_stbd', start: [2.2, -21.2], end: [2.2, -31.2], yaw: 0.0, jbdIndex: 1 },
  2: { id: 'cat_waist_inner', start: [-5.8, -9.2], end: [-9.8, -25.0], yaw: 0.24, jbdIndex: 2 },
  3: { id: 'cat_waist_outer', start: [-6.6, 6.4], end: [-10.0, -12.5], yaw: 0.18, jbdIndex: 3 },
};

/** Named safe parking sockets outside catapult corridors, elevators, and island superstructure */
export const CARRIER_PARKING_SOCKETS = [
  { id: 'park_port_aft', pos: [-5.8, 20.4] as [number, number], yaw: 0.32, folded: true },
  { id: 'park_stbd_aft', pos: [3.2, 18.6] as [number, number], yaw: 0.55, folded: true },
  { id: 'park_stern_cod', pos: [0.8, 23.6] as [number, number], yaw: 0.08, folded: false },
];

export const DECK_TOP_Y = 3.4;

// All 12 tabs spread across all 7 Strike Group ships so nothing ever clumps
export const FLEET_TABS: FleetTabSpec[] = [
  // ── 1. AIRCRAFT CARRIER — 3 Spaced Fighter Jets ──
  {
    id: 'summary',
    code: '01',
    callsign: 'SUMMARY',
    tabLabel: 'Summary',
    shortSubtitle: 'Profile & KPIs',
    vessel: 'carrier',
    action: 'jet',
    accentHex: '#0284C7',
    accentNum: 0x0284c7,
    localPos: [-3.2, DECK_TOP_Y, -22.8],
    localYaw: 0.0,
    catapultIndex: 0,
    catStart: [-3.2, -22.8],
    catEnd: [-3.2, -31.2],
    launchYaw: 0.0,
  },
  {
    id: 'bi-experience',
    code: '04',
    callsign: 'BI ANALYTICS',
    tabLabel: 'BI Analytics',
    shortSubtitle: 'IziFin & Fintech',
    vessel: 'carrier',
    action: 'jet',
    accentHex: '#2563EB',
    accentNum: 0x2563eb,
    localPos: [2.2, DECK_TOP_Y, -21.2],
    localYaw: 0.0,
    catapultIndex: 1,
    catStart: [2.2, -21.2],
    catEnd: [2.2, -31.2],
    launchYaw: 0.0,
  },
  {
    id: 'data-analyst',
    code: '03',
    callsign: 'DATA ANALYST',
    tabLabel: 'Data Analyst',
    shortSubtitle: 'GoLemon & Retail',
    vessel: 'carrier',
    action: 'jet',
    accentHex: '#D97706',
    accentNum: 0xd97706,
    localPos: [-5.8, DECK_TOP_Y, -9.2],
    localYaw: 0.24,
    catapultIndex: 2,
    catStart: [-5.8, -9.2],
    catEnd: [-9.8, -25.0],
    launchYaw: 0.24,
  },

  // ── 2. DESTROYER — 2 Flush Mk 41 VLS Cell Missiles (Bow & Midship Aft Deckhouse, leaves helipad clear!) ──
  {
    id: 'tech-core',
    code: '02',
    callsign: 'TECH CORE',
    tabLabel: 'Tech Core',
    shortSubtitle: 'Databases & Cloud',
    vessel: 'destroyer',
    action: 'missile',
    accentHex: '#0EA5E9',
    accentNum: 0x0ea5e9,
    localPos: [0, 1.8, -5.2],
    localYaw: 0,
    vlsCellId: 'vlsCell_destroyer_fwd',
  },
  {
    id: 'skills',
    code: '08',
    callsign: 'SKILLS',
    tabLabel: 'Skills',
    shortSubtitle: '6 Core Pillars',
    vessel: 'destroyer',
    action: 'missile',
    accentHex: '#06B6D4',
    accentNum: 0x06b6d4,
    localPos: [0, 3.72, 2.45],
    localYaw: 0,
    vlsCellId: 'vlsCell_destroyer_aft',
  },

  // ── 3. SUPPLY SHIP — 2 Vertical Takeoff Helicopters (Bow & Stern) ──
  {
    id: 'education',
    code: '06',
    callsign: 'EDUCATION',
    tabLabel: 'Education',
    shortSubtitle: 'MIT & BSc Zoology',
    vessel: 'supply',
    action: 'helicopter',
    accentHex: '#059669',
    accentNum: 0x059669,
    localPos: [0, 2.18, -9.6],
    localYaw: 0.4,
  },
  {
    id: 'certifications',
    code: '07',
    callsign: 'CERTS',
    tabLabel: 'Certifications',
    shortSubtitle: '6 Credentials',
    vessel: 'supply',
    action: 'helicopter',
    accentHex: '#4F46E5',
    accentNum: 0x4f46e5,
    localPos: [0, 2.18, -2.6],
    localYaw: -0.22,
  },

  // ── 4. CRUISER — 2 Vertical Launch Missiles (Bow & Stern) ──
  {
    id: 'market-intel',
    code: '05',
    callsign: 'MARKET INTEL',
    tabLabel: 'Market Intel',
    shortSubtitle: 'Unikem & Pricing',
    vessel: 'cruiser',
    action: 'missile',
    accentHex: '#7C3AED',
    accentNum: 0x7c3aed,
    localPos: [0, 1.84, -6.5],
    localYaw: 0,
    vlsCellId: 'vlsCell_cruiser_fwd',
  },
  {
    id: 'ml-projects',
    code: '11',
    callsign: 'ML PROJECTS',
    tabLabel: 'ML Projects',
    shortSubtitle: 'Python & LSTM',
    vessel: 'cruiser',
    action: 'missile',
    accentHex: '#6366F1',
    accentNum: 0x6366f1,
    localPos: [0, 1.84, 7.6],
    localYaw: 0,
    vlsCellId: 'vlsCell_cruiser_aft',
  },

  // ── 5. SUBMARINE — 1 Flush Forward Bow Vertical Payload Hatch ──
  {
    id: 'contact',
    code: 'W',
    callsign: 'CONTACT',
    tabLabel: 'Contact',
    shortSubtitle: 'Hire & CV',
    vessel: 'submarine',
    action: 'missile',
    accentHex: '#E11D48',
    accentNum: 0xe11d48,
    localPos: [0, 0.89, -4.8],
    localYaw: 0,
    vlsCellId: 'vlsCell_sub_01',
  },

  // ── 6. PORT FRIGATE — 1 Frigate Helicopter ──
  {
    id: 'hobbies',
    code: '09',
    callsign: 'HOBBIES',
    tabLabel: 'Hobbies',
    shortSubtitle: 'Blog, Medium & CookBook',
    vessel: 'frigate1',
    action: 'helicopter',
    accentHex: '#EA580C',
    accentNum: 0xea580c,
    localPos: [0, 1.56, 6.2],
    localYaw: 0.25,
  },

  // ── 7. STARBOARD FRIGATE — 1 Flush Foredeck Mk 41 VLS Missile (leaves helipad clear!) ──
  {
    id: 'viz-projects',
    code: '10',
    callsign: 'DASHBOARDS',
    tabLabel: 'Dashboards',
    shortSubtitle: 'Power BI & Tableau',
    vessel: 'frigate2',
    action: 'missile',
    accentHex: '#0D9488',
    accentNum: 0x0d9488,
    localPos: [0, 1.54, -5.18],
    localYaw: 0,
    vlsCellId: 'vlsCell_frigate2_fwd',
  },
];

// Decorative parked jets placed in clear, collision-free deck aprons
export const AMBIENT_PARKED_JETS: { pos: [number, number]; yaw: number; tailHex: number }[] = [
  { pos: [-5.8, 20.4], yaw: 0.32, tailHex: 0x64748b },
  { pos: [3.6, 18.2], yaw: 0.55, tailHex: 0x475569 },
];

// Parallel tactical formation lanes — zero overlapping hulls or crossing Kelvin wake corridors
export const DESTROYER_POS: [number, number, number] = [36.0, 0, -14.0];
export const CRUISER_POS: [number, number, number] = [-50.0, 0, -26.0];
export const SUPPLY_SHIP_POS: [number, number, number] = [-33.0, 0, 6.0];
export const SUBMARINE_POS: [number, number, number] = [22.0, 0, 18.0];
export const FRIGATE1_POS: [number, number, number] = [-66.0, 0, 28.0];
export const FRIGATE2_POS: [number, number, number] = [58.0, 0, -34.0];

export const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: {
    label: 'Overview',
    pos: [72, 38, 60],
    target: [-2, 2.0, -4],
  },
  flightDeck: {
    label: 'Flight Deck',
    pos: [-11, 10.5, 29],
    target: [-1.5, 3.6, -18],
  },
  escortScreen: {
    label: 'Escort Screen',
    pos: [96, 22, 16],
    target: [-6, 2.0, -6],
  },
  topDown: {
    label: 'Top-Down',
    pos: [0, 128, 12],
    target: [-2, 0, -4],
  },
  carrier: {
    label: 'Carrier',
    pos: [-22, 16, 18],
    target: [0, 3.6, -6],
  },
  destroyer: {
    label: 'Destroyer',
    pos: [56, 12, 6],
    target: [36, 2.2, -14],
  },
  cruiser: {
    label: 'Cruiser',
    pos: [-30, 13, -8],
    target: [-50, 2.8, -26],
  },
  supply: {
    label: 'Supply Ship',
    pos: [-54, 13, 22],
    target: [-33, 3.0, 6],
  },
  submarine: {
    label: 'Submarine',
    pos: [36, 9, 29],
    target: [22, 0.2, 18],
  },
  frigate1: {
    label: 'Port Frigate',
    pos: [-86, 11, 44],
    target: [-66, 2.0, 28],
  },
  frigate2: {
    label: 'Starboard Frigate',
    pos: [78, 11, -16],
    target: [58, 2.0, -34],
  },
  jetPilot: {
    label: 'Jet Pilot',
    pos: [0, 31, -56],
    target: [0, 31, -80],
  },
  heloPilot: {
    label: 'Helo Pilot',
    pos: [42, 16.5, 4],
    target: [0, 4, 0],
  },
  carrierCaptain: {
    label: 'Bridge Wing',
    pos: [4.95, 10.15, 7.05],
    target: [-2.2, 3.8, -24],
  },
};

export type RadarContactKind = 'carrier' | 'ship' | 'sub' | 'jet' | 'helo';

export interface RadarContactSnapshot {
  id: string;
  label: string;
  kind: RadarContactKind;
  x: number;
  z: number;
  heading: number;
  preset: CameraPresetId;
  tabId?: FleetTabId;
  color: string;
}

export interface FlightHudSnapshot {
  mode: FpvMode;
  headingDeg: number;
  pitchDeg: number;
  rollDeg: number;
  airspeedKts: number;
  altitudeFt: number;
  radarAltFt: number;
  torquePct: number;
  fleetSpeedKts: number;
  fleetCourseDeg: number;
  windOverDeckKts: number;
}

export interface FleetTelemetry {
  carrierHeadingRad: number;
  contacts: RadarContactSnapshot[];
  hud: FlightHudSnapshot;
}

export function createInitialFleetTelemetry(): FleetTelemetry {
  return {
    carrierHeadingRad: 0,
    contacts: [
      { id: 'carrier', label: 'CVN-78', kind: 'carrier', x: 0, z: 0, heading: 0, preset: 'carrier', tabId: 'summary', color: '#38bdf8' },
      { id: 'destroyer', label: 'DDG-104', kind: 'ship', x: DESTROYER_POS[0], z: DESTROYER_POS[2], heading: 0, preset: 'destroyer', tabId: 'tech-core', color: '#22d3ee' },
      { id: 'cruiser', label: 'CG-52', kind: 'ship', x: CRUISER_POS[0], z: CRUISER_POS[2], heading: 0, preset: 'cruiser', tabId: 'ml-projects', color: '#60a5fa' },
      { id: 'supply', label: 'AOE-6', kind: 'ship', x: SUPPLY_SHIP_POS[0], z: SUPPLY_SHIP_POS[2], heading: 0, preset: 'supply', tabId: 'education', color: '#34d399' },
      { id: 'submarine', label: 'SSN', kind: 'sub', x: SUBMARINE_POS[0], z: SUBMARINE_POS[2], heading: 0, preset: 'submarine', tabId: 'contact', color: '#fbbf24' },
      { id: 'frigate1', label: 'FFG-1', kind: 'ship', x: FRIGATE1_POS[0], z: FRIGATE1_POS[2], heading: 0, preset: 'frigate1', tabId: 'hobbies', color: '#94a3b8' },
      { id: 'frigate2', label: 'FFG-2', kind: 'ship', x: FRIGATE2_POS[0], z: FRIGATE2_POS[2], heading: 0, preset: 'frigate2', tabId: 'viz-projects', color: '#2dd4bf' },
      { id: 'cap1', label: 'CAP-1', kind: 'jet', x: 0, z: -56, heading: 0, preset: 'jetPilot', color: '#4ade80' },
      { id: 'cap2', label: 'CAP-2', kind: 'jet', x: -8, z: -64, heading: 0, preset: 'jetPilot', color: '#4ade80' },
      { id: 'awacs', label: 'E-2D', kind: 'jet', x: 58, z: -16, heading: 0, preset: 'overview', color: '#a78bfa' },
      { id: 'helo1', label: 'MH-60R', kind: 'helo', x: 42, z: 4, heading: 0, preset: 'heloPilot', color: '#facc15' },
      { id: 'helo2', label: 'ASW', kind: 'helo', x: 34, z: 22, heading: 0, preset: 'heloPilot', color: '#fde047' },
      { id: 'vertrep', label: 'VERTREP', kind: 'helo', x: -18, z: 10, heading: 0, preset: 'heloPilot', color: '#fde047' },
    ],
    hud: {
      mode: 'none',
      headingDeg: 0,
      pitchDeg: 0,
      rollDeg: 0,
      airspeedKts: 365,
      altitudeFt: 4500,
      radarAltFt: 230,
      torquePct: 74,
      fleetSpeedKts: 22.4,
      fleetCourseDeg: 0,
      windOverDeckKts: 28.5,
    },
  };
}

export interface FleetLaunchState {
  tabId: FleetTabId;
  callsign: string;
  code: string;
  vessel: VesselKind;
  action: LaunchActionKind;
  phase: LaunchPhase;
  accentHex: string;
}

export type TimeOfDay = 'day' | 'dusk' | 'night';

export interface TourStop {
  tabId: FleetTabId;
  preset: CameraPresetId;
  vesselLabel: string;
  title: string;
  caption: string;
  accentHex: string;
}

export const TOUR_STOPS: TourStop[] = [
  {
    tabId: 'summary',
    preset: 'carrier',
    vesselLabel: 'Carrier',
    title: 'Executive Summary',
    caption: 'Analytics, BI strategy & data engineering overview.',
    accentHex: '#0284C7',
  },
  {
    tabId: 'tech-core',
    preset: 'destroyer',
    vesselLabel: 'Destroyer',
    title: 'Tech Core & Skills',
    caption: 'SQL, Python, Power BI, cloud warehouses & ML stacks.',
    accentHex: '#0EA5E9',
  },
  {
    tabId: 'education',
    preset: 'supply',
    vesselLabel: 'Supply Ship',
    title: 'Education & Certifications',
    caption: 'Academic credentials and industry certifications.',
    accentHex: '#10B981',
  },
  {
    tabId: 'ml-projects',
    preset: 'cruiser',
    vesselLabel: 'Cruiser',
    title: 'ML & Analytics Projects',
    caption: 'Production dashboards, predictive models & pipelines.',
    accentHex: '#2563EB',
  },
  {
    tabId: 'contact',
    preset: 'submarine',
    vesselLabel: 'Submarine',
    title: 'Direct Contact',
    caption: 'Available for analytics, BI & data science roles.',
    accentHex: '#F59E0B',
  },
];
