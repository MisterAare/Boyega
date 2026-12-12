import { TownEra } from '../data/villageData';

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
    label: 'Day Village',
    transportVerb: 'Riding',
    backdropBg: '#6F9E2E',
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
