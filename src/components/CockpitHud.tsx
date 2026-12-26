import { useEffect, useRef, type MutableRefObject } from 'react';
import { X } from 'lucide-react';
import type { FleetTelemetry, FpvMode } from '../data/fleetData';

interface CockpitHudProps {
  mode: FpvMode;
  telemetryRef: MutableRefObject<FleetTelemetry>;
  onExit: () => void;
}

/**
 * Lazy-mounted first-person cockpit / bridge overlay.
 * Only mounts the DOM for the currently active FPV view and updates readouts/horizon
 * strictly via requestAnimationFrame DOM refs (zero React setState per frame).
 */
export function CockpitHud({ mode, telemetryRef, onExit }: CockpitHudProps) {
  if (mode === 'none') return null;

  return (
    <div className="no-print pointer-events-none fixed inset-0 z-10 overflow-hidden select-none">
      {mode === 'jetPilot' && <JetCockpitHud telemetryRef={telemetryRef} />}
      {mode === 'heloPilot' && <HeloCockpitHud telemetryRef={telemetryRef} />}
      {mode === 'carrierCaptain' && <BridgeWingHud telemetryRef={telemetryRef} />}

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

function JetCockpitHud({ telemetryRef }: { telemetryRef: MutableRefObject<FleetTelemetry> }) {
  const horizonGroupRef = useRef<SVGGElement | null>(null);
  const spdRef = useRef<HTMLSpanElement | null>(null);
  const altRef = useRef<HTMLSpanElement | null>(null);
  const hdgRef = useRef<HTMLSpanElement | null>(null);
  const pitchRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const h = telemetryRef.current.hud;
      if (horizonGroupRef.current) {
        // World horizon stays level by counter-rotating roll and shifting vertically by pitch
        const py = Math.max(-55, Math.min(55, h.pitchDeg * 2.4));
        horizonGroupRef.current.setAttribute(
          'transform',
          `translate(200 ${120 + py}) rotate(${(-h.rollDeg).toFixed(2)})`,
        );
      }
      if (spdRef.current) spdRef.current.textContent = String(Math.round(h.airspeedKts));
      if (altRef.current) altRef.current.textContent = String(Math.round(h.altitudeFt)).padStart(4, '0');
      if (hdgRef.current) hdgRef.current.textContent = String(Math.round(h.headingDeg) % 360).padStart(3, '0');
      if (pitchRef.current) {
        const p = Math.round(h.pitchDeg);
        pitchRef.current.textContent = `${p >= 0 ? '+' : ''}${p}°`;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [telemetryRef]);

  return (
    <>
      {/* Subtle tinted canopy bow silhouette along top & corner edges */}
      <svg
        viewBox="0 0 1000 560"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full opacity-85"
        aria-hidden="true"
      >
        {/* Dark canopy frame arch */}
        <path
          d="M 0,0 L 1000,0 L 1000,26 Q 500,-12 0,26 Z"
          fill="rgba(8, 16, 26, 0.78)"
        />
        <path
          d="M 0,26 L 92,0 L 108,0 L 14,190 L 0,260 Z"
          fill="rgba(10, 18, 28, 0.52)"
        />
        <path
          d="M 1000,26 L 908,0 L 892,0 L 986,190 L 1000,260 Z"
          fill="rgba(10, 18, 28, 0.52)"
        />
        {/* Subtle bottom cockpit glareshield */}
        <path
          d="M 0,560 L 0,508 Q 500,455 1000,508 L 1000,560 Z"
          fill="rgba(8, 14, 22, 0.58)"
        />
      </svg>

      {/* Center Fighter HUD Combiner Glass */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="relative w-[min(92vw,440px)] h-[min(58vh,290px)]">
          {/* Top Heading Tape */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 flex flex-col items-center font-mono text-[#34f5a8] drop-shadow-[0_0_4px_rgba(52,245,168,0.55)]">
            <div className="px-2 py-0.5 border border-[#34f5a8]/70 bg-slate-950/35 text-[11px] font-bold tracking-widest tabular-nums">
              HDG <span ref={hdgRef}>000</span>°
            </div>
            <div className="w-px h-2 bg-[#34f5a8]/80" />
          </div>

          {/* Left Airspeed Readout */}
          <div className="absolute left-0 top-1/2 -translate-y-1/2 font-mono text-[#34f5a8] drop-shadow-[0_0_4px_rgba(52,245,168,0.55)]">
            <div className="text-[9px] tracking-widest opacity-80">IAS KTS</div>
            <div className="px-2 py-0.5 border border-[#34f5a8]/70 bg-slate-950/35 text-[13px] font-bold tabular-nums">
              <span ref={spdRef}>365</span>
            </div>
          </div>

          {/* Right Altitude Readout */}
          <div className="absolute right-0 top-1/2 -translate-y-1/2 text-right font-mono text-[#34f5a8] drop-shadow-[0_0_4px_rgba(52,245,168,0.55)]">
            <div className="text-[9px] tracking-widest opacity-80">BARO FT</div>
            <div className="px-2 py-0.5 border border-[#34f5a8]/70 bg-slate-950/35 text-[13px] font-bold tabular-nums">
              <span ref={altRef}>4500</span>
            </div>
            <div className="text-[9px] mt-1 opacity-80 tabular-nums">
              PIT <span ref={pitchRef}>+0°</span>
            </div>
          </div>

          {/* Live Pitch Ladder & Horizon Line SVG */}
          <svg
            viewBox="0 0 400 240"
            className="w-full h-full overflow-hidden"
            aria-hidden="true"
          >
            <g ref={horizonGroupRef} transform="translate(200 120)">
              {/* Main Horizon Line */}
              <line x1="-118" y1="0" x2="-24" y2="0" stroke="#34f5a8" strokeWidth="1.6" opacity="0.88" />
              <line x1="24" y1="0" x2="118" y2="0" stroke="#34f5a8" strokeWidth="1.6" opacity="0.88" />
              {/* +10 / +5 pitch bars */}
              {[-24, -48].map((y, idx) => (
                <g key={`p-${y}`} opacity="0.72">
                  <line x1="-44" y1={y} x2="-18" y2={y} stroke="#34f5a8" strokeWidth="1.2" />
                  <line x1="-44" y1={y} x2="-44" y2={y + 6} stroke="#34f5a8" strokeWidth="1.2" />
                  <line x1="18" y1={y} x2="44" y2={y} stroke="#34f5a8" strokeWidth="1.2" />
                  <line x1="44" y1={y} x2="44" y2={y + 6} stroke="#34f5a8" strokeWidth="1.2" />
                  <text x="-52" y={y + 3} fill="#34f5a8" fontSize="8" textAnchor="end" fontFamily="monospace">
                    {(idx + 1) * 5}
                  </text>
                </g>
              ))}
              {/* -5 / -10 dashed dive bars */}
              {[24, 48].map((y, idx) => (
                <g key={`n-${y}`} opacity="0.65">
                  <line x1="-44" y1={y} x2="-18" y2={y} stroke="#34f5a8" strokeWidth="1.1" strokeDasharray="4 3" />
                  <line x1="18" y1={y} x2="44" y2={y} stroke="#34f5a8" strokeWidth="1.1" strokeDasharray="4 3" />
                  <text x="52" y={y + 3} fill="#34f5a8" fontSize="8" textAnchor="start" fontFamily="monospace">
                    -{(idx + 1) * 5}
                  </text>
                </g>
              ))}
            </g>

            {/* Fixed Flight Path Marker / Boresight */}
            <g transform="translate(200 120)" stroke="#34f5a8" strokeWidth="1.5" fill="none" opacity="0.95">
              <circle cx="0" cy="0" r="6" />
              <line x1="-18" y1="0" x2="-6" y2="0" />
              <line x1="6" y1="0" x2="18" y2="0" />
              <line x1="0" y1="-11" x2="0" y2="-6" />
            </g>
          </svg>
        </div>
      </div>
    </>
  );
}

function HeloCockpitHud({ telemetryRef }: { telemetryRef: MutableRefObject<FleetTelemetry> }) {
  const radAltRef = useRef<HTMLSpanElement | null>(null);
  const trqRef = useRef<HTMLSpanElement | null>(null);
  const spdRef = useRef<HTMLSpanElement | null>(null);
  const hdgRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const h = telemetryRef.current.hud;
      if (radAltRef.current) radAltRef.current.textContent = String(Math.round(h.radarAltFt));
      if (trqRef.current) trqRef.current.textContent = String(Math.round(h.torquePct));
      if (spdRef.current) spdRef.current.textContent = String(Math.round(h.airspeedKts));
      if (hdgRef.current) hdgRef.current.textContent = String(Math.round(h.headingDeg) % 360).padStart(3, '0');
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [telemetryRef]);

  return (
    <>
      {/* Subtle overhead main rotor-blur sweep */}
      <div className="absolute top-0 inset-x-0 h-14 overflow-hidden opacity-45" aria-hidden="true">
        <div
          className="helo-rotor-bar w-[220%] h-full"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(15,23,42,0.42) 38%, rgba(15,23,42,0.12) 45%, transparent 55%, rgba(15,23,42,0.36) 86%, transparent 100%)',
          }}
        />
      </div>

      {/* Minimal cockpit nose bubble struts on outer corners */}
      <svg
        viewBox="0 0 1000 560"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full opacity-75"
        aria-hidden="true"
      >
        <path d="M 0,0 L 82,0 L 22,560 L 0,560 Z" fill="rgba(10,18,28,0.42)" />
        <path d="M 1000,0 L 918,0 L 978,560 L 1000,560 Z" fill="rgba(10,18,28,0.42)" />
        <path d="M 0,560 L 0,524 Q 500,492 1000,524 L 1000,560 Z" fill="rgba(8,14,22,0.52)" />
      </svg>

      {/* Rotorcraft FLIR Reticle & Compact Avionics Strip */}
      <div className="absolute inset-0 flex items-center justify-center">
        <svg viewBox="0 0 220 140" className="w-[180px] md:w-[220px] h-auto opacity-85" aria-hidden="true">
          <g stroke="#5eead4" strokeWidth="1.2" fill="none">
            {/* Corner FLIR framing brackets */}
            <path d="M 46,24 L 30,24 L 30,40" />
            <path d="M 174,24 L 190,24 L 190,40" />
            <path d="M 30,100 L 30,116 L 46,116" />
            <path d="M 190,100 L 190,116 L 174,116" />
            {/* Center reticle crosshair */}
            <line x1="94" y1="70" x2="104" y2="70" />
            <line x1="116" y1="70" x2="126" y2="70" />
            <line x1="110" y1="54" x2="110" y2="64" />
            <line x1="110" y1="76" x2="110" y2="86" />
            <circle cx="110" cy="70" r="2.2" fill="#5eead4" />
          </g>
        </svg>
      </div>

      {/* Unobtrusive rotorcraft telemetry chips (clear of mobile header & bottom dock) */}
      <div className="absolute bottom-[82px] lg:bottom-[76px] left-1/2 -translate-x-1/2 flex items-center gap-2 font-mono text-[10px] md:text-[11px] text-teal-200">
        <div className="px-2.5 py-1 rounded-lg bg-slate-950/68 border border-teal-300/30 tabular-nums">
          RADALT <strong ref={radAltRef} className="text-white">230</strong> FT
        </div>
        <div className="px-2.5 py-1 rounded-lg bg-slate-950/68 border border-teal-300/30 tabular-nums">
          TRQ <strong ref={trqRef} className="text-white">74</strong>%
        </div>
        <div className="hidden sm:block px-2.5 py-1 rounded-lg bg-slate-950/68 border border-teal-300/30 tabular-nums">
          SPD <strong ref={spdRef} className="text-white">92</strong> KTS
        </div>
        <div className="px-2.5 py-1 rounded-lg bg-slate-950/68 border border-teal-300/30 tabular-nums">
          HDG <strong ref={hdgRef} className="text-white">000</strong>°
        </div>
      </div>
    </>
  );
}

function BridgeWingHud({ telemetryRef }: { telemetryRef: MutableRefObject<FleetTelemetry> }) {
  const spdRef = useRef<HTMLSpanElement | null>(null);
  const crsRef = useRef<HTMLSpanElement | null>(null);
  const wodRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const h = telemetryRef.current.hud;
      if (spdRef.current) spdRef.current.textContent = h.fleetSpeedKts.toFixed(1);
      if (crsRef.current) crsRef.current.textContent = String(Math.round(h.fleetCourseDeg) % 360).padStart(3, '0');
      if (wodRef.current) wodRef.current.textContent = h.windOverDeckKts.toFixed(1);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [telemetryRef]);

  return (
    <>
      {/* Thin dark architectural Pri-Fly / Bridge window frame strictly around screen edges */}
      <div className="absolute inset-0 border-x-[10px] md:border-x-[18px] border-t-[10px] border-b-[14px] border-slate-950/75" aria-hidden="true" />
      <div className="hidden sm:block absolute top-0 bottom-0 left-[22%] w-[5px] bg-slate-950/55" aria-hidden="true" />
      <div className="hidden sm:block absolute top-0 bottom-0 right-[22%] w-[5px] bg-slate-950/55" aria-hidden="true" />

      {/* Subtle Bridge Status Strip (clear of bottom dock) */}
      <div className="absolute bottom-[82px] lg:bottom-[76px] left-1/2 -translate-x-1/2 flex items-center gap-2 font-mono text-[10px] md:text-[11px] text-sky-100 whitespace-nowrap">
        <div className="px-2.5 py-1 rounded-lg bg-slate-950/74 border border-sky-300/30 tabular-nums">
          FLEET SPD <strong ref={spdRef} className="text-white">22.4</strong> KTS
        </div>
        <div className="px-2.5 py-1 rounded-lg bg-slate-950/74 border border-sky-300/30 tabular-nums">
          COURSE <strong ref={crsRef} className="text-white">000</strong>°
        </div>
        <div className="hidden sm:block px-2.5 py-1 rounded-lg bg-slate-950/74 border border-sky-300/30 tabular-nums">
          WOD <strong ref={wodRef} className="text-white">28.5</strong> KTS
        </div>
      </div>
    </>
  );
}
