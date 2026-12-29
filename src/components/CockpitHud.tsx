import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { Radio, Volume2, VolumeX, X } from 'lucide-react';
import type { FleetTelemetry, FpvMode } from '../data/fleetData';
import { getActiveRadioCaption, type RadioCommsEvent } from '../utils/navalAudio';

interface CockpitHudProps {
  mode: FpvMode;
  telemetryRef: MutableRefObject<FleetTelemetry>;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onExit: () => void;
}

/**
 * Lightweight collimated HUD glass overlay paired with the physical 3D cockpit/bridge cabins.
 * Zero duplicate 2D frame silhouettes — only crisp optical reticles & flight data updated via rAF refs.
 */
export function CockpitHud({ mode, telemetryRef, audioEnabled, onToggleAudio, onExit }: CockpitHudProps) {
  if (mode === 'none') return null;

  return (
    <div className="no-print pointer-events-none fixed inset-0 z-10 overflow-hidden select-none">
      {mode === 'jetPilot' && <JetCollimatedHud telemetryRef={telemetryRef} />}
      {mode === 'heloPilot' && <HeloFlirReticle telemetryRef={telemetryRef} />}

      {/* Unified top control stack: clears header & mobile left radar button with zero overlaps */}
      <div className="fixed top-[max(56px,calc(env(safe-area-inset-top)+48px))] lg:top-[72px] inset-x-0 z-20 flex flex-col items-center gap-1.5 pr-[max(0.625rem,env(safe-area-inset-right))] pl-[max(3.5rem,calc(env(safe-area-inset-left)+3.1rem))] md:pl-4 md:pr-4">
        <div className={`relative w-full flex items-center gap-1.5 ${mode === 'carrierCaptain' ? 'justify-between md:justify-end' : 'justify-end'}`}>
          {mode === 'carrierCaptain' && <BridgeWingSnapBar />}

          <div className="pointer-events-auto inline-flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleAudio}
              aria-pressed={audioEnabled}
              aria-label={audioEnabled ? 'Mute cockpit audio and radio comms' : 'Enable cockpit audio and radio comms'}
              title={audioEnabled ? 'Mute radio & engine audio' : 'Enable radio & engine audio'}
              className={`inline-flex items-center justify-center gap-1.5 w-8 sm:w-auto sm:px-2.5 h-8 rounded-full border text-[11px] font-mono font-semibold shadow-lg active:scale-95 transition-all cursor-pointer whitespace-nowrap ${
                audioEnabled
                  ? 'border-sky-400/45 bg-slate-950/88 text-sky-200 hover:bg-slate-900'
                  : 'border-slate-400/35 bg-slate-950/82 text-slate-300 hover:bg-slate-900'
              }`}
            >
              {audioEnabled ? <Volume2 className="w-3.5 h-3.5 text-sky-300" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{audioEnabled ? 'Radio On' : 'Muted'}</span>
            </button>

            <button
              type="button"
              onClick={onExit}
              aria-label="Exit first-person view and return to Overview"
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 h-8 rounded-full border border-emerald-400/35 bg-slate-950/88 text-emerald-100 hover:bg-slate-900 text-[10.5px] sm:text-[11px] font-mono font-semibold shadow-lg active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Exit</span>
              <span className="hidden sm:inline">Exit View</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live VHF/UHF radio callsign caption placed cleanly below BOTH the top bar and the mobile radar button */}
      <RadioCommsTicker audioEnabled={audioEnabled} />
    </div>
  );
}

function RadioCommsTicker({ audioEnabled }: { audioEnabled: boolean }) {
  const [comms, setComms] = useState<RadioCommsEvent | null>(() => getActiveRadioCaption());

  useEffect(() => {
    const onComms = (e: Event) => {
      const detail = (e as CustomEvent<RadioCommsEvent>).detail;
      if (!detail || !detail.active) {
        setComms(null);
      } else {
        setComms(detail);
      }
    };
    window.addEventListener('radio-comms-update', onComms);
    return () => window.removeEventListener('radio-comms-update', onComms);
  }, []);

  if (!audioEnabled || !comms || !comms.active) return null;

  return (
    <div className="fixed top-[max(104px,calc(env(safe-area-inset-top)+96px))] md:top-[max(98px,calc(env(safe-area-inset-top)+90px))] lg:top-[114px] inset-x-0 z-20 flex justify-center px-3">
      <div
        role="status"
        aria-live="polite"
        className="max-w-[min(94vw,540px)] px-2.5 sm:px-3 py-1 rounded-full border border-sky-400/35 bg-slate-950/88 text-slate-100 shadow-lg flex items-center gap-1.5 sm:gap-2 font-mono text-[9.5px] sm:text-[10.5px] leading-snug"
      >
        <Radio className="w-3 h-3 text-emerald-400 shrink-0 animate-pulse" />
        <span className="text-sky-300 font-bold tracking-wider shrink-0">
          {comms.channel} · {comms.callsign}
        </span>
        <span className="text-slate-100/95 truncate">{comms.text}</span>
      </div>
    </div>
  );
}

function BridgeWingSnapBar() {
  const snapTo = (yawRad: number) => {
    window.dispatchEvent(new CustomEvent('bridge-yaw-snap', { detail: yawRad }));
  };

  return (
    <div
      role="group"
      aria-label="Bridge wing lookout direction"
      title="Drag anywhere to look around or tap a lookout angle"
      className="pointer-events-auto md:absolute md:left-1/2 md:-translate-x-1/2 inline-flex items-center gap-0.5 p-0.5 h-8 rounded-full border border-sky-400/30 bg-slate-950/86 text-slate-100 shadow-lg shrink-0"
    >
      {(
        [
          ['Port', 1.08],
          ['Ahead', 0],
          ['Stbd', -1.08],
        ] as [string, number][]
      ).map(([label, yaw]) => (
        <button
          key={label}
          type="button"
          onClick={() => snapTo(yaw)}
          className="h-7 px-2 sm:px-2.5 rounded-full font-mono text-[10px] sm:text-[10.5px] font-semibold tracking-wide text-sky-100 hover:bg-sky-400/22 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function JetCollimatedHud({ telemetryRef }: { telemetryRef: MutableRefObject<FleetTelemetry> }) {
  const horizonGroupRef = useRef<SVGGElement | null>(null);
  const spdRef = useRef<HTMLSpanElement | null>(null);
  const altRef = useRef<HTMLSpanElement | null>(null);
  const hdgRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let lastDraw = 0;
    const tick = (now: number) => {
      const h = telemetryRef.current.hud;
      if (horizonGroupRef.current) {
        const py = Math.max(-44, Math.min(44, h.pitchDeg * 2.1));
        horizonGroupRef.current.setAttribute(
          'transform',
          `translate(200 ${110 + py}) rotate(${(-h.rollDeg).toFixed(2)})`,
        );
      }
      if (now - lastDraw >= 75) {
        lastDraw = now;
        if (spdRef.current) spdRef.current.textContent = String(Math.round(h.airspeedKts));
        if (altRef.current) altRef.current.textContent = String(Math.round(h.altitudeFt)).padStart(4, '0');
        if (hdgRef.current) hdgRef.current.textContent = String(Math.round(h.headingDeg) % 360).padStart(3, '0');
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [telemetryRef]);

  // Positioned cleanly in upper-center aligned inside the 3D jet HUD combiner glass
  return (
    <div className="absolute inset-x-0 top-[30%] md:top-[28%] flex justify-center">
      <div className="relative w-[min(78vw,310px)] h-[min(36vh,175px)]">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 font-mono text-[#34f5a8] text-[10px] font-bold tracking-widest drop-shadow-[0_0_4px_rgba(52,245,168,0.55)] tabular-nums">
          HDG <span ref={hdgRef}>000</span>°
        </div>
        <div className="absolute left-1 top-1/2 -translate-y-1/2 font-mono text-[#34f5a8] text-[11px] font-bold drop-shadow-[0_0_4px_rgba(52,245,168,0.55)] tabular-nums">
          <span ref={spdRef}>365</span>
          <span className="block text-[7.5px] opacity-80">KTS</span>
        </div>
        <div className="absolute right-1 top-1/2 -translate-y-1/2 text-right font-mono text-[#34f5a8] text-[11px] font-bold drop-shadow-[0_0_4px_rgba(52,245,168,0.55)] tabular-nums">
          <span ref={altRef}>4500</span>
          <span className="block text-[7.5px] opacity-80">FT</span>
        </div>

        <svg viewBox="0 0 400 220" className="w-full h-full overflow-hidden" aria-hidden="true">
          <g ref={horizonGroupRef} transform="translate(200 110)">
            <line x1="-102" y1="0" x2="-22" y2="0" stroke="#34f5a8" strokeWidth="1.6" opacity="0.88" />
            <line x1="22" y1="0" x2="102" y2="0" stroke="#34f5a8" strokeWidth="1.6" opacity="0.88" />
            {[-24, -48].map((y, idx) => (
              <g key={`p-${y}`} opacity="0.68">
                <line x1="-40" y1={y} x2="-16" y2={y} stroke="#34f5a8" strokeWidth="1.15" />
                <line x1="16" y1={y} x2="40" y2={y} stroke="#34f5a8" strokeWidth="1.15" />
                <text x="-46" y={y + 3} fill="#34f5a8" fontSize="8" textAnchor="end" fontFamily="monospace">
                  {(idx + 1) * 5}
                </text>
              </g>
            ))}
            {[24, 48].map((y, idx) => (
              <g key={`n-${y}`} opacity="0.6">
                <line x1="-40" y1={y} x2="-16" y2={y} stroke="#34f5a8" strokeWidth="1.1" strokeDasharray="4 3" />
                <line x1="16" y1={y} x2="40" y2={y} stroke="#34f5a8" strokeWidth="1.1" strokeDasharray="4 3" />
                <text x="46" y={y + 3} fill="#34f5a8" fontSize="8" textAnchor="start" fontFamily="monospace">
                  -{(idx + 1) * 5}
                </text>
              </g>
            ))}
          </g>
          <g transform="translate(200 110)" stroke="#34f5a8" strokeWidth="1.5" fill="none" opacity="0.95">
            <circle cx="0" cy="0" r="6" />
            <line x1="-16" y1="0" x2="-6" y2="0" />
            <line x1="6" y1="0" x2="16" y2="0" />
            <line x1="0" y1="-10" x2="0" y2="-6" />
          </g>
        </svg>
      </div>
    </div>
  );
}

function HeloFlirReticle({ telemetryRef }: { telemetryRef: MutableRefObject<FleetTelemetry> }) {
  const hdgRef = useRef<HTMLSpanElement | null>(null);
  const spdRef = useRef<HTMLSpanElement | null>(null);
  const raltRef = useRef<HTMLSpanElement | null>(null);
  const phaseRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let lastDraw = 0;
    const tick = (now: number) => {
      if (now - lastDraw >= 75) {
        lastDraw = now;
        const h = telemetryRef.current.hud;
        if (hdgRef.current) hdgRef.current.textContent = String(Math.round(h.headingDeg) % 360).padStart(3, '0');
        if (spdRef.current) spdRef.current.textContent = String(Math.round(h.airspeedKts));
        if (raltRef.current) raltRef.current.textContent = String(Math.round(h.radarAltFt));
        if (phaseRef.current) phaseRef.current.textContent = h.phaseLabel || 'PATROL';
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [telemetryRef]);

  return (
    <div className="absolute inset-x-0 top-[29%] md:top-[30%] flex justify-center">
      <div className="relative w-[min(70vw,264px)] h-[132px] md:h-[146px] flex items-center justify-center">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 font-mono text-[#5eead4] text-[10px] font-bold tracking-widest drop-shadow-[0_0_4px_rgba(56,189,248,0.6)] tabular-nums">
          HDG <span ref={hdgRef}>000</span>°
        </div>
        <div className="absolute left-0 top-1/2 -translate-y-1/2 font-mono text-[#38bdf8] text-[10.5px] font-bold drop-shadow-[0_0_4px_rgba(56,189,248,0.55)] tabular-nums">
          <span ref={spdRef}>0</span>
          <span className="block text-[7px] text-[#5eead4]/85">GS KTS</span>
        </div>
        <div className="absolute right-0 top-1/2 -translate-y-1/2 text-right font-mono text-[#4ade80] text-[10.5px] font-bold drop-shadow-[0_0_4px_rgba(74,222,128,0.55)] tabular-nums">
          <span ref={raltRef}>0</span>
          <span className="block text-[7px] text-[#5eead4]/85">RALT FT</span>
        </div>
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 px-2 py-[1px] rounded border border-[#38bdf8]/45 bg-slate-950/55 font-mono text-[8.5px] font-bold tracking-widest text-[#38bdf8]">
          <span ref={phaseRef}>DECK SPOOL</span>
        </div>
        <svg viewBox="0 0 220 140" className="w-[152px] md:w-[184px] h-auto opacity-85" aria-hidden="true">
          <g stroke="#5eead4" strokeWidth="1.25" fill="none">
            <path d="M 48,26 L 34,26 L 34,40" />
            <path d="M 172,26 L 186,26 L 186,40" />
            <path d="M 34,100 L 34,114 L 48,114" />
            <path d="M 186,100 L 186,114 L 172,114" />
            <line x1="96" y1="70" x2="105" y2="70" />
            <line x1="115" y1="70" x2="124" y2="70" />
            <line x1="110" y1="56" x2="110" y2="65" />
            <line x1="110" y1="75" x2="110" y2="84" />
            <circle cx="110" cy="70" r="2" fill="#38bdf8" />
          </g>
        </svg>
      </div>
    </div>
  );
}
