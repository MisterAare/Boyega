import { TownAtmosphere, TownEra } from '../data/villageData';

export interface EraTheme {
  id: TownEra;
  label: string;
  transportVerb: string;
  backdropBg: string;
  surfaceBg: string;
  panelBg: string;
  border: string;
  softBg: string;
  softHover: string;
  ink: string;
  mutedInk: string;
  accentHex: string;
  accentBg: string;
  accentHoverBg: string;
  accentText: string;
  hubBg: string;
  ringFocus: string;
}

export const ERA_THEMES: Record<TownEra, EraTheme> = {
  day: {
    id: 'day',
    label: 'Coastal Town',
    transportVerb: 'Riding',
    backdropBg: '#7CB8D8',
    surfaceBg: 'bg-[#FAFDF8]',
    panelBg: 'bg-white',
    border: 'border-[#D7E2CF]',
    softBg: 'bg-[#EFF5EA]',
    softHover: 'hover:bg-[#E4EEDD]',
    ink: 'text-[#172114]',
    mutedInk: 'text-[#52604D]',
    accentHex: '#2F6B2D',
    accentBg: 'bg-[#2F6B2D]',
    accentHoverBg: 'hover:bg-[#245322]',
    accentText: 'text-[#2F6B2D]',
    hubBg: 'bg-[#C86D3B]',
    ringFocus: 'focus-visible:ring-[#2F6B2D]',
  },
};

export interface AtmosphereVisualPreset {
  id: TownAtmosphere;
  label: string;
  backdropHex: string;
  overviewSkyHex: number;
  riderSkyHex: number;
  overviewFogHex: number;
  riderFogHex: number;
  sunColorHex: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  envIntensity: number;
  exposure: number;
  waterHex: number;
  windowEmissive: number;
  flameEmissive: number;
  nightLightIntensity: number;
  starOpacity: number;
  celestialHex: number;
  celestialEmissiveHex: number;
}

export const ATMOSPHERE_PRESETS: Record<TownAtmosphere, AtmosphereVisualPreset> = {
  morning: {
    id: 'morning',
    label: 'Morning',
    backdropHex: '#E0AE84',
    overviewSkyHex: 0xe0ae84,
    riderSkyHex: 0xf0c59c,
    overviewFogHex: 0xdfb088,
    riderFogHex: 0xedc6a0,
    sunColorHex: 0xffba6b,
    sunIntensity: 2.05,
    sunPos: [42, 16, 18],
    hemiSkyHex: 0xcdd8f0,
    hemiGroundHex: 0x4b5c26,
    hemiIntensity: 0.62,
    envIntensity: 0.34,
    exposure: 0.96,
    waterHex: 0x2685b8,
    windowEmissive: 1.5,
    flameEmissive: 2.6,
    nightLightIntensity: 0.5,
    starOpacity: 0.0,
    celestialHex: 0xffe2a8,
    celestialEmissiveHex: 0xffb357,
  },
  afternoon: {
    id: 'afternoon',
    label: 'Afternoon',
    backdropHex: '#69AAD0',
    overviewSkyHex: 0x69aad0,
    riderSkyHex: 0x8cc7e8,
    overviewFogHex: 0x7cb8de,
    riderFogHex: 0xadd7ef,
    sunColorHex: 0xfff0cc,
    sunIntensity: 2.15,
    sunPos: [28, 38, 22],
    hemiSkyHex: 0xbce2f7,
    hemiGroundHex: 0x3b581e,
    hemiIntensity: 0.52,
    envIntensity: 0.3,
    exposure: 0.94,
    waterHex: 0x1b8ad1,
    windowEmissive: 0.55,
    flameEmissive: 2.2,
    nightLightIntensity: 0.0,
    starOpacity: 0.0,
    celestialHex: 0xfff6d1,
    celestialEmissiveHex: 0xffe394,
  },
  night: {
    id: 'night',
    label: 'Night',
    backdropHex: '#0A1426',
    overviewSkyHex: 0x0a1426,
    riderSkyHex: 0x0f1c35,
    overviewFogHex: 0x0b162a,
    riderFogHex: 0x101d36,
    sunColorHex: 0x8ab4ff,
    sunIntensity: 0.92,
    sunPos: [-28, 36, -20],
    hemiSkyHex: 0x263e6e,
    hemiGroundHex: 0x0c1612,
    hemiIntensity: 0.52,
    envIntensity: 0.2,
    exposure: 0.98,
    waterHex: 0x10335c,
    windowEmissive: 3.4,
    flameEmissive: 3.6,
    nightLightIntensity: 3.0,
    starOpacity: 0.92,
    celestialHex: 0xe6f0ff,
    celestialEmissiveHex: 0xc2d8ff,
  },
};
