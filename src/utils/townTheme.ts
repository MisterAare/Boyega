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
  afternoon: {
    id: 'afternoon',
    label: 'Modern Town',
    transportVerb: 'Driving',
    backdropBg: '#8bc4e8',
    surfaceBg: 'bg-[#F8FAFC]',
    panelBg: 'bg-white',
    border: 'border-[#D5E0EC]',
    softBg: 'bg-[#EDF3F9]',
    softHover: 'hover:bg-[#DFEAF5]',
    ink: 'text-[#0F172A]',
    mutedInk: 'text-[#475569]',
    accentHex: '#0F4C81',
    accentBg: 'bg-[#0F4C81]',
    accentHoverBg: 'hover:bg-[#0B3B65]',
    accentText: 'text-[#0F4C81]',
    hubBg: 'bg-[#B45309]',
    ringFocus: 'focus-visible:ring-[#0F4C81]',
  },
  evening: {
    id: 'evening',
    label: 'Evening Town',
    transportVerb: 'Driving',
    backdropBg: '#3a4f7a',
    surfaceBg: 'bg-[#FDFBF7]',
    panelBg: 'bg-white',
    border: 'border-[#E5DCCB]',
    softBg: 'bg-[#F8F1E4]',
    softHover: 'hover:bg-[#EFE4D0]',
    ink: 'text-[#1C1917]',
    mutedInk: 'text-[#57534E]',
    accentHex: '#9A4D0C',
    accentBg: 'bg-[#9A4D0C]',
    accentHoverBg: 'hover:bg-[#7C3D08]',
    accentText: 'text-[#9A4D0C]',
    hubBg: 'bg-[#312E81]',
    ringFocus: 'focus-visible:ring-[#9A4D0C]',
  },
};
