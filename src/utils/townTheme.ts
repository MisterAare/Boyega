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
    label: 'Modern City',
    transportVerb: 'Driving',
    backdropBg: '#4ca1e8',
    surfaceBg: 'bg-[#F7FAFE]',
    panelBg: 'bg-white',
    border: 'border-[#D2E2F2]',
    softBg: 'bg-[#EAF3FC]',
    softHover: 'hover:bg-[#DCEAF9]',
    ink: 'text-[#0F172A]',
    mutedInk: 'text-[#475569]',
    accentHex: '#1258A8',
    accentBg: 'bg-[#1258A8]',
    accentHoverBg: 'hover:bg-[#0D4382]',
    accentText: 'text-[#1258A8]',
    hubBg: 'bg-[#1E4031]',
    ringFocus: 'focus-visible:ring-[#1258A8]',
  },
  evening: {
    id: 'evening',
    label: 'Future Town',
    transportVerb: 'Flying',
    backdropBg: '#99a6ae',
    surfaceBg: 'bg-[#F8F8F6]',
    panelBg: 'bg-white',
    border: 'border-[#DCDCD6]',
    softBg: 'bg-[#F0EFEA]',
    softHover: 'hover:bg-[#E4E3DC]',
    ink: 'text-[#1F252B]',
    mutedInk: 'text-[#525A62]',
    accentHex: '#A6601A',
    accentBg: 'bg-[#A6601A]',
    accentHoverBg: 'hover:bg-[#8A4F14]',
    accentText: 'text-[#A6601A]',
    hubBg: 'bg-[#252B31]',
    ringFocus: 'focus-visible:ring-[#A6601A]',
  },
};
