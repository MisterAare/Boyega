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
    backdropHex: '#E5B993',
    overviewSkyHex: 0xe6ba93,
    riderSkyHex: 0xf4cfa9,
    overviewFogHex: 0xe5b892,
    riderFogHex: 0xf2cfa8,
    sunColorHex: 0xffbe76,
    sunIntensity: 1.95,
    sunPos: [42, 16, 18],
    hemiSkyHex: 0xd4def7,
    hemiGroundHex: 0x5c6d32,
    hemiIntensity: 0.88,
    envIntensity: 0.48,
    exposure: 1.04,
    waterHex: 0x4ca9d4,
    windowEmissive: 1.35,
    flameEmissive: 2.3,
    nightLightIntensity: 0.45,
    starOpacity: 0.0,
    celestialHex: 0xffe2a8,
    celestialEmissiveHex: 0xffb357,
  },
  afternoon: {
    id: 'afternoon',
    label: 'Afternoon',
    backdropHex: '#7CB8D8',
    overviewSkyHex: 0x7cb8d8,
    riderSkyHex: 0x9bd3f2,
    overviewFogHex: 0x89c2e0,
    riderFogHex: 0xbfe2f5,
    sunColorHex: 0xfff2d2,
    sunIntensity: 2.35,
    sunPos: [26, 42, 20],
    hemiSkyHex: 0xdff4ff,
    hemiGroundHex: 0x456b1d,
    hemiIntensity: 0.96,
    envIntensity: 0.58,
    exposure: 1.08,
    waterHex: 0x3eaef0,
    windowEmissive: 0.72,
    flameEmissive: 2.0,
    nightLightIntensity: 0.0,
    starOpacity: 0.0,
    celestialHex: 0xfff6d1,
    celestialEmissiveHex: 0xffe394,
  },
  night: {
    id: 'night',
    label: 'Night',
    backdropHex: '#0B1528',
    overviewSkyHex: 0x0b1528,
    riderSkyHex: 0x101e38,
    overviewFogHex: 0x0c172b,
    riderFogHex: 0x111f38,
    sunColorHex: 0x90b6ff,
    sunIntensity: 0.88,
    sunPos: [-28, 36, -20],
    hemiSkyHex: 0x2c4375,
    hemiGroundHex: 0x0f1a15,
    hemiIntensity: 0.62,
    envIntensity: 0.24,
    exposure: 1.02,
    waterHex: 0x1c4a78,
    windowEmissive: 3.1,
    flameEmissive: 3.2,
    nightLightIntensity: 2.8,
    starOpacity: 0.88,
    celestialHex: 0xe6f0ff,
    celestialEmissiveHex: 0xc2d8ff,
  },
};
