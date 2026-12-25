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
    label: 'Executive Analytics',
    transportVerb: 'Exploring',
    backdropBg: '#0C1014',
    surfaceBg: 'bg-[#11161C]',
    panelBg: 'bg-[#161D25]',
    border: 'border-[#25303C]',
    softBg: 'bg-[#1C2530]',
    softHover: 'hover:bg-[#232F3D]',
    ink: 'text-[#F1F5F9]',
    mutedInk: 'text-[#94A3B8]',
    accentHex: '#0D9488',
    accentBg: 'bg-[#0D9488]',
    accentHoverBg: 'hover:bg-[#0F766E]',
    accentText: 'text-[#2DD4BF]',
    hubBg: 'bg-[#0D9488]',
    ringFocus: 'focus-visible:ring-[#2DD4BF]',
  },
};

export interface AtmosphereVisualPreset {
  id: TownAtmosphere;
  label: string;
  backdropHex: string;
}

export const ATMOSPHERE_PRESETS: Record<TownAtmosphere, AtmosphereVisualPreset> = {
  morning: { id: 'morning', label: 'Slate', backdropHex: '#0C1014' },
  afternoon: { id: 'afternoon', label: 'Slate', backdropHex: '#0C1014' },
  night: { id: 'night', label: 'Slate', backdropHex: '#0C1014' },
};
