import { useEffect, useRef, useState } from 'react';
import { SKYSCRAPER_FLOORS } from '../data/towerData';

interface SkyscraperClimberProps {
  activeFloorId: string;
  onSelectFloor: (floorId: string) => void;
}

export function SkyscraperClimber({
  activeFloorId,
  onSelectFloor,
}: SkyscraperClimberProps) {
  const activeIndex = Math.max(
    0,
    SKYSCRAPER_FLOORS.findIndex((f) => f.id === activeFloorId)
  );
  const activeFloor = SKYSCRAPER_FLOORS[activeIndex] ?? SKYSCRAPER_FLOORS[0];

  const prevIndexRef = useRef(activeIndex);
  const [travelDuration, setTravelDuration] = useState(0.55);

  useEffect(() => {
    if (prevIndexRef.current !== activeIndex) {
      const delta = Math.abs(activeIndex - prevIndexRef.current);
      const durationSec = Math.min(0.95, Math.max(0.48, delta * 0.14));
      setTravelDuration(durationSec);
      prevIndexRef.current = activeIndex;
    }
  }, [activeIndex]);

  // 10-second Starship Belly-Flop Descent Timeline (F08 .. F01)
  const isFlip = activeFloor.id === 'floor-03';
  const isBurn = activeFloor.id === 'floor-02';
  const isSplash = activeFloor.id === 'floor-01';
  const isBellyFlop = !isFlip && !isBurn && !isSplash;
  const showRcsPuffs =
    activeFloor.id === 'floor-06' ||
    activeFloor.id === 'floor-05' ||
    activeFloor.id === 'floor-04' ||
    isFlip;

  // Dynamic 3D pitch & roll across the 8 timeline stages
  const vehiclePoseTransform = (() => {
    switch (activeFloor.id) {
      case 'floor-08':
        return 'perspective(420px) rotateX(14deg) rotateY(-12deg) rotate(-34deg)';
      case 'floor-07':
        return 'perspective(420px) rotateX(12deg) rotateY(-10deg) rotate(-31deg)';
      case 'floor-06':
        return 'perspective(420px) rotateX(10deg) rotateY(-8deg) rotate(-29deg)';
      case 'floor-05':
        return 'perspective(420px) rotateX(8deg) rotateY(-6deg) rotate(-26deg)';
      case 'floor-04':
        return 'perspective(420px) rotateX(6deg) rotateY(-4deg) rotate(-22deg)';
      case 'floor-03':
        return 'perspective(420px) rotateX(4deg) rotateY(-6deg) rotate(-64deg)';
      case 'floor-02':
      case 'floor-01':
      default:
        return 'perspective(420px) rotateX(0deg) rotateY(-6deg) rotate(-90deg)';
    }
  })();

  const phaseLabel = isSplash
    ? 'TOUCHDOWN · LANDING PAD'
    : isBurn
      ? 'RAPTOR BURN · PAD APPROACH'
      : isFlip
        ? 'FLIP MANEUVER · ATTITUDE'
        : showRcsPuffs
          ? 'BELLY-FLOP · RCS ACTIVE'
          : 'BELLY-FLOP · ENTRY GLIDE';

  return (
    <div className="relative w-full flex flex-col items-center justify-center select-none">
      {/* Pure-Code 3D 9:16 SpaceX Starship Belly-Flop & Landing Pad Stage (Zero External Assets) */}
      <div className="relative h-[370px] sm:h-[420px] md:h-[460px] lg:h-[min(70vh,550px)] aspect-[9/16] rounded-2xl overflow-hidden border border-[#CBD5E1] shadow-md lg:shadow-xl bg-[#1A4D78]">
        {/* Atmospheric Sky -> Cloud Deck -> SpaceX Concrete Landing Pad Backdrop */}
        <svg
          viewBox="0 0 360 640"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none block"
          role="img"
          aria-label="3D SpaceX Starship belly-flop descent through clouds onto a concrete landing pad"
        >
          <defs>
            {/* High-Altitude Stratosphere to Coastal Sky */}
            <linearGradient id="flightSky" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#1D4E7A" />
              <stop offset="24%" stopColor="#3D78A6" />
              <stop offset="54%" stopColor="#69A5CC" />
              <stop offset="76%" stopColor="#A6D2EB" />
              <stop offset="86%" stopColor="#D7ECF8" />
            </linearGradient>

            {/* Distant Coastal Scrub & Concrete Pad Apron */}
            <linearGradient id="padApron" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="30%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>

            {/* Concrete Landing Zone Disc */}
            <linearGradient id="padCircle" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#64748B" />
              <stop offset="60%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>

            {/* Raptor Burn Pad Reflection Glow */}
            <radialGradient id="padBurnGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FDE047" stopOpacity="0.65" />
              <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>

            {/* Soft Atmospheric Sun Glow */}
            <radialGradient id="sunGlare" cx="78%" cy="14%" r="48%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
              <stop offset="55%" stopColor="#BAE6FD" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </radialGradient>

            {/* Cloud Layer Soft Shading */}
            <linearGradient id="cloudGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#B8D8EC" stopOpacity="0.35" />
            </linearGradient>
          </defs>

          {/* Sky Canvas */}
          <rect x="0" y="0" width="360" height="538" fill="url(#flightSky)" />
          <rect x="0" y="0" width="360" height="538" fill="url(#sunGlare)" />

          {/* Faint High-Altitude Cirrus Wisps */}
          <ellipse cx="235" cy="175" rx="115" ry="12" fill="#FFFFFF" opacity="0.12" />
          <ellipse cx="145" cy="285" rx="130" ry="14" fill="#FFFFFF" opacity="0.14" />

          {/* Lower Atmosphere Cloud Deck (around F04: 4.0km Deck) */}
          <g className="cloud-drift">
            <ellipse cx="120" cy="382" rx="110" ry="20" fill="url(#cloudGrad)" opacity="0.55" />
            <ellipse cx="255" cy="390" rx="125" ry="24" fill="url(#cloudGrad)" opacity="0.62" />
            <ellipse cx="195" cy="376" rx="95" ry="16" fill="#FFFFFF" opacity="0.45" />
            <ellipse cx="70" cy="435" rx="95" ry="16" fill="url(#cloudGrad)" opacity="0.35" />
            <ellipse cx="290" cy="442" rx="105" ry="18" fill="url(#cloudGrad)" opacity="0.4" />
          </g>

          {/* Distant Coastal Terrain Strip */}
          <path
            d="M0 538 L0 524 Q90 518 180 524 T360 522 L360 538 Z"
            fill="#1E3A4C"
            opacity="0.72"
          />

          {/* SpaceX Concrete Landing Complex Apron (y = 538..640) */}
          <rect x="0" y="538" width="360" height="102" fill="url(#padApron)" />
          {/* Concrete Perimeter Blast Curb */}
          <line x1="0" y1="538" x2="360" y2="538" stroke="#94A3B8" strokeWidth="1.5" opacity="0.7" />
          <line x1="0" y1="543" x2="360" y2="543" stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="8 6" opacity="0.65" />

          {/* Flanking Pad Floodlight Towers / Water Deluge Masts */}
          <g opacity="0.85">
            <line x1="88" y1="544" x2="88" y2="496" stroke="#334155" strokeWidth="2.4" />
            <rect x="82" y="492" width="12" height="5" rx="1" fill="#1E293B" />
            <circle cx="85" cy="494.5" r="1.3" fill="#FEF08A" />
            <circle cx="91" cy="494.5" r="1.3" fill="#FEF08A" />

            <line x1="308" y1="544" x2="308" y2="496" stroke="#334155" strokeWidth="2.4" />
            <rect x="302" y="492" width="12" height="5" rx="1" fill="#1E293B" />
            <circle cx="305" cy="494.5" r="1.3" fill="#FEF08A" />
            <circle cx="311" cy="494.5" r="1.3" fill="#FEF08A" />
          </g>

          {/* Raised Perspective Landing Pad Deck Centered Under Starship (cx=198, cy=596) */}
          <ellipse cx="198" cy="599" rx="96" ry="26" fill="#0F172A" opacity="0.75" />
          <ellipse
            cx="198"
            cy="595"
            rx="92"
            ry="23"
            fill="url(#padCircle)"
            stroke="#94A3B8"
            strokeWidth="1.4"
          />
          {/* Target Outer Ring */}
          <ellipse
            cx="198"
            cy="595"
            rx="72"
            ry="17"
            fill="none"
            stroke="rgba(255,255,255,0.72)"
            strokeWidth="2"
          />
          {/* Target Inner Circle */}
          <ellipse
            cx="198"
            cy="595"
            rx="34"
            ry="8"
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1.2"
          />
          {/* Iconic SpaceX Pad "X" Marking in Perspective */}
          <path
            d="M168 587 L228 603 M228 587 L168 603"
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Raptor Plume Illumination on Concrete Pad During Burn & Touchdown */}
          {(isBurn || isSplash) && (
            <ellipse
              cx="198"
              cy="595"
              rx={isBurn ? 76 : 52}
              ry={isBurn ? 20 : 14}
              fill="url(#padBurnGlow)"
            />
          )}
        </svg>

        {/* Subtle Left Edge Contrast Band */}
        <div
          className="absolute inset-y-0 left-0 w-[28%] bg-gradient-to-r from-[#041526]/45 to-transparent pointer-events-none"
          aria-hidden="true"
        />

        {/* Vertical Trajectory Line */}
        <div
          className="absolute left-[14%] lg:left-[14.5%] top-[10%] bottom-[8%] w-px bg-white/30 pointer-events-none"
          aria-hidden="true"
        />

        {/* Clickable Flight Descent Stages (F08 .. F01) */}
        {SKYSCRAPER_FLOORS.map((floor) => {
          const isActive = floor.id === activeFloorId;
          return (
            <button
              key={floor.id}
              type="button"
              onClick={() => onSelectFloor(floor.id)}
              aria-current={isActive ? 'step' : undefined}
              aria-label={`Stage ${floor.number}: ${floor.title}`}
              style={{ top: `${floor.topPercent}%` }}
              className="group absolute left-2 right-2.5 sm:left-2.5 sm:right-3 -translate-y-1/2 h-[9%] sm:h-[8.5%] flex items-center justify-between focus-visible:outline-2 focus-visible:outline-[#38BDF8] rounded-sm cursor-pointer z-10"
            >
              <span
                className={`px-1.5 sm:px-2 py-0.5 rounded-xs font-mono text-[10px] sm:text-[11px] font-semibold tabular-nums transition-all duration-200 ${
                  isActive
                    ? 'bg-[#0284C7] text-white shadow-md ring-1 ring-white/85 scale-105'
                    : 'bg-[#062038]/75 text-white/90 border border-white/25 group-hover:bg-[#0284C7] group-hover:border-white/75'
                }`}
              >
                F{floor.number}
              </span>

              <span
                className={`w-2.5 h-2.5 rounded-full border transition-transform duration-200 ${
                  isActive
                    ? 'bg-[#38BDF8] border-white scale-125 shadow-[0_0_8px_rgba(56,189,248,0.9)]'
                    : 'bg-white/30 border-white/65 group-hover:scale-110'
                }`}
                aria-hidden="true"
              />
            </button>
          );
        })}

        {/* Hero 3D SpaceX Starship Following the 10-Second Belly-Flop to Landing Pad Timeline */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none z-20 transition-transform ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transform: `translateY(${isSplash ? activeFloor.topPercent - 4.5 : activeFloor.topPercent}%)`,
            transitionDuration: `${travelDuration}s`,
          }}
        >
          <div className="absolute top-0 left-[55%] -translate-x-1/2 -translate-y-1/2 w-28 h-28 sm:w-32 sm:h-32 lg:w-[138px] lg:h-[138px]">
            {/* Continuous Belly-Flop Oscillation (disabled once upright in F03-F01) */}
            <div className={`w-full h-full ${isBellyFlop ? 'starship-bellyflop' : ''}`}>
              {/* Smooth 3D Pitch / Flip Transition Wrapper */}
              <div
                className="w-full h-full transition-transform ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                  transform: vehiclePoseTransform,
                  transitionDuration: '0.68s',
                }}
              >
                <svg
                  viewBox="0 0 120 120"
                  className="w-full h-full drop-shadow-[0_12px_18px_rgba(3,18,36,0.48)]"
                  fill="none"
                >
                  <defs>
                    {/* 3D Cylindrical Stainless-Steel Dorsal Hull */}
                    <linearGradient id="hull3D" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#94A3B8" />
                      <stop offset="22%" stopColor="#FFFFFF" />
                      <stop offset="48%" stopColor="#CBD5E1" />
                      <stop offset="62%" stopColor="#475569" />
                      <stop offset="100%" stopColor="#0F172A" />
                    </linearGradient>

                    {/* 3D Black Carbon TPS Heat-Shield Belly */}
                    <linearGradient id="tiles3D" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#334155" />
                      <stop offset="45%" stopColor="#111827" />
                      <stop offset="100%" stopColor="#020617" />
                    </linearGradient>

                    {/* 3D Nosecone Specular Shading */}
                    <linearGradient id="nose3D" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#F8FAFC" />
                      <stop offset="50%" stopColor="#94A3B8" />
                      <stop offset="100%" stopColor="#0F172A" />
                    </linearGradient>

                    {/* 3D Illuminated Flap Bevel */}
                    <linearGradient id="flap3D" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#475569" />
                      <stop offset="55%" stopColor="#1E293B" />
                      <stop offset="100%" stopColor="#020617" />
                    </linearGradient>

                    {/* Raptor Engine Mach-Diamond Exhaust Plume */}
                    <linearGradient id="raptorPlume3D" x1="100%" y1="50%" x2="0%" y2="50%">
                      <stop offset="0%" stopColor="#FFFFFF" />
                      <stop offset="28%" stopColor="#7DD3FC" />
                      <stop offset="65%" stopColor="#F59E0B" />
                      <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  {/* Upward Aerodynamic Airflow Streaks (during belly-flop stages F08..F04) */}
                  {isBellyFlop && (
                    <g transform="rotate(30 60 60)">
                      <line
                        x1="28"
                        y1="82"
                        x2="28"
                        y2="52"
                        stroke="rgba(255,255,255,0.42)"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        className="airflow-1"
                      />
                      <line
                        x1="92"
                        y1="78"
                        x2="92"
                        y2="46"
                        stroke="rgba(255,255,255,0.38)"
                        strokeWidth="1.1"
                        strokeLinecap="round"
                        className="airflow-2"
                      />
                    </g>
                  )}

                  {/* Cold-Gas RCS Thruster Plumes (F06..F03, matching Flight 11 video) */}
                  {showRcsPuffs && (
                    <>
                      <path
                        d="M21 50 L10 38 L18 42 Z"
                        fill="rgba(255,255,255,0.82)"
                        className="rcs-puff-aft"
                      />
                      <circle
                        cx="16"
                        cy="44"
                        r="3.2"
                        fill="rgba(255,255,255,0.7)"
                        className="rcs-puff-aft"
                      />
                      <circle
                        cx="88"
                        cy="48"
                        r="2.6"
                        fill="rgba(255,255,255,0.75)"
                        className="rcs-puff-nose"
                      />
                    </>
                  )}

                  {/* Raptor Landing Burn Plume (F02 & residual flare on F01) */}
                  {(isBurn || isSplash) && (
                    <g
                      style={{ transformOrigin: '20px 60px' }}
                      className="raptor-burn"
                    >
                      <path
                        d={
                          isBurn
                            ? 'M20 53 L-18 60 L20 67 Z'
                            : 'M20 54 L2 60 L20 66 Z'
                        }
                        fill="url(#raptorPlume3D)"
                      />
                      <ellipse
                        cx={isBurn ? 11 : 15}
                        cy="60"
                        rx={isBurn ? 6 : 3}
                        ry="2.6"
                        fill="rgba(255,255,255,0.9)"
                      />
                    </g>
                  )}

                  {/* Concrete Pad Exhaust Dust / Steam Billow (F01 Touchdown) */}
                  {isSplash && (
                    <g
                      style={{ transformOrigin: '14px 60px' }}
                      className="splash-steam"
                    >
                      <ellipse cx="14" cy="60" rx="9" ry="32" fill="rgba(241,245,249,0.78)" />
                      <ellipse cx="17" cy="36" rx="6" ry="15" fill="rgba(226,232,240,0.72)" />
                      <ellipse cx="17" cy="84" rx="6" ry="15" fill="rgba(226,232,240,0.72)" />
                    </g>
                  )}

                  {/* Deployed SpaceX Landing Legs on Pad Approach & Touchdown (F02 & F01) */}
                  {(isBurn || isSplash) && (
                    <g>
                      <path
                        d="M28 50 L14 42 L20 51 Z"
                        fill="#0F172A"
                        stroke="#94A3B8"
                        strokeWidth="0.7"
                      />
                      <path
                        d="M28 70 L14 78 L20 69 Z"
                        fill="#0F172A"
                        stroke="#94A3B8"
                        strokeWidth="0.7"
                      />
                      {/* Pad Contact Footpads */}
                      <circle cx="14" cy="42" r="1.6" fill="#CBD5E1" />
                      <circle cx="14" cy="78" r="1.6" fill="#CBD5E1" />
                    </g>
                  )}

                  {/* Far Dorsal Forward & Aft Flaps (3D depth layer behind fuselage) */}
                  <path
                    d="M74 51 L68 38 L83 45 Z"
                    fill="#334155"
                    stroke="#64748B"
                    strokeWidth="0.6"
                  />
                  <path
                    d="M25 51 L15 36 L38 48 Z"
                    fill="#334155"
                    stroke="#64748B"
                    strokeWidth="0.7"
                  />

                  {/* Main 3D Starship Cylinder + Ogive Nosecone */}
                  <path
                    d="M20 49 L76 49 C90 49, 101 54, 104 60 C101 66, 90 71, 76 71 L20 71 Z"
                    fill="url(#hull3D)"
                    stroke="#1E293B"
                    strokeWidth="0.8"
                  />

                  {/* Black Heat-Shield Tile Belly Band (curved 3D underside) */}
                  <path
                    d="M20 59.5 L103.8 59.5 C101 65.5, 90 71, 76 71 L20 71 Z"
                    fill="url(#tiles3D)"
                  />

                  {/* Nosecone 3D Rim & Specular Sheen */}
                  <path
                    d="M76 49 C90 49, 101 54, 104 60 C101 62.5, 90 61.5, 76 60 Z"
                    fill="url(#nose3D)"
                    opacity="0.55"
                  />
                  <path
                    d="M24 53.2 L86 53.6"
                    stroke="rgba(255,255,255,0.88)"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />

                  {/* Stainless Ring Weld Seams + Tile Scorch Speckles */}
                  <line x1="34" y1="49" x2="34" y2="71" stroke="rgba(15,23,42,0.32)" strokeWidth="0.7" />
                  <line x1="48" y1="49" x2="48" y2="71" stroke="rgba(15,23,42,0.32)" strokeWidth="0.7" />
                  <line x1="62" y1="49" x2="62" y2="71" stroke="rgba(15,23,42,0.32)" strokeWidth="0.7" />
                  <line x1="76" y1="49" x2="76" y2="71" stroke="rgba(15,23,42,0.35)" strokeWidth="0.8" />
                  {/* Realistic Flight 11 White Frost / Tile Patches */}
                  <circle cx="42" cy="63" r="0.9" fill="rgba(255,255,255,0.55)" />
                  <circle cx="55" cy="65" r="1.1" fill="rgba(255,255,255,0.45)" />
                  <circle cx="67" cy="62" r="0.8" fill="rgba(255,255,255,0.5)" />
                  <circle cx="83" cy="63" r="0.9" fill="rgba(255,255,255,0.45)" />

                  {/* Near Belly Forward & Aft Flaps (3D foreground layer) */}
                  <path
                    d="M76 68 L70 81 L86 73 Z"
                    fill="url(#flap3D)"
                    stroke="#64748B"
                    strokeWidth="0.7"
                  />
                  <path
                    d="M23 68 L11 84 L40 71 Z"
                    fill="url(#flap3D)"
                    stroke="#64748B"
                    strokeWidth="0.8"
                  />
                  {/* Flap Hinge Actuators */}
                  <line x1="74" y1="70" x2="84" y2="72" stroke="#94A3B8" strokeWidth="1" />
                  <line x1="22" y1="70" x2="38" y2="70.5" stroke="#94A3B8" strokeWidth="1.1" />

                  {/* Aft Skirt Cavity & Three Raptor Engine Bells */}
                  <ellipse cx="20" cy="60" rx="2.6" ry="11" fill="#020617" stroke="#475569" strokeWidth="0.7" />
                  <circle cx="19.5" cy="55.5" r="2.1" fill={isBurn || isFlip ? '#38BDF8' : '#334155'} />
                  <circle cx="19.5" cy="60" r="2.2" fill={isBurn || isFlip ? '#BAE6FD' : '#475569'} />
                  <circle cx="19.5" cy="64.5" r="2.1" fill={isBurn || isFlip ? '#38BDF8' : '#334155'} />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Flight Phase & Altitude Readout */}
      <div className="mt-2 w-full max-w-[270px] sm:max-w-[300px] lg:max-w-[330px] px-1 flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-mono text-[#475569] tabular-nums">
        <span className="truncate">{phaseLabel}</span>
        <span className="shrink-0">
          F{activeFloor.number} · {activeFloor.elevation}
        </span>
      </div>
    </div>
  );
}
