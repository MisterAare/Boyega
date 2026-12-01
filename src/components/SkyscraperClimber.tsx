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
  const [isMoving, setIsMoving] = useState(false);
  const [travelDuration, setTravelDuration] = useState(0.45);

  useEffect(() => {
    if (prevIndexRef.current !== activeIndex) {
      const delta = Math.abs(activeIndex - prevIndexRef.current);
      const durationSec = Math.min(0.95, Math.max(0.42, delta * 0.14));
      setTravelDuration(durationSec);
      setIsMoving(true);
      prevIndexRef.current = activeIndex;

      const timer = setTimeout(() => setIsMoving(false), durationSec * 1000);
      return () => clearTimeout(timer);
    }
  }, [activeIndex]);

  return (
    <div className="relative w-full flex flex-col items-center justify-center select-none">
      {/* Pure Vector/CSS 9:16 Iceberg Stage (Zero external image assets required) */}
      <div className="relative h-[370px] sm:h-[420px] md:h-[460px] lg:h-[min(70vh,550px)] aspect-[9/16] rounded-2xl overflow-hidden border border-[#CBD5E1] shadow-md lg:shadow-xl bg-[#04182B]">
        <svg
          viewBox="0 0 360 640"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full pointer-events-none block"
          role="img"
          aria-label="Illustrated iceberg showing sunlit snow peak above the ocean surface and massive faceted ice submerged beneath"
        >
          <defs>
            {/* Sky Backdrop */}
            <linearGradient id="iceSkyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#9CD4F6" />
              <stop offset="55%" stopColor="#CFEAFB" />
              <stop offset="100%" stopColor="#EFF8FF" />
            </linearGradient>

            {/* Ocean Depth Backdrop */}
            <linearGradient id="iceOceanGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0D79B2" />
              <stop offset="16%" stopColor="#085687" />
              <stop offset="48%" stopColor="#053257" />
              <stop offset="80%" stopColor="#031A30" />
              <stop offset="100%" stopColor="#010B16" />
            </linearGradient>

            {/* Underwater Light Shafts */}
            <linearGradient id="sunShaft" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.28" />
              <stop offset="65%" stopColor="#0EA5E9" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
            </linearGradient>

            {/* Above-Water Peak Facets */}
            <linearGradient id="peakLit" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#D7ECF9" />
            </linearGradient>
            <linearGradient id="peakMid" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#E2F1FB" />
              <stop offset="100%" stopColor="#A9CEE6" />
            </linearGradient>
            <linearGradient id="peakShadow" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#94C0DE" />
              <stop offset="100%" stopColor="#588BB2" />
            </linearGradient>
            <linearGradient id="peakDeepShadow" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#72A4C8" />
              <stop offset="100%" stopColor="#3F6F96" />
            </linearGradient>

            {/* Submerged Iceberg Facets */}
            <linearGradient id="subLitTop" x1="0%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stopColor="#67E8F9" />
              <stop offset="55%" stopColor="#22B8E8" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
            <linearGradient id="subLitMid" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0369A1" />
            </linearGradient>
            <linearGradient id="subCyanCore" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0EA5E9" />
              <stop offset="50%" stopColor="#0369A1" />
              <stop offset="100%" stopColor="#083B66" />
            </linearGradient>
            <linearGradient id="subShadow" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#075985" />
              <stop offset="55%" stopColor="#0A3A60" />
              <stop offset="100%" stopColor="#041F3A" />
            </linearGradient>
            <linearGradient id="subDeep" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0B3B63" />
              <stop offset="60%" stopColor="#062340" />
              <stop offset="100%" stopColor="#031224" />
            </linearGradient>

            {/* Water Surface Band */}
            <linearGradient id="surfaceGlow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#E0F7FF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.45" />
            </linearGradient>
          </defs>

          {/* Sky (Top 30%) */}
          <rect x="0" y="0" width="360" height="192" fill="url(#iceSkyGrad)" />
          {/* Soft Distant Horizon Mist */}
          <ellipse cx="90" cy="145" rx="95" ry="18" fill="#FFFFFF" opacity="0.28" />
          <ellipse cx="285" cy="132" rx="85" ry="15" fill="#FFFFFF" opacity="0.24" />

          {/* Ocean (Bottom 70%) */}
          <rect x="0" y="192" width="360" height="448" fill="url(#iceOceanGrad)" />

          {/* Underwater Sunbeams */}
          <polygon points="65,192 145,192 105,520 15,500" fill="url(#sunShaft)" />
          <polygon points="150,192 255,192 315,540 190,560" fill="url(#sunShaft)" />
          <polygon points="260,192 335,192 360,420 295,440" fill="url(#sunShaft)" />

          {/* ================= ABOVE-WATER ICEBERG PEAK (y: 48..192) ================= */}
          {/* Main Left Sunlit Ridge */}
          <polygon points="184,48 158,92 164,142 182,192 104,192 114,158 136,132 152,90" fill="url(#peakLit)" />
          {/* Left Secondary Shoulder */}
          <polygon points="136,132 114,158 104,192 84,192 98,158 118,140" fill="url(#peakMid)" />
          {/* Center-Left Sharp Chisel Facet */}
          <polygon points="184,48 164,142 198,162 204,104" fill="url(#peakMid)" />
          {/* Center-Right Shaded Peak Slope */}
          <polygon points="184,48 204,104 228,136 220,192 182,192 164,142 198,162" fill="url(#peakShadow)" />
          {/* Right Secondary Peak (Sunlit Edge + Shadow Face) */}
          <polygon points="244,108 228,136 242,158 236,192 220,192 228,136" fill="url(#peakLit)" />
          <polygon points="244,108 266,144 294,174 298,192 236,192 242,158" fill="url(#peakDeepShadow)" />
          {/* Far Right Snow Shelf */}
          <polygon points="266,144 274,164 256,192 236,192 242,158" fill="url(#peakShadow)" />

          {/* Crisp Sunlit Ridge Lines Above Water */}
          <polyline
            points="84,192 98,158 118,140 136,132 152,90 184,48 204,104 228,136 244,108 266,144 298,192"
            fill="none"
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <polyline
            points="184,48 164,142 182,192"
            fill="none"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="1"
          />

          {/* ================= SUBMERGED ICEBERG MASS (y: 192..588) ================= */}
          {/* Outer Submerged Silhouette Base */}
          <polygon
            points="82,192 78,242 96,315 84,366 122,452 146,528 182,588 216,536 244,444 268,368 292,262 298,192"
            fill="url(#subDeep)"
          />

          {/* Upper Left Glowing Ice Shelf (Directly under waterline) */}
          <polygon points="82,192 158,192 146,262 114,296 78,242" fill="url(#subLitTop)" />
          <polygon points="158,192 212,192 192,286 146,262" fill="url(#subLitMid)" />

          {/* Upper Right Submerged Facets */}
          <polygon points="212,192 262,192 246,278 192,286" fill="url(#subCyanCore)" />
          <polygon points="262,192 298,192 292,262 268,295 246,278" fill="url(#subShadow)" />

          {/* Mid-Upper Left Jagged Overhang */}
          <polygon points="78,242 114,296 96,315" fill="#0284C7" />
          <polygon points="114,296 146,262 162,348 120,382 84,366 96,315" fill="url(#subLitMid)" />

          {/* Center Crystalline Core */}
          <polygon points="146,262 192,286 184,394 162,348" fill="url(#subLitTop)" opacity="0.88" />
          <polygon points="192,286 246,278 232,374 184,394" fill="url(#subCyanCore)" />
          <polygon points="246,278 292,262 268,368 232,374" fill="url(#subShadow)" />

          {/* Lower-Mid Taper Facets */}
          <polygon points="84,366 120,382 144,458 122,452" fill="url(#subCyanCore)" />
          <polygon points="120,382 162,348 184,394 176,492 144,458" fill="url(#subLitMid)" />
          <polygon points="184,394 232,374 244,444 214,496 176,492" fill="url(#subShadow)" />
          <polygon points="232,374 268,368 244,444" fill="url(#subDeep)" />

          {/* Deep Abyssal Tip Facets (y: 452..588) */}
          <polygon points="122,452 144,458 176,492 182,588 146,528" fill="url(#subCyanCore)" />
          <polygon points="176,492 214,496 244,444 216,536 182,588" fill="url(#subDeep)" />

          {/* Crisp Submerged Ridge & Fracture Highlights */}
          <polyline
            points="158,192 146,262 162,348 184,394 176,492 182,588"
            fill="none"
            stroke="rgba(186,230,253,0.42)"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <polyline
            points="146,262 114,296 120,382 144,458"
            fill="none"
            stroke="rgba(125,211,252,0.35)"
            strokeWidth="1"
          />
          <polyline
            points="192,286 232,374 214,496"
            fill="none"
            stroke="rgba(56,189,248,0.22)"
            strokeWidth="1"
          />

          {/* ================= OCEAN WATERLINE & SURFACE RIPPLES (y ~ 192 / 30%) ================= */}
          <rect x="0" y="189" width="360" height="5" fill="#0C4A6E" opacity="0.55" />
          <path
            d="M0 192 Q45 188 90 192 T180 192 T270 192 T360 192"
            fill="none"
            stroke="url(#surfaceGlow)"
            strokeWidth="2.4"
          />
          <path
            d="M0 196 Q60 194 120 196 T240 196 T360 196"
            fill="none"
            stroke="rgba(186,230,253,0.45)"
            strokeWidth="1"
          />
          {/* Subtle Waterline Foam / Reflection Right Along Iceberg Edge */}
          <path
            d="M78 193 L142 193 M168 194 L232 194 M254 193 L302 193"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>

        {/* Subtle Vertical Depth Guide Line */}
        <div
          className="absolute left-[14%] lg:left-[14.5%] top-[10%] bottom-[8%] w-px bg-white/25 pointer-events-none"
          aria-hidden="true"
        />

        {/* Waterline Marker */}
        <div
          style={{ top: '29.5%' }}
          className="absolute right-2 sm:right-2.5 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        >
          <span className="font-mono text-[8px] sm:text-[9px] tracking-wide text-white/90 bg-[#04243D]/60 px-1.5 py-0.5 rounded-xs backdrop-blur-[2px]">
            0m SURFACE
          </span>
        </div>

        {/* Passing Airplane in Upper Sky (10s fly-by loop) */}
        <div
          aria-hidden="true"
          className="absolute top-[2%] inset-x-0 h-[12%] overflow-hidden pointer-events-none z-[15]"
        >
          <div className="w-full h-full flex items-center plane-pass">
            <svg
              viewBox="0 0 140 44"
              className="w-24 sm:w-28 lg:w-32 h-auto drop-shadow-[0_4px_6px_rgba(15,23,42,0.22)]"
              fill="none"
            >
              <defs>
                <linearGradient id="planeBody" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="55%" stopColor="#E2E8F0" />
                  <stop offset="100%" stopColor="#94A3B8" />
                </linearGradient>
                <linearGradient id="planeWing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F8FAFC" />
                  <stop offset="100%" stopColor="#64748B" />
                </linearGradient>
                <linearGradient id="contrailGrad" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.65" />
                </linearGradient>
              </defs>

              {/* Subtle Jet Contrail */}
              <path
                d="M2 24 L56 22.5 L56 25.5 L2 25.5 Z"
                fill="url(#contrailGrad)"
              />

              {/* Far Wing */}
              <path d="M84 19 L74 10 L82 10 L96 19 Z" fill="#94A3B8" />

              {/* Tail Fin */}
              <path
                d="M54 21 L47 8 L56 8 L66 20 Z"
                fill="#0284C7"
                stroke="#0C4A6E"
                strokeWidth="0.7"
              />
              <path d="M51 11 L57 11 L61 17 L55 17 Z" fill="#38BDF8" opacity="0.6" />

              {/* 3D Fuselage */}
              <path
                d="M52 22 C52 19, 64 17.5, 96 18 C114 18.2, 124 20.5, 126 23 C124 25.5, 114 26.5, 94 26.5 C66 26.5, 52 24.5, 52 22 Z"
                fill="url(#planeBody)"
                stroke="#475569"
                strokeWidth="0.7"
              />
              {/* Airline Blue Stripe */}
              <path
                d="M55 22.5 L117 22.8"
                stroke="#0284C7"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              {/* Cabin Windows + Open Jump Door */}
              <rect x="74" y="19.8" width="4" height="4.2" rx="0.6" fill="#0F172A" />
              <circle cx="83" cy="20.6" r="0.9" fill="#0F172A" />
              <circle cx="88" cy="20.6" r="0.9" fill="#0F172A" />
              <circle cx="93" cy="20.6" r="0.9" fill="#0F172A" />
              <circle cx="98" cy="20.6" r="0.9" fill="#0F172A" />
              <circle cx="103" cy="20.6" r="0.9" fill="#0F172A" />
              {/* Cockpit Windshield */}
              <path
                d="M113 19.3 L121 21.4 L114 22 Z"
                fill="#0C4A6E"
              />

              {/* Near Swept Wing & Engine Pod */}
              <path
                d="M80 24 L66 36 L77 36 L96 24.5 Z"
                fill="url(#planeWing)"
                stroke="#475569"
                strokeWidth="0.7"
              />
              <rect x="78" y="28.5" width="11" height="4" rx="2" fill="#334155" />
              <circle cx="89" cy="30.5" r="1.5" fill="#E2E8F0" />
            </svg>
          </div>
        </div>

        {/* Interactive Clickable Iceberg Levels (F08 .. F01) */}
        {SKYSCRAPER_FLOORS.map((floor) => {
          const isActive = floor.id === activeFloorId;
          return (
            <button
              key={floor.id}
              type="button"
              onClick={() => onSelectFloor(floor.id)}
              aria-current={isActive ? 'step' : undefined}
              aria-label={`Floor ${floor.number}: ${floor.title}`}
              style={{ top: `${floor.topPercent}%` }}
              className="group absolute left-2 right-2.5 sm:left-2.5 sm:right-3 -translate-y-1/2 h-[9%] sm:h-[8.5%] flex items-center justify-between focus-visible:outline-2 focus-visible:outline-[#38BDF8] rounded-sm cursor-pointer z-10"
            >
              <span
                className={`px-1.5 sm:px-2 py-0.5 rounded-xs font-mono text-[10px] sm:text-[11px] font-semibold tabular-nums transition-all duration-200 ${
                  isActive
                    ? 'bg-[#0284C7] text-white shadow-md ring-1 ring-white/80 scale-105'
                    : floor.isAboveWater
                      ? 'bg-white/90 text-[#0F172A] border border-[#CBD5E1] group-hover:bg-[#0284C7] group-hover:text-white'
                      : 'bg-[#06243D]/80 text-white/90 border border-white/25 group-hover:bg-[#0284C7] group-hover:border-white/70'
                }`}
              >
                F{floor.number}
              </span>

              <span
                className={`w-2.5 h-2.5 rounded-full border transition-transform duration-200 ${
                  isActive
                    ? 'bg-[#38BDF8] border-white scale-125 shadow-[0_0_8px_rgba(56,189,248,0.85)]'
                    : floor.isAboveWater
                      ? 'bg-white/85 border-[#64748B] group-hover:scale-110'
                      : 'bg-white/30 border-white/60 group-hover:scale-110'
                }`}
                aria-hidden="true"
              />
            </button>
          );
        })}

        {/* Animated 3D Skydiver (Above Water) -> 3D Full-Suited Ocean Diver (Underwater) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none z-20 transition-transform ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transform: `translateY(${activeFloor.topPercent}%)`,
            transitionDuration: `${travelDuration}s`,
          }}
        >
          <div className="absolute top-0 left-[34%] lg:left-[31%] -translate-x-1/2 -translate-y-1/2 w-12 h-12 sm:w-14 sm:h-14 lg:w-[70px] lg:h-[70px]">
            {activeFloor.id === 'floor-08' ? (
              /* 3D FREEFALL SKYDIVER JUMPING OFF THE PLANE (F08) */
              <div className="w-full h-full skydiver-jump">
                <svg
                  viewBox="0 0 80 80"
                  className="w-full h-full drop-shadow-[0_6px_10px_rgba(15,23,42,0.35)]"
                  fill="none"
                >
                  <defs>
                    <linearGradient id="jumpSuit" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#38BDF8" />
                      <stop offset="50%" stopColor="#0284C7" />
                      <stop offset="100%" stopColor="#0C4A6E" />
                    </linearGradient>
                    <radialGradient id="jumpHelmet" cx="35%" cy="30%" r="70%">
                      <stop offset="0%" stopColor="#F8FAFC" />
                      <stop offset="55%" stopColor="#94A3B8" />
                      <stop offset="100%" stopColor="#1E293B" />
                    </radialGradient>
                  </defs>

                  {/* Fast Wind Rush Streaks Above Jumper */}
                  <line
                    x1="24"
                    y1="26"
                    x2="21"
                    y2="12"
                    stroke="rgba(255,255,255,0.85)"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    className="wind-streak-1"
                  />
                  <line
                    x1="54"
                    y1="22"
                    x2="51"
                    y2="9"
                    stroke="rgba(255,255,255,0.75)"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                    className="wind-streak-2"
                  />

                  {/* Trailing Pilot Chute Starting to Deploy */}
                  <path
                    d="M36 28 Q31 20 26 15"
                    stroke="#475569"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  <path
                    d="M19 15 C21 9, 30 9, 31 15 Z"
                    fill="#E11D48"
                    stroke="#881337"
                    strokeWidth="0.8"
                  />

                  {/* Packed Chute Rig on Back */}
                  <rect
                    x="32"
                    y="29"
                    width="13"
                    height="9"
                    rx="3.5"
                    transform="rotate(-14 38 33)"
                    fill="#1E293B"
                    stroke="#0F172A"
                    strokeWidth="0.9"
                  />

                  {/* Arched Freefall Legs (Exit Leap Posture) */}
                  <path
                    d="M32 42 L20 38 L14 31 M34 45 L22 48 L15 44"
                    stroke="#0F172A"
                    strokeWidth="4.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="13.5" cy="30.5" r="2.2" fill="#F59E0B" />
                  <circle cx="14.5" cy="43.5" r="2.2" fill="#F59E0B" />

                  {/* 3D Jumpsuit Torso (Arched Belly-to-Earth) */}
                  <path
                    d="M31 40 C34 34, 46 33, 52 38 C54 41, 51 45, 44 46 C37 47, 30 44, 31 40 Z"
                    fill="url(#jumpSuit)"
                    stroke="#0C4A6E"
                    strokeWidth="0.9"
                  />
                  <path d="M36 37 L46 43" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />

                  {/* Outstretched Arms in Freefall Balance */}
                  <path
                    d="M46 37 L53 28 L59 29 M45 43 L52 50 L58 48"
                    stroke="url(#jumpSuit)"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* 3D Skydiving Helmet & Reflective Amber Goggles */}
                  <circle cx="56" cy="39" r="5" fill="url(#jumpHelmet)" />
                  <rect
                    x="55"
                    y="36.8"
                    width="5.5"
                    height="3.4"
                    rx="1.3"
                    transform="rotate(8 57 38)"
                    fill="#F59E0B"
                  />
                  <line
                    x1="56.5"
                    y1="37.8"
                    x2="59.5"
                    y2="38.2"
                    stroke="rgba(255,255,255,0.75)"
                    strokeWidth="0.9"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            ) : activeFloor.isAboveWater ? (
              /* 3D SKYDIVER WITH DEPLOYED PARACHUTE CANOPY (F07) */
              <div className="w-full h-full skydiver-glide">
                <svg
                  viewBox="0 0 80 80"
                  className="w-full h-full drop-shadow-[0_6px_10px_rgba(15,23,42,0.35)]"
                  fill="none"
                >
                  <defs>
                    <linearGradient id="canopyRed" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FB7185" />
                      <stop offset="45%" stopColor="#E11D48" />
                      <stop offset="100%" stopColor="#881337" />
                    </linearGradient>
                    <linearGradient id="canopyWhite" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#FFFFFF" />
                      <stop offset="100%" stopColor="#CBD5E1" />
                    </linearGradient>
                    <linearGradient id="skySuit" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#38BDF8" />
                      <stop offset="50%" stopColor="#0284C7" />
                      <stop offset="100%" stopColor="#0C4A6E" />
                    </linearGradient>
                    <radialGradient id="skyHelmet" cx="35%" cy="30%" r="70%">
                      <stop offset="0%" stopColor="#F8FAFC" />
                      <stop offset="55%" stopColor="#94A3B8" />
                      <stop offset="100%" stopColor="#1E293B" />
                    </radialGradient>
                  </defs>

                  {/* 3D Parafoil Parachute Canopy */}
                  <path
                    d="M14 23 C22 7, 58 7, 66 23 C56 19, 24 19, 14 23 Z"
                    fill="url(#canopyRed)"
                    stroke="#881337"
                    strokeWidth="0.9"
                  />
                  {/* Canopy White Rib Sections for 3D Depth */}
                  <path
                    d="M28 19.5 C31 11, 36 9.5, 40 9.5 C44 9.5, 49 11, 52 19.5 C45 18.5, 35 18.5, 28 19.5 Z"
                    fill="url(#canopyWhite)"
                  />
                  <path
                    d="M35 19 C36 12, 38 9.5, 40 9.5 C42 9.5, 44 12, 45 19 Z"
                    fill="url(#canopyRed)"
                  />

                  {/* Suspension Riser Lines */}
                  <line x1="16" y1="22.5" x2="36" y2="41" stroke="#334155" strokeWidth="1" />
                  <line x1="28" y1="19.5" x2="38" y2="41" stroke="#475569" strokeWidth="0.9" />
                  <line x1="52" y1="19.5" x2="42" y2="41" stroke="#475569" strokeWidth="0.9" />
                  <line x1="64" y1="22.5" x2="44" y2="41" stroke="#334155" strokeWidth="1" />

                  {/* 3D Skydiver Harness & Parachute Pack */}
                  <rect x="35" y="38" width="10" height="11" rx="3" fill="#1E293B" />

                  {/* Outstretched Arms Gripping Risers */}
                  <path
                    d="M36 44 L29 37 L33 33 M44 44 L51 37 L47 33"
                    stroke="url(#skySuit)"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* 3D Skydiver Legs & Boots */}
                  <path
                    d="M38 54 L33 65 L35 69 M42 54 L47 64 L49 68"
                    stroke="#0F172A"
                    strokeWidth="4.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="35" cy="70" r="2.3" fill="#F59E0B" />
                  <circle cx="49" cy="69" r="2.3" fill="#F59E0B" />

                  {/* 3D Jumpsuit Torso */}
                  <path
                    d="M35 41 C35 39, 45 39, 45 41 L44 55 C44 57, 36 57, 36 55 Z"
                    fill="url(#skySuit)"
                    stroke="#0C4A6E"
                    strokeWidth="0.8"
                  />
                  {/* Chest Harness Straps */}
                  <path d="M36 42 L44 48 M44 42 L36 48" stroke="#F59E0B" strokeWidth="1.5" />

                  {/* 3D Skydiving Helmet & Reflective Goggles */}
                  <circle cx="40" cy="34.5" r="4.8" fill="url(#skyHelmet)" />
                  <rect x="36.5" y="32.8" width="7" height="3.2" rx="1.4" fill="#F59E0B" />
                  <path
                    d="M37.5 33.6 L42.5 33.6"
                    stroke="rgba(255,255,255,0.7)"
                    strokeWidth="0.9"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            ) : (
              /* 3D FULL-SUITED OCEAN SCUBA DIVER (F06 DOWN TO F01) */
              <div className="w-full h-full diver-float">
                <svg
                  viewBox="0 0 80 80"
                  className="w-full h-full drop-shadow-[0_6px_12px_rgba(2,132,199,0.45)]"
                  fill="none"
                >
                  <defs>
                    {/* 3D Scuba Wetsuit Gradient */}
                    <linearGradient id="wetsuitGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#334155" />
                      <stop offset="45%" stopColor="#0F172A" />
                      <stop offset="100%" stopColor="#020617" />
                    </linearGradient>

                    {/* 3D Oxygen Tank Gradient */}
                    <linearGradient id="tankGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#FDE047" />
                      <stop offset="50%" stopColor="#EAB308" />
                      <stop offset="100%" stopColor="#A16207" />
                    </linearGradient>

                    {/* 3D Aqua Glass Mask Visor */}
                    <radialGradient id="maskGlass" cx="35%" cy="35%" r="70%">
                      <stop offset="0%" stopColor="#BAE6FD" />
                      <stop offset="55%" stopColor="#0284C7" />
                      <stop offset="100%" stopColor="#082F49" />
                    </radialGradient>

                    {/* 3D Cyan Diving Fins */}
                    <linearGradient id="finGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor="#0369A1" />
                    </linearGradient>
                  </defs>

                  {/* Animated Rising Air Bubbles */}
                  <circle
                    cx="55"
                    cy="24"
                    r="2.4"
                    fill="rgba(186,230,253,0.75)"
                    stroke="#FFFFFF"
                    strokeWidth="0.6"
                    className="bubble-1"
                  />
                  <circle
                    cx="60"
                    cy="18"
                    r="1.8"
                    fill="rgba(186,230,253,0.65)"
                    stroke="#FFFFFF"
                    strokeWidth="0.5"
                    className="bubble-2"
                  />
                  <circle
                    cx="52"
                    cy="14"
                    r="1.4"
                    fill="rgba(186,230,253,0.6)"
                    className="bubble-3"
                  />

                  {/* Back Swimming Leg & Fin */}
                  <g className={isMoving ? 'diver-fin-bottom' : ''}>
                    <path
                      d="M27 43 L16 49"
                      stroke="#020617"
                      strokeWidth="5.4"
                      strokeLinecap="round"
                    />
                    <path
                      d="M17 48 L6 52 L8 56 L19 51 Z"
                      fill="#0369A1"
                      stroke="#0C4A6E"
                      strokeWidth="0.8"
                    />
                  </g>

                  {/* Front Swimming Leg & Fin */}
                  <g className={isMoving ? 'diver-fin-top' : ''}>
                    <path
                      d="M26 40 L14 43"
                      stroke="url(#wetsuitGrad)"
                      strokeWidth="5.8"
                      strokeLinecap="round"
                    />
                    <path d="M25 39.5 L15 42" stroke="#38BDF8" strokeWidth="1.2" strokeLinecap="round" />
                    <path
                      d="M15 42 L4 41 L4 46 L16 45 Z"
                      fill="url(#finGrad)"
                      stroke="#E0F2FE"
                      strokeWidth="0.6"
                    />
                  </g>

                  {/* 3D Scuba Oxygen Tank Strapped on Back */}
                  <rect
                    x="25"
                    y="23"
                    width="18"
                    height="8.5"
                    rx="4"
                    transform="rotate(-18 34 27)"
                    fill="url(#tankGrad)"
                    stroke="#713F12"
                    strokeWidth="0.9"
                  />
                  {/* Tank Specular Highlight & Valve */}
                  <line
                    x1="28"
                    y1="26"
                    x2="40"
                    y2="22"
                    stroke="rgba(255,255,255,0.65)"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                  <circle cx="44" cy="24" r="2.2" fill="#94A3B8" stroke="#334155" strokeWidth="0.8" />
                  {/* Regulator Air Hose */}
                  <path
                    d="M44 24 Q52 24 53 33"
                    stroke="#0F172A"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />

                  {/* 3D Full Wetsuit Torso (Swimming Posture Facing Iceberg) */}
                  <path
                    d="M24 39 C24 35, 39 30, 46 33 C49 35, 48 40, 43 42 C36 45, 25 44, 24 39 Z"
                    fill="url(#wetsuitGrad)"
                    stroke="#020617"
                    strokeWidth="1"
                  />
                  {/* Bright Cyan Wetsuit Trim & Harness */}
                  <path d="M28 38 L44 34.5" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M33 34 L35 42" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />

                  {/* 3D Diving Hood & Full-Face Aqua Visor Mask */}
                  <circle cx="51" cy="33" r="6.2" fill="url(#wetsuitGrad)" stroke="#020617" strokeWidth="0.9" />
                  {/* Full-Face Mask Frame & Aqua Glass */}
                  <path
                    d="M50 28.5 C54.5 28.5, 57.5 31, 57.5 34 C57.5 36.5, 54 38, 50.5 37.5 C49 37.2, 48.5 29.5, 50 28.5 Z"
                    fill="url(#maskGlass)"
                    stroke="#E2E8F0"
                    strokeWidth="1.1"
                  />
                  {/* Mask Glass Reflection */}
                  <path
                    d="M51.5 30.2 C53.5 30.2, 55 31.2, 55.4 32.5"
                    stroke="rgba(255,255,255,0.8)"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                  />
                  {/* Regulator Mouthpiece */}
                  <rect x="52.5" y="35.5" width="4.2" height="2.8" rx="1.2" fill="#F59E0B" />

                  {/* 3D Swimming Arm & Dive Watch */}
                  <path
                    d="M41 39 L48 47 L56 44"
                    stroke="url(#wetsuitGrad)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M42 39 L47.5 45.5"
                    stroke="rgba(56,189,248,0.45)"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                  />
                  <circle cx="56.5" cy="44" r="2.4" fill="#38BDF8" stroke="#0C4A6E" strokeWidth="0.8" />
                </svg>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compact Elevation / Depth Readout */}
      <div className="mt-2 w-full max-w-[270px] sm:max-w-[300px] lg:max-w-[330px] px-1 flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-mono text-[#475569] tabular-nums">
        <span className="truncate">
          {activeFloor.id === 'floor-08'
            ? 'AIRBORNE · JUMPING FROM PLANE'
            : activeFloor.isAboveWater
              ? 'ABOVE SURFACE · PARACHUTE GLIDE'
              : 'SUBMERGED · OCEAN DIVER'}
        </span>
        <span className="shrink-0">
          F{activeFloor.number} · {activeFloor.elevation}
        </span>
      </div>
    </div>
  );
}
