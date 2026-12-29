import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { Radar, X } from 'lucide-react';
import type {
  CameraPresetId,
  FleetTabId,
  FleetTelemetry,
  RadarContactSnapshot,
  TimeOfDay,
} from '../data/fleetData';

interface RadarMinimapProps {
  telemetryRef: MutableRefObject<FleetTelemetry>;
  activePreset: CameraPresetId;
  activeTabId: FleetTabId | null;
  timeOfDay: TimeOfDay;
  airShowActive?: boolean;
  onSelectVessel: (preset: CameraPresetId, tabId?: FleetTabId) => void;
}

const WORLD_RANGE_RADIUS = 92; // covers FFG-1 (-66, 28), FFG-2 (58, -34), CAP jets (~88)

function worldToRadar(
  x: number,
  z: number,
  carrierHeading: number,
  cx: number,
  cy: number,
  maxR: number,
): { px: number; py: number } {
  // Rotate world contact coords into carrier heading-up frame (Three.js +yaw turns bow toward -X)
  const cosH = Math.cos(carrierHeading);
  const sinH = Math.sin(carrierHeading);
  const rx = x * cosH - z * sinH;
  const rz = x * sinH + z * cosH;
  const scale = maxR / WORLD_RANGE_RADIUS;
  let px = rx * scale;
  let py = rz * scale;
  const dist = Math.hypot(px, py);
  const clampR = maxR - 5;
  if (dist > clampR) {
    const k = clampR / dist;
    px *= k;
    py *= k;
  }
  return { px: cx + px, py: cy + py };
}

export function RadarMinimap({
  telemetryRef,
  activePreset,
  activeTabId,
  timeOfDay,
  airShowActive = false,
  onSelectVessel,
}: RadarMinimapProps) {
  const [desktopExpanded, setDesktopExpanded] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  const desktopCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activePresetRef = useRef(activePreset);
  const activeTabRef = useRef(activeTabId);
  const timeOfDayRef = useRef(timeOfDay);
  const sweepAngleRef = useRef(0);
  const lastPlottedRef = useRef<{ contact: RadarContactSnapshot; px: number; py: number }[]>([]);

  activePresetRef.current = activePreset;
  activeTabRef.current = activeTabId;
  timeOfDayRef.current = timeOfDay;

  // Auto-minimize mobile radar overlay whenever a section bottom sheet opens
  useEffect(() => {
    if (activeTabId !== null) {
      setMobileOpen(false);
    }
  }, [activeTabId]);

  // Single lightweight 2D Canvas rAF loop — pauses automatically when neither scope is visible
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const drawScope = (canvas: HTMLCanvasElement, sizeCss: number, dt: number, advanceSweep: boolean) => {
      const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2);
      const targetPx = Math.round(sizeCss * dpr);
      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (advanceSweep) {
        const TWO_PI = Math.PI * 2;
        sweepAngleRef.current = (((sweepAngleRef.current + dt * 1.45) % TWO_PI) + TWO_PI) % TWO_PI;
      }
      const sweep = sweepAngleRef.current;
      const cx = targetPx / 2;
      const cy = targetPx / 2;
      const outerR = Math.max(1, targetPx * 0.45);
      const isNight = timeOfDayRef.current === 'night';
      const isDusk = timeOfDayRef.current === 'dusk';

      // Clear
      ctx.clearRect(0, 0, targetPx, targetPx);

      // Subtle translucent CRT phosphor radial background
      const bg = ctx.createRadialGradient(cx, cy, outerR * 0.08, cx, cy, outerR * 1.08);
      if (isNight) {
        bg.addColorStop(0, 'rgba(5, 28, 34, 0.90)');
        bg.addColorStop(1, 'rgba(2, 12, 20, 0.92)');
      } else if (isDusk) {
        bg.addColorStop(0, 'rgba(7, 30, 40, 0.86)');
        bg.addColorStop(1, 'rgba(4, 15, 26, 0.90)');
      } else {
        bg.addColorStop(0, 'rgba(6, 36, 48, 0.82)');
        bg.addColorStop(1, 'rgba(4, 20, 32, 0.86)');
      }
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR * 1.06, 0, Math.PI * 2);
      ctx.fill();

      // Outer bezel ring
      ctx.strokeStyle = 'rgba(52, 245, 168, 0.34)';
      ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.stroke();

      // Concentric range rings (25%, 50%, 75%)
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.lineWidth = 0.85 * dpr;
      for (const frac of [0.25, 0.5, 0.75]) {
        ctx.beginPath();
        if (frac === 0.5) ctx.setLineDash([2.5 * dpr, 2.5 * dpr]);
        else ctx.setLineDash([]);
        ctx.arc(cx, cy, outerR * frac, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Subtle crosshairs
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 0.8 * dpr;
      ctx.beginPath();
      ctx.moveTo(cx - outerR, cy);
      ctx.lineTo(cx + outerR, cy);
      ctx.moveTo(cx, cy - outerR);
      ctx.lineTo(cx, cy + outerR);
      ctx.stroke();

      // Degree tick marks around outer bezel
      const heading = telemetryRef.current.carrierHeadingRad;
      ctx.strokeStyle = 'rgba(52, 245, 168, 0.28)';
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + heading;
        const inner = i % 6 === 0 ? outerR * 0.88 : i % 3 === 0 ? outerR * 0.92 : outerR * 0.95;
        ctx.lineWidth = (i % 6 === 0 ? 1.2 : 0.75) * dpr;
        ctx.beginPath();
        ctx.moveTo(cx + Math.sin(ang) * inner, cy - Math.cos(ang) * inner);
        ctx.lineTo(cx + Math.sin(ang) * outerR, cy - Math.cos(ang) * outerR);
        ctx.stroke();
      }

      // Rotating compass labels (N / E / S / W) relative to carrier heading
      const cardinals: [string, number][] = [
        ['N', 0],
        ['E', Math.PI / 2],
        ['S', Math.PI],
        ['W', (Math.PI * 3) / 2],
      ];
      ctx.font = `700 ${Math.round(7.5 * dpr)}px ui-monospace, SFMono-Regular, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const [label, baseAng] of cardinals) {
        const ang = baseAng + heading;
        const lr = outerR * 0.79;
        ctx.fillStyle = label === 'N' ? 'rgba(110, 231, 183, 0.95)' : 'rgba(125, 211, 252, 0.65)';
        ctx.fillText(label, cx + Math.sin(ang) * lr, cy - Math.cos(ang) * lr);
      }

      // Phosphor sweep wedge (layered thin trailing arcs — ultra-cheap, zero blur filter)
      const wedgeSteps = 10;
      const wedgeSpan = 0.72;
      for (let i = 0; i < wedgeSteps; i++) {
        const a0 = sweep - ((i + 1) / wedgeSteps) * wedgeSpan;
        const a1 = sweep - (i / wedgeSteps) * wedgeSpan;
        const alpha = (1 - i / wedgeSteps) * 0.20;
        ctx.fillStyle = `rgba(34, 211, 165, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, outerR, a0 - Math.PI / 2, a1 - Math.PI / 2);
        ctx.closePath();
        ctx.fill();
      }

      // Crisp leading phosphor sweep arm
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.85)';
      ctx.lineWidth = 1.4 * dpr;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.sin(sweep) * outerR, cy - Math.cos(sweep) * outerR);
      ctx.stroke();

      // Plot live contacts from telemetryRef (zero allocations inside draw loop)
      const contacts = telemetryRef.current.contacts;
      const plotted = lastPlottedRef.current;
      plotted.length = 0;

      const curPreset = activePresetRef.current;
      const curTab = activeTabRef.current;

      for (let i = 0; i < contacts.length; i++) {
        const c = contacts[i];
        const { px, py } = worldToRadar(c.x, c.z, heading, cx, cy, outerR);
        plotted.push({ contact: c, px: px / dpr, py: py / dpr });

        // Compute phosphor ping boost based on angular distance behind sweep arm (strict positive modulo)
        const TWO_PI = Math.PI * 2;
        const contactAng = ((Math.atan2(px - cx, -(py - cy)) % TWO_PI) + TWO_PI) % TWO_PI;
        const behind = (((sweep - contactAng) % TWO_PI) + TWO_PI) % TWO_PI;
        const pingBoost = behind < 0.9 ? Math.max(0, Math.min(1, 1 - behind / 0.9)) : 0;

        const isSelected =
          (c.tabId !== undefined && curTab === c.tabId) ||
          (c.kind !== 'jet' && c.kind !== 'helo' && curPreset === c.preset) ||
          (c.id === 'cap1' && curPreset === 'jetPilot') ||
          (c.id === 'helo1' && curPreset === 'heloPilot');

        if (isSelected) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.25 * dpr;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(0.5, (c.kind === 'carrier' ? 7.5 : 6.2) * dpr), 0, TWO_PI);
          ctx.stroke();
        } else if (pingBoost > 0.15) {
          ctx.strokeStyle = `rgba(110, 231, 183, ${(pingBoost * 0.55).toFixed(2)})`;
          ctx.lineWidth = 0.9 * dpr;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(0.5, (4.2 + (1 - pingBoost) * 3.5) * dpr), 0, TWO_PI);
          ctx.stroke();
        }

        ctx.save();
        ctx.translate(px, py);

        if (c.kind === 'carrier') {
          ctx.rotate(c.heading - heading);
          ctx.fillStyle = '#38bdf8';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 0.9 * dpr;
          ctx.beginPath();
          ctx.rect(-3 * dpr, -5.2 * dpr, 6 * dpr, 10.4 * dpr);
          ctx.fill();
          ctx.stroke();
        } else if (c.kind === 'sub') {
          ctx.fillStyle = c.color;
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 0.8 * dpr;
          ctx.beginPath();
          ctx.arc(0, 0, 3.1 * dpr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (c.kind === 'jet') {
          // Tiny directional fighter chevron
          ctx.rotate(c.heading + heading);
          ctx.fillStyle = pingBoost > 0.2 ? '#86efac' : c.color;
          ctx.beginPath();
          ctx.moveTo(0, -4.0 * dpr);
          ctx.lineTo(3.0 * dpr, 3.0 * dpr);
          ctx.lineTo(0, 1.3 * dpr);
          ctx.lineTo(-3.0 * dpr, 3.0 * dpr);
          ctx.closePath();
          ctx.fill();
        } else if (c.kind === 'helo') {
          // Small diamond rotorcraft blip
          ctx.fillStyle = pingBoost > 0.2 ? '#fef08a' : c.color;
          ctx.beginPath();
          ctx.moveTo(0, -3.2 * dpr);
          ctx.lineTo(2.8 * dpr, 0);
          ctx.lineTo(0, 3.2 * dpr);
          ctx.lineTo(-2.8 * dpr, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          // Escort surface vessel diamond + subtle center pip
          ctx.fillStyle = c.color;
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineWidth = 0.8 * dpr;
          ctx.beginPath();
          ctx.moveTo(0, -3.6 * dpr);
          ctx.lineTo(3.4 * dpr, 0);
          ctx.lineTo(0, 3.6 * dpr);
          ctx.lineTo(-3.4 * dpr, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();
      }
    };

    let drawAccum = 0.075; // draw immediately on frame 1
    let stepAccum = 0;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min((now - lastTs) / 1000, 0.033));
      lastTs = now;
      drawAccum += dt;
      stepAccum += dt;
      if (drawAccum >= 0.075) {
        const dCanvas = desktopCanvasRef.current;
        const mCanvas = mobileCanvasRef.current;
        const hasDesktop = dCanvas && dCanvas.offsetParent !== null;
        const hasMobile = mCanvas && mCanvas.offsetParent !== null;

        if (hasDesktop) {
          drawScope(dCanvas, 162, stepAccum, true);
        }
        if (hasMobile) {
          drawScope(mCanvas, 148, stepAccum, !hasDesktop);
        }
        drawAccum = 0;
        stepAccum = 0;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [telemetryRef, desktopExpanded, mobileOpen]);

  const findNearestContact = (e: React.MouseEvent<HTMLCanvasElement>): RadarContactSnapshot | null => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let best: RadarContactSnapshot | null = null;
    let bestDist = 18;
    for (const item of lastPlottedRef.current) {
      const d = Math.hypot(item.px - x, item.py - y);
      if (d < bestDist) {
        bestDist = d;
        best = item.contact;
      }
    }
    return best;
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findNearestContact(e);
    if (!hit) return;
    onSelectVessel(hit.preset, hit.tabId);
    if (window.innerWidth < 768) {
      setMobileOpen(false);
    }
  };

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findNearestContact(e);
    const nextLabel = hit ? `${hit.label}${hit.tabId ? '' : ' · FPV'}` : null;
    setHoveredLabel((prev) => (prev === nextLabel ? prev : nextLabel));
    e.currentTarget.style.cursor = hit ? 'pointer' : 'crosshair';
  };

  const isDark = timeOfDay !== 'day';

  return (
    <>
      {/* Desktop / Tablet Left-Side Tactical PPI Radar Scope */}
      <div className="no-print hidden md:flex flex-col items-start gap-1.5 fixed left-4 top-1/2 -translate-y-1/2 z-20 pointer-events-auto">
        {desktopExpanded ? (
          <div
            className={`rounded-2xl border p-2 shadow-[0_12px_32px_rgba(2,12,24,0.34)] transition-colors ${
              isDark
                ? 'bg-slate-950/88 border-emerald-400/28 text-slate-100'
                : 'bg-slate-950/80 border-white/35 text-slate-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2 px-1 pb-1.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-bold tracking-widest uppercase text-emerald-300">
                <span className="relative inline-flex items-center justify-center">
                  <Radar className="w-3 h-3 text-emerald-400" />
                  {airShowActive && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)] animate-pulse"
                    />
                  )}
                </span>
                PPI Radar
              </span>
              <button
                type="button"
                onClick={() => setDesktopExpanded(false)}
                aria-label="Collapse radar scope"
                title="Collapse radar"
                className="w-5 h-5 rounded-md flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <div className="relative flex items-center justify-center">
              <canvas
                ref={desktopCanvasRef}
                width={162}
                height={162}
                onClick={handleCanvasClick}
                onMouseMove={handleCanvasMove}
                onMouseLeave={() => setHoveredLabel(null)}
                className="w-[162px] h-[162px] rounded-full block"
                role="img"
                aria-label="Interactive naval PPI radar scope showing ships and airborne craft"
              />
            </div>

            <div className="mt-1.5 px-1 flex items-center justify-between gap-2 font-mono text-[9px] text-emerald-200/80">
              <span className="truncate">{hoveredLabel ?? 'Tap blip to track'}</span>
              <span className="shrink-0 text-sky-300/75">92u</span>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setDesktopExpanded(true)}
            aria-label={airShowActive ? 'Expand tactical radar (Air Show active)' : 'Expand tactical radar'}
            title={airShowActive ? 'Show PPI Radar — Air Show active' : 'Show PPI Radar'}
            className={`relative w-11 h-11 rounded-full border shadow-lg flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
              airShowActive
                ? 'bg-slate-950/90 border-amber-400/60 text-amber-300 hover:bg-slate-900'
                : isDark
                  ? 'bg-slate-950/88 border-emerald-400/35 text-emerald-300 hover:bg-slate-900'
                  : 'bg-slate-950/82 border-white/40 text-emerald-300 hover:bg-slate-900'
            }`}
          >
            {airShowActive && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-1 rounded-full border border-amber-400/70 animate-ping"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.95)]"
                />
              </>
            )}
            <Radar className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Mobile (<768px) Compact Radar Toggle & Expandable 160px Translucent Scope */}
      <div className="no-print md:hidden fixed left-[max(0.625rem,env(safe-area-inset-left))] top-[max(54px,calc(env(safe-area-inset-top)+46px))] z-20 pointer-events-auto">
        {!mobileOpen ? (
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label={airShowActive ? 'Open tactical radar (Air Show active)' : 'Open tactical radar'}
            title={airShowActive ? 'Fleet Radar — Air Show active' : 'Fleet Radar'}
            className={`relative w-9 h-9 rounded-full border shadow-lg flex items-center justify-center active:scale-95 transition-transform cursor-pointer ${
              airShowActive
                ? 'border-amber-400/65 bg-slate-950/90 text-amber-300'
                : 'border-emerald-400/35 bg-slate-950/88 text-emerald-300'
            }`}
          >
            {airShowActive && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-1 rounded-full border border-amber-400/75 animate-ping"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.95)]"
                />
              </>
            )}
            <Radar className="w-4 h-4" />
          </button>
        ) : (
          <div className="w-[160px] rounded-2xl border border-emerald-400/30 bg-slate-950/88 p-1.5 shadow-2xl text-slate-100">
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold tracking-wider uppercase text-emerald-300">
                <span className="relative inline-flex items-center justify-center">
                  <Radar className="w-3 h-3" />
                  {airShowActive && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)] animate-pulse"
                    />
                  )}
                </span>
                Radar
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Minimize radar"
                className="w-6 h-6 rounded-full flex items-center justify-center text-slate-300 hover:text-white active:bg-white/10"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <canvas
              ref={mobileCanvasRef}
              width={148}
              height={148}
              onClick={handleCanvasClick}
              className="w-[148px] h-[148px] rounded-full block mx-auto"
              role="img"
              aria-label="Compact mobile tactical radar"
            />
          </div>
        )}
      </div>
    </>
  );
}
