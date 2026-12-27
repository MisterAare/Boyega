import { useEffect, useRef, type MutableRefObject } from 'react';
import { X } from 'lucide-react';
import type { FleetTelemetry, FpvMode } from '../data/fleetData';

interface CockpitHudProps {
  mode: FpvMode;
  telemetryRef: MutableRefObject<FleetTelemetry>;
  onExit: () => void;
}

/**
 * Lightweight collimated HUD glass overlay paired with the physical 3D cockpit/bridge cabins.
 * Zero duplicate 2D frame silhouettes — only crisp optical reticles & flight data updated via rAF refs.
 */
export function CockpitHud({ mode, telemetryRef, onExit }: CockpitHudProps) {
  if (mode === 'none') return null;

  return (
    <div className="no-print pointer-events-none fixed inset-0 z-10 overflow-hidden select-none">
      {mode === 'jetPilot' && <JetCollimatedHud telemetryRef={telemetryRef} />}
      {mode === 'heloPilot' && <HeloFlirReticle />}

      {/* Unobtrusive one-tap exit pill clear of top bar & bottom dock */}
      <button
        type="button"
        onClick={onExit}
        aria-label="Exit first-person view and return to Overview"
        className="pointer-events-auto fixed top-[62px] lg:top-[76px] right-3 lg:right-4 z-20 inline-flex items-center gap-1.5 px-3 h-8 rounded-full border border-emerald-400/35 bg-slate-950/76 text-emerald-100 hover:bg-slate-900/92 text-[11px] font-mono font-semibold shadow-lg active:scale-95 transition-all cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
        <span>Exit View</span>
      </button>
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
    const tick = () => {
      const h = telemetryRef.current.hud;
      if (horizonGroupRef.current) {
        const py = Math.max(-44, Math.min(44, h.pitchDeg * 2.1));
        horizonGroupRef.current.setAttribute(
          'transform',
          `translate(200 ${110 + py}) rotate(${(-h.rollDeg).toFixed(2)})`,
        );
      }
      if (spdRef.current) spdRef.current.textContent = String(Math.round(h.airspeedKts));
      if (altRef.current) altRef.current.textContent = String(Math.round(h.altitudeFt)).padStart(4, '0');
      if (hdgRef.current) hdgRef.current.textContent = String(Math.round(h.headingDeg) % 360).padStart(3, '0');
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

function HeloFlirReticle() {
  return (
    <div className="absolute inset-x-0 top-[34%] flex justify-center">
      <svg viewBox="0 0 220 140" className="w-[156px] md:w-[196px] h-auto opacity-80" aria-hidden="true">
        <g stroke="#5eead4" strokeWidth="1.25" fill="none">
          <path d="M 48,26 L 34,26 L 34,40" />
          <path d="M 172,26 L 186,26 L 186,40" />
          <path d="M 34,100 L 34,114 L 48,114" />
          <path d="M 186,100 L 186,114 L 172,114" />
          <line x1="96" y1="70" x2="105" y2="70" />
          <line x1="115" y1="70" x2="124" y2="70" />
          <line x1="110" y1="56" x2="110" y2="65" />
          <line x1="110" y1="75" x2="110" y2="84" />
          <circle cx="110" cy="70" r="2" fill="#5eead4" />
        </g>
      </svg>
    </div>
  );
}
