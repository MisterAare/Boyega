import { useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Compass,
  CornerUpLeft,
  CornerUpRight,
  Eye,
  Flag,
  Navigation,
  Pause,
  Play,
  SkipForward,
} from 'lucide-react';
import {
  ERA_PLAZA_EDGES,
  ERA_ROAD_EDGES,
  getStopPlacement,
  TownEra,
  VILLAGE_STOPS,
} from '../data/villageData';
import {
  formatRideClock,
  RidePace,
  RideTelemetrySnapshot,
  TurnDirection,
} from '../utils/rideNavigation';
import { EraTheme } from '../utils/townTheme';

interface RideTopNavBannerProps {
  telemetry: RideTelemetrySnapshot;
}

function TurnIcon({ direction }: { direction: TurnDirection }) {
  if (direction === 'left') return <CornerUpLeft className="w-3.5 h-3.5 text-[#111518]" />;
  if (direction === 'right') return <CornerUpRight className="w-3.5 h-3.5 text-[#111518]" />;
  if (direction === 'arrive') return <Flag className="w-3.5 h-3.5 text-[#111518]" />;
  if (direction === 'landmark') return <Navigation className="w-3.5 h-3.5 text-[#111518]" />;
  return <ArrowUp className="w-3.5 h-3.5 text-[#111518]" />;
}

export function RideTopNavBanner({ telemetry }: RideTopNavBannerProps) {
  const { banner } = telemetry;

  return (
    <div className="no-print pointer-events-none fixed top-[calc(3.55rem+env(safe-area-inset-top))] [@media(max-height:500px)]:top-[3.2rem] sm:top-[4.45rem] inset-x-2.5 sm:inset-x-4 z-20 flex justify-center">
      <div className="pointer-events-auto flex items-center gap-2 w-full max-w-sm sm:max-w-md bg-[#16191D] text-white border border-white/15 rounded-xl px-2.5 py-1 shadow-lg">
        <div className="w-6 h-6 rounded-lg bg-[#A3E635] inline-flex items-center justify-center shrink-0">
          <TurnIcon direction={banner.direction} />
        </div>
        <div className="min-w-0 flex-1 flex items-baseline gap-1.5">
          <span className="font-mono text-xs font-bold text-white tabular-nums shrink-0">
            {banner.distanceLabel}
          </span>
          <span className="text-xs font-medium text-neutral-100 truncate">
            {banner.instruction}
          </span>
        </div>
        <span className="text-[11px] font-mono font-semibold text-[#A3E635] tabular-nums shrink-0">
          {telemetry.isPaused ? 'Paused' : telemetry.etaLabel}
        </span>
      </div>
    </div>
  );
}

function RideMiniMap({
  era,
  telemetry,
}: {
  era: TownEra;
  telemetry: RideTelemetrySnapshot;
}) {
  const roadSegments = [...ERA_ROAD_EDGES[era], ...ERA_PLAZA_EDGES[era]];
  const routePath = telemetry.routePoints
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.z.toFixed(1)}`)
    .join(' ');
  const headingDeg = 180 - (telemetry.vehicleYaw * 180) / Math.PI;

  return (
    <div
      className="w-8 h-8 rounded-lg bg-[#111518] border border-neutral-800 overflow-hidden shrink-0"
      aria-hidden="true"
    >
      <svg viewBox="-30 -25 60 58" className="w-full h-full">
        <path
          d="M -32 18.8 Q -6 17.6 32 7.5"
          fill="none"
          stroke="#0ea5e9"
          strokeOpacity="0.45"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        {roadSegments.map(([x1, z1, x2, z2], idx) => (
          <line
            key={idx}
            x1={x1}
            y1={z1}
            x2={x2}
            y2={z2}
            stroke="#3f4752"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
        ))}
        {routePath && (
          <path
            d={routePath}
            fill="none"
            stroke="#A3E635"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {VILLAGE_STOPS.map((stop) => {
          const p = getStopPlacement(stop, era);
          const isTarget = telemetry.stopId === stop.id;
          return (
            <circle
              key={stop.id}
              cx={p.position[0]}
              cy={p.position[1]}
              r={isTarget ? 1.85 : 0.9}
              fill={isTarget ? '#A3E635' : '#64748b'}
              stroke={isTarget ? '#111518' : 'none'}
              strokeWidth={isTarget ? 0.55 : 0}
            />
          );
        })}
        <g
          transform={`translate(${telemetry.vehicleX.toFixed(2)}, ${telemetry.vehicleZ.toFixed(2)}) rotate(${headingDeg.toFixed(1)})`}
        >
          <polygon
            points="0,-2.4 1.7,1.8 0,0.85 -1.7,1.8"
            fill="#ffffff"
            stroke="#111518"
            strokeWidth="0.45"
          />
        </g>
      </svg>
    </div>
  );
}

interface RideTelemetryDockProps {
  telemetry: RideTelemetrySnapshot;
  era: TownEra;
  theme: EraTheme;
  ridePace: RidePace;
  onChangePace: (pace: RidePace) => void;
  onTogglePause: () => void;
  onArriveNow: () => void;
  onSwitchToOverview: () => void;
  onEndRide: () => void;
}

const PACE_OPTIONS: { id: RidePace; label: string }[] = [
  { id: 'slow', label: 'Slow' },
  { id: 'normal', label: 'Normal' },
  { id: 'fast', label: 'Fast' },
];

export function RideTelemetryDock({
  telemetry,
  era,
  theme,
  ridePace,
  onChangePace,
  onTogglePause,
  onArriveNow,
  onSwitchToOverview,
  onEndRide,
}: RideTelemetryDockProps) {
  const [isMinimized, setIsMinimized] = useState(false);

  if (isMinimized) {
    return (
      <div className="no-print pointer-events-none fixed bottom-[max(0.6rem,env(safe-area-inset-bottom))] inset-x-3 z-20 flex justify-center">
        <div className="pointer-events-auto flex items-center gap-2 bg-white border border-neutral-200 rounded-xl px-2.5 py-1 shadow-lg max-w-md">
          <RideMiniMap era={era} telemetry={telemetry} />
          <div className="min-w-0 flex-1 pr-1">
            <div className="text-[11px] font-semibold text-neutral-900 truncate">
              {telemetry.stopTitle}
            </div>
            <div className="font-mono text-[10px] text-neutral-500 tabular-nums whitespace-nowrap">
              {formatRideClock(telemetry.elapsedSec)} · {telemetry.etaLabel}
            </div>
          </div>
          <button
            type="button"
            onClick={onTogglePause}
            aria-label={telemetry.isPaused ? 'Resume ride' : 'Pause ride'}
            className="inline-flex items-center justify-center w-9 h-9 sm:w-7 sm:h-7 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-900 transition-colors shrink-0"
          >
            {telemetry.isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onArriveNow}
            className={`inline-flex items-center gap-1 px-2.5 min-h-[36px] sm:min-h-[28px] rounded-lg ${theme.softBg} ${theme.accentText} ${theme.softHover} text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0`}
          >
            <SkipForward className="w-3 h-3" />
            <span>Open</span>
          </button>
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            title="Show ride controls"
            aria-label="Expand ride bar"
            className="inline-flex items-center justify-center w-9 h-9 sm:w-7 sm:h-7 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 transition-colors shrink-0"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onEndRide}
            title="End ride"
            aria-label="End ride"
            className="inline-flex items-center justify-center w-9 h-9 sm:w-7 sm:h-7 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white transition-colors shrink-0"
          >
            <Compass className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="no-print pointer-events-none fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] inset-x-2 sm:inset-x-3 z-20 flex justify-center">
      <div className="pointer-events-auto w-full max-w-md bg-white border border-neutral-200 rounded-xl px-2.5 py-1.5 [@media(max-height:500px)]:py-1 shadow-xl space-y-1.5 [@media(max-height:500px)]:space-y-1">
        {/* Compact Destination Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <RideMiniMap era={era} telemetry={telemetry} />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-neutral-950 truncate leading-tight">
                {telemetry.stopTitle}
              </div>
              <div className="font-mono text-[10px] text-neutral-500 tabular-nums truncate">
                {formatRideClock(telemetry.elapsedSec)} · ETA {telemetry.etaLabel}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onSwitchToOverview}
              title="Switch to overhead town view (V)"
              className={`inline-flex items-center gap-1 px-2 min-h-[26px] rounded-lg border ${theme.border} ${theme.softBg} ${theme.ink} text-[11px] font-medium ${theme.softHover} transition-colors whitespace-nowrap`}
            >
              <Eye className="w-3 h-3" />
              <span className="hidden sm:inline">Overview</span>
            </button>
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              title="Minimize ride bar"
              aria-label="Minimize ride bar"
              className="inline-flex items-center justify-center w-[26px] h-[26px] rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 transition-colors"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Slim Route Progress Bar */}
        <div className="relative h-1 w-full rounded-full bg-neutral-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#65A30D] transition-[width] duration-150"
            style={{ width: `${Math.max(4, telemetry.progressPct)}%` }}
          />
        </div>

        {/* Compact Controls Row: Pace + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-1">
          <div
            role="group"
            aria-label="Ride pace"
            className="inline-flex items-center gap-0.5 rounded-lg bg-neutral-100 p-0.5 shrink-0"
          >
            {PACE_OPTIONS.map((opt) => {
              const selected = ridePace === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangePace(opt.id)}
                  aria-pressed={selected}
                  className={`px-1.5 sm:px-2 min-h-[32px] sm:min-h-[26px] rounded-md text-[10px] sm:text-[11px] font-medium transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-neutral-900 text-white shadow-sm'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 ml-auto shrink-0">
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={telemetry.isPaused ? 'Resume ride' : 'Pause ride'}
              className="inline-flex items-center justify-center gap-1 px-2 min-h-[32px] sm:min-h-[26px] rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-[11px] font-semibold transition-colors whitespace-nowrap"
            >
              {telemetry.isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              <span className="hidden min-[400px]:inline">
                {telemetry.isPaused ? 'Resume' : 'Pause'}
              </span>
            </button>

            <button
              type="button"
              onClick={onArriveNow}
              className={`inline-flex items-center justify-center gap-1 px-2 min-h-[32px] sm:min-h-[26px] rounded-lg ${theme.softBg} ${theme.accentText} ${theme.softHover} text-[11px] font-semibold transition-colors whitespace-nowrap`}
            >
              <SkipForward className="w-3 h-3" />
              <span>Open</span>
            </button>

            <button
              type="button"
              onClick={onEndRide}
              className="inline-flex items-center justify-center gap-1 px-2 min-h-[32px] sm:min-h-[26px] rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
            >
              <Compass className="w-3 h-3" />
              <span>End</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
