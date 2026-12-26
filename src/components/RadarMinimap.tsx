import { useState } from 'react';
import { ChevronDown, Radar } from 'lucide-react';
import {
  CameraPresetId,
  CRUISER_POS,
  DESTROYER_POS,
  FleetTabId,
  FRIGATE1_POS,
  FRIGATE2_POS,
  SUBMARINE_POS,
  SUPPLY_SHIP_POS,
} from '../data/fleetData';

interface MinimapDot {
  preset: CameraPresetId;
  tabId: FleetTabId;
  label: string;
  x: number;
  z: number;
  color: string;
  isCarrier?: boolean;
}

const VESSEL_DOTS: MinimapDot[] = [
  { preset: 'carrier', tabId: 'summary', label: 'Carrier · Summary', x: 0, z: 0, color: '#0284C7', isCarrier: true },
  { preset: 'destroyer', tabId: 'tech-core', label: 'Destroyer · Tech Core', x: DESTROYER_POS[0], z: DESTROYER_POS[2], color: '#0EA5E9' },
  { preset: 'cruiser', tabId: 'ml-projects', label: 'Cruiser · ML Projects', x: CRUISER_POS[0], z: CRUISER_POS[2], color: '#2563EB' },
  { preset: 'supply', tabId: 'education', label: 'Supply · Education', x: SUPPLY_SHIP_POS[0], z: SUPPLY_SHIP_POS[2], color: '#10B981' },
  { preset: 'submarine', tabId: 'contact', label: 'Submarine · Contact', x: SUBMARINE_POS[0], z: SUBMARINE_POS[2], color: '#F59E0B' },
  { preset: 'frigate1', tabId: 'hobbies', label: 'Port Frigate · Interests', x: FRIGATE1_POS[0], z: FRIGATE1_POS[2], color: '#64748B' },
  { preset: 'frigate2', tabId: 'viz-projects', label: 'Stbd Frigate · BI Visuals', x: FRIGATE2_POS[0], z: FRIGATE2_POS[2], color: '#06B6D4' },
];

// Map real world formation bounds [-80..80] X [-55..55] into 148x112 SVG viewBox
function toSvg(x: number, z: number): { cx: number; cy: number } {
  const cx = 74 + (x / 84) * 62;
  const cy = 58 + (z / 54) * 44;
  return { cx, cy };
}

interface RadarMinimapProps {
  activePreset: CameraPresetId;
  activeTabId: FleetTabId | null;
  timeOfDay: 'day' | 'dusk' | 'night';
  onSelectVessel: (preset: CameraPresetId, tabId: FleetTabId) => void;
}

export function RadarMinimap({
  activePreset,
  activeTabId,
  timeOfDay,
  onSelectVessel,
}: RadarMinimapProps) {
  const [collapsed, setCollapsed] = useState(false);
  const isDark = timeOfDay === 'night';

  return (
    <div className="no-print hidden md:block fixed left-4 bottom-4 z-20 pointer-events-auto">
      <div
        className={`rounded-2xl backdrop-blur-md border shadow-lg overflow-hidden transition-colors ${
          isDark
            ? 'bg-slate-950/72 border-sky-400/25 text-slate-100'
            : 'bg-white/82 border-white/75 text-slate-900'
        }`}
      >
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand radar minimap' : 'Collapse radar minimap'}
          className={`w-full px-3 py-1.5 flex items-center justify-between gap-3 text-[10px] font-mono font-semibold uppercase tracking-wider cursor-pointer transition-colors ${
            isDark ? 'hover:bg-white/5 text-sky-200' : 'hover:bg-slate-100/70 text-slate-600'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Radar className="w-3.5 h-3.5 text-[#0284C7]" />
            <span>Fleet Radar</span>
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${collapsed ? 'rotate-180' : ''}`}
          />
        </button>

        {!collapsed && (
          <div className="px-2 pb-2 pt-0.5">
            <svg
              viewBox="0 0 148 112"
              className={`w-[152px] h-[112px] rounded-xl border ${
                isDark
                  ? 'bg-slate-950/85 border-sky-400/20'
                  : 'bg-sky-950/8 border-slate-200/80'
              }`}
              role="img"
              aria-label="Interactive fleet formation radar minimap"
            >
              {/* Concentric range rings */}
              <circle cx="74" cy="58" r="18" fill="none" stroke={isDark ? 'rgba(56,189,248,0.22)' : 'rgba(2,132,199,0.22)'} strokeWidth="0.8" />
              <circle cx="74" cy="58" r="36" fill="none" stroke={isDark ? 'rgba(56,189,248,0.18)' : 'rgba(2,132,199,0.18)'} strokeWidth="0.8" strokeDasharray="2 2" />
              <circle cx="74" cy="58" r="52" fill="none" stroke={isDark ? 'rgba(56,189,248,0.14)' : 'rgba(2,132,199,0.14)'} strokeWidth="0.8" />
              {/* Crosshair */}
              <line x1="74" y1="6" x2="74" y2="108" stroke={isDark ? 'rgba(56,189,248,0.14)' : 'rgba(2,132,199,0.12)'} strokeWidth="0.7" />
              <line x1="12" y1="58" x2="136" y2="58" stroke={isDark ? 'rgba(56,189,248,0.14)' : 'rgba(2,132,199,0.12)'} strokeWidth="0.7" />
              {/* Heading tick (N / -Z) */}
              <text x="74" y="13" textAnchor="middle" fontSize="6.5" fontFamily="monospace" fill={isDark ? '#7dd3fc' : '#0369a1'} opacity="0.7">
                HDG -Z
              </text>

              {/* Clickable Vessel Dots */}
              {VESSEL_DOTS.map((d) => {
                const { cx, cy } = toSvg(d.x, d.z);
                const selected = activePreset === d.preset || activeTabId === d.tabId;
                return (
                  <g
                    key={d.preset}
                    className="cursor-pointer group"
                    onClick={() => onSelectVessel(d.preset, d.tabId)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Jump to ${d.label}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectVessel(d.preset, d.tabId);
                      }
                    }}
                  >
                    <title>{d.label}</title>
                    {selected && (
                      <circle cx={cx} cy={cy} r={d.isCarrier ? 9 : 7} fill="none" stroke={d.color} strokeWidth="1.2" opacity="0.85" />
                    )}
                    {d.isCarrier ? (
                      <rect
                        x={cx - 3.5}
                        y={cy - 6}
                        width="7"
                        height="12"
                        rx="1.5"
                        fill={d.color}
                        stroke="#ffffff"
                        strokeWidth="1"
                      />
                    ) : (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="3.8"
                        fill={d.color}
                        stroke="#ffffff"
                        strokeWidth="0.9"
                      />
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}
