import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  FileText,
  MapPin,
  Minus,
  Moon,
  Navigation,
  Pause,
  Play,
  Plus,
  Shield,
  Skull,
  Sun,
  Sunrise,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ContactModal } from './components/ContactModal';
import { HutDetailDrawer } from './components/HutDetailDrawer';
import { ResumeModal } from './components/ResumeModal';
import { RideTelemetryDock, RideTopNavBanner } from './components/RideNavOverlay';
import { SceneControlsHandle, VillageScene } from './components/VillageScene';
import {
  BattleHudState,
  OUTER_HUTS,
  PROFILE,
  TownAtmosphere,
  TownEra,
  TRIBE_INFO,
  VILLAGE_STOPS,
} from './data/villageData';
import { townAudio } from './utils/ambientAudio';
import {
  CameraPerspective,
  RidePace,
  RideSummaryRecord,
  RideTelemetrySnapshot,
} from './utils/rideNavigation';
import { ATMOSPHERE_PRESETS, ERA_THEMES } from './utils/townTheme';

const ATMOSPHERE_OPTIONS: { id: TownAtmosphere; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'night', label: 'Night' },
];

const EXPERIENCE_IDS = new Set(['data-analyst', 'bi-experience', 'market-intel']);
const TOUR_ORDER = [...OUTER_HUTS.map((h) => h.id), 'contact'];

export function App() {
  const [activeStopId, setActiveStopId] = useState<string | null>(null);
  const [walkingTargetId, setWalkingTargetId] = useState<string | null>(null);
  const [experienceOverview, setExperienceOverview] = useState(false);
  const [visitedIds, setVisitedIds] = useState<Set<string>>(() => new Set());
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isResumeOpen, setIsResumeOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isTourActive, setIsTourActive] = useState(false);
  const [isHudCollapsed, setIsHudCollapsed] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraPerspective>('overview');
  const [ridePace, setRidePace] = useState<RidePace>('normal');
  const [isRidePaused, setIsRidePaused] = useState(false);
  const [rideTelemetry, setRideTelemetry] = useState<RideTelemetrySnapshot | null>(null);
  const [rideSummary, setRideSummary] = useState<RideSummaryRecord | null>(null);
  const [atmosphere, setAtmosphere] = useState<TownAtmosphere>('afternoon');
  const [battleState, setBattleState] = useState<BattleHudState>({
    activeBattle: null,
    battleTitle: null,
    battleStage: null,
    progressPct: 0,
    waterWinner: 'navy',
    landRulerTribe: 'vanguard',
    isPirateTown: false,
    announcement: null,
  });

  const activeEra: TownEra = 'day';
  const theme = ERA_THEMES.day;
  const atmoPreset = ATMOSPHERE_PRESETS[atmosphere];

  useEffect(() => {
    if (audioEnabled) {
      townAudio.tuneForEra(activeEra);
    }
  }, [activeEra, audioEnabled]);

  useEffect(() => {
    return () => townAudio.dispose();
  }, []);

  const sceneControlsRef = useRef<SceneControlsHandle | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const stopMap = useMemo(() => new Map(VILLAGE_STOPS.map((s) => [s.id, s])), []);
  const activeStop = activeStopId ? stopMap.get(activeStopId) ?? null : null;
  const walkingStop = walkingTargetId ? stopMap.get(walkingTargetId) ?? null : null;

  useEffect(() => {
    if (!isMenuOpen) return;
    const onOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('mousedown', onOutsideClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onOutsideClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isMenuOpen]);

  const handleControlsReady = useCallback((handle: SceneControlsHandle) => {
    sceneControlsRef.current = handle;
  }, []);

  const markStopVisited = useCallback((stopId: string) => {
    setVisitedIds((prev) => {
      if (prev.has(stopId)) return prev;
      const next = new Set(prev);
      next.add(stopId);
      return next;
    });
  }, []);

  const travelToStop = useCallback(
    (stopId: string, preserveTour = false, nextMode?: CameraPerspective) => {
      setHasInteracted(true);
      setIsMenuOpen(false);
      if (!preserveTour) {
        setIsTourActive(false);
      }
      setIsRidePaused(false);
      setRideSummary(null);
      setExperienceOverview(false);
      const effectiveMode = nextMode ?? cameraMode;
      if (effectiveMode === 'overview') {
        // Overview mode opens the building card immediately without waiting for the horse
        setWalkingTargetId(null);
        setRideTelemetry(null);
        setActiveStopId(stopId);
        markStopVisited(stopId);
        townAudio.playArrivalChime();
      } else {
        setActiveStopId(null);
        setWalkingTargetId(stopId);
        townAudio.playLaunchChime();
      }
      sceneControlsRef.current?.walkTo(stopId);
    },
    [cameraMode, markStopVisited],
  );

  const handleSelectStop = useCallback(
    (stopId: string) => {
      travelToStop(stopId, false);
    },
    [travelToStop],
  );

  const handleSelectExperience = useCallback(() => {
    setHasInteracted(true);
    setIsMenuOpen(false);
    setIsTourActive(false);
    setIsRidePaused(false);
    setRideSummary(null);
    setExperienceOverview(true);
    if (activeStopId && EXPERIENCE_IDS.has(activeStopId)) {
      return;
    }
    if (cameraMode === 'overview') {
      setWalkingTargetId(null);
      setRideTelemetry(null);
      setActiveStopId('bi-experience');
      markStopVisited('bi-experience');
      townAudio.playArrivalChime();
    } else {
      setActiveStopId(null);
      setWalkingTargetId('bi-experience');
      townAudio.playLaunchChime();
    }
    sceneControlsRef.current?.walkTo('bi-experience');
  }, [activeStopId, cameraMode, markStopVisited]);

  const handleArriveStop = useCallback(
    (stopId: string) => {
      setWalkingTargetId(null);
      setIsRidePaused(false);
      setActiveStopId(stopId);
      markStopVisited(stopId);
      townAudio.playArrivalChime();
    },
    [markStopVisited],
  );

  const handleResetView = useCallback(() => {
    setIsTourActive(false);
    setActiveStopId(null);
    setWalkingTargetId(null);
    setIsRidePaused(false);
    setRideTelemetry(null);
    setRideSummary(null);
    setCameraMode('overview');
    setExperienceOverview(false);
    sceneControlsRef.current?.resetView();
  }, []);

  const handleSwitchCameraMode = useCallback(
    (nextMode: CameraPerspective) => {
      setHasInteracted(true);
      setCameraMode(nextMode);
      if (nextMode === 'pov' && !walkingTargetId && !activeStopId) {
        const nextStopId = TOUR_ORDER.find((id) => !visitedIds.has(id)) ?? TOUR_ORDER[0];
        travelToStop(nextStopId, false, 'pov');
      } else if (nextMode === 'pov' && walkingTargetId) {
        townAudio.playLaunchChime();
      } else if (nextMode === 'overview' && walkingTargetId && !activeStopId) {
        setWalkingTargetId(null);
        setRideTelemetry(null);
        setActiveStopId(walkingTargetId);
        markStopVisited(walkingTargetId);
        townAudio.playArrivalChime();
      }
    },
    [walkingTargetId, activeStopId, visitedIds, travelToStop, markStopVisited],
  );

  const handleToggleTour = useCallback(() => {
    setHasInteracted(true);
    setIsMenuOpen(false);
    if (isTourActive) {
      setIsTourActive(false);
      return;
    }
    setIsTourActive(true);
    if (!activeStopId && !walkingTargetId) {
      const firstUnvisited = TOUR_ORDER.find((id) => !visitedIds.has(id)) ?? TOUR_ORDER[0];
      travelToStop(firstUnvisited, true);
    }
  }, [isTourActive, activeStopId, walkingTargetId, visitedIds, travelToStop]);

  // Auto-advance guided tour once arrived at a stop (6.8s reading dwell per stop)
  useEffect(() => {
    if (!isTourActive || walkingTargetId || isContactOpen || isResumeOpen) return;
    const dwellTimer = window.setTimeout(() => {
      const currentIdx = activeStopId ? TOUR_ORDER.indexOf(activeStopId) : -1;
      const nextId = TOUR_ORDER[(currentIdx + 1) % TOUR_ORDER.length];
      travelToStop(nextId, true);
    }, 6800);
    return () => window.clearTimeout(dwellTimer);
  }, [isTourActive, walkingTargetId, activeStopId, isContactOpen, isResumeOpen, travelToStop]);

  // Global keyboard shortcuts (V Rider View toggle, H hide HUD, Space tour)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isContactOpen || isResumeOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key.toLowerCase() === 'v') {
        handleSwitchCameraMode(cameraMode === 'overview' ? 'pov' : 'overview');
      } else if (e.key.toLowerCase() === 'h') setIsHudCollapsed((v) => !v);
      else if (e.code === 'Space') {
        e.preventDefault();
        handleToggleTour();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isContactOpen, isResumeOpen, handleToggleTour, handleSwitchCameraMode, cameraMode]);

  const handleToggleAudio = () => {
    const next = !audioEnabled;
    townAudio.setEnabled(next, activeEra);
    setAudioEnabled(next);
  };

  const progressPct = Math.round((visitedIds.size / VILLAGE_STOPS.length) * 100);

  return (
    <div
      className="relative w-full h-[100dvh] overflow-hidden transition-colors duration-500"
      style={{ backgroundColor: atmoPreset.backdropHex }}
    >
      {/* Full-Viewport 3D Interactive Town */}
      <VillageScene
        activeEra={activeEra}
        atmosphere={atmosphere}
        activeStopId={activeStopId}
        walkingTargetId={walkingTargetId}
        visitedIds={visitedIds}
        cameraMode={cameraMode}
        ridePace={ridePace}
        isRidePaused={isRidePaused}
        onSelectStop={handleSelectStop}
        onArriveStop={handleArriveStop}
        onControlsReady={handleControlsReady}
        onTelemetryUpdate={setRideTelemetry}
        onRideCompleted={setRideSummary}
        onBattleStateChange={setBattleState}
        isHudCollapsed={isHudCollapsed}
      />

      {/* Turn-by-Turn Navigation Banner while actively riding in Rider View */}
      {cameraMode === 'pov' && rideTelemetry && rideTelemetry.isRiding && (
        <RideTopNavBanner telemetry={rideTelemetry} />
      )}

      {/* Single-Row Top Navigation Header */}
      <header className="no-print pointer-events-none fixed top-0 inset-x-0 z-20 px-2 sm:px-4 pt-[max(0.5rem,env(safe-area-inset-top))] flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Brand Identity Lockup */}
        <button
          type="button"
          onClick={handleResetView}
          title="Return to central town overview"
          className={`pointer-events-auto inline-flex items-center gap-1.5 sm:gap-2.5 ${theme.panelBg} border ${theme.border} rounded-xl pl-1.5 pr-2 sm:pr-3 py-1 sm:py-1.5 min-h-[40px] shadow-md ${theme.softHover} transition-colors min-w-0 max-w-[calc(100vw-11.5rem)] min-[420px]:max-w-[46vw] sm:max-w-[290px] lg:max-w-none focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
        >
          <span
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg ${theme.accentBg} text-white font-display text-[11px] sm:text-xs font-bold inline-flex items-center justify-center shrink-0`}
          >
            {PROFILE.initials}
          </span>
          <span className="text-left leading-tight min-w-0">
            <span className={`block font-display text-[11px] sm:text-sm font-semibold ${theme.ink} truncate`}>
              {PROFILE.name}
            </span>
            <span className={`hidden lg:block text-[11px] ${theme.mutedInk} whitespace-nowrap`}>
              {PROFILE.role}
            </span>
          </span>
        </button>

        {/* Unified Right Action Navigation */}
        <div ref={menuRef} className="pointer-events-auto relative flex items-center shrink-0">
          <nav
            aria-label="Town directory navigation"
            className={`inline-flex items-center ${theme.panelBg} border ${theme.border} rounded-xl p-0.5 sm:p-1 shadow-md gap-0.5`}
          >
            <button
              type="button"
              onClick={() => setIsMenuOpen((v) => !v)}
              aria-expanded={isMenuOpen}
              className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 min-h-[36px] rounded-lg text-xs sm:text-[13px] font-medium ${theme.ink} ${theme.softHover} transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
            >
              <MapPin className={`w-3.5 h-3.5 ${theme.accentText} shrink-0`} />
              <span>Stops</span>
              <span
                className={`hidden min-[420px]:inline font-mono text-[10px] ${theme.mutedInk} tabular-nums`}
              >
                · {visitedIds.size}/{VILLAGE_STOPS.length}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${isMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            <button
              type="button"
              onClick={() => handleSelectStop('summary')}
              className={`hidden md:inline-flex items-center px-2.5 min-h-[36px] rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                activeStopId === 'summary' ? `${theme.accentBg} text-white` : `${theme.ink} ${theme.softHover}`
              }`}
            >
              Summary
            </button>

            <button
              type="button"
              onClick={handleSelectExperience}
              className={`hidden md:inline-flex items-center px-2.5 min-h-[36px] rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                (activeStopId && EXPERIENCE_IDS.has(activeStopId)) ||
                (walkingTargetId && EXPERIENCE_IDS.has(walkingTargetId))
                  ? `${theme.accentBg} text-white`
                  : `${theme.ink} ${theme.softHover}`
              }`}
            >
              Experience
            </button>

            <button
              type="button"
              onClick={() => handleSelectStop('skills')}
              className={`hidden lg:inline-flex items-center px-2.5 min-h-[36px] rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                activeStopId === 'skills' ? `${theme.accentBg} text-white` : `${theme.ink} ${theme.softHover}`
              }`}
            >
              Skills
            </button>

            <button
              type="button"
              onClick={() => handleSelectStop('viz-projects')}
              className={`hidden lg:inline-flex items-center px-2.5 min-h-[36px] rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                activeStopId === 'viz-projects' ? `${theme.accentBg} text-white` : `${theme.ink} ${theme.softHover}`
              }`}
            >
              Dashboards
            </button>

            <button
              type="button"
              onClick={() => handleSelectStop('ml-projects')}
              className={`hidden xl:inline-flex items-center px-2.5 min-h-[36px] rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                activeStopId === 'ml-projects' ? `${theme.accentBg} text-white` : `${theme.ink} ${theme.softHover}`
              }`}
            >
              ML Projects
            </button>

            <button
              type="button"
              onClick={() => handleSelectStop('hobbies')}
              className={`hidden xl:inline-flex items-center px-2.5 min-h-[36px] rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                activeStopId === 'hobbies' ? `${theme.accentBg} text-white` : `${theme.ink} ${theme.softHover}`
              }`}
            >
              Hobbies
            </button>

            <button
              type="button"
              onClick={() => {
                setIsMenuOpen(false);
                setIsResumeOpen(true);
              }}
              title="Open Printable Resume / CV"
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 min-h-[36px] rounded-lg text-xs sm:text-[13px] font-medium ${theme.ink} ${theme.softHover} transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>CV</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectStop('contact')}
              className={`inline-flex items-center px-2 sm:px-3 min-h-[36px] rounded-lg text-xs sm:text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                activeStopId === 'contact'
                  ? `${theme.hubBg} text-white`
                  : `${theme.softBg} ${theme.ink} ${theme.softHover}`
              }`}
            >
              Contact
            </button>
          </nav>

          {/* Organized Town Directory Dropdown */}
          {isMenuOpen && (
            <div
              className={`fixed top-[calc(3.45rem+env(safe-area-inset-top))] inset-x-2 sm:inset-x-auto sm:absolute sm:top-full sm:right-0 sm:mt-2 sm:w-80 md:w-[356px] max-h-[calc(100dvh-4.75rem)] [@media(max-height:500px)]:max-h-[calc(100dvh-3.75rem)] [@media(max-height:500px)]:sm:w-[460px] overflow-y-auto drawer-scroll ${theme.surfaceBg} border ${theme.border} rounded-2xl shadow-2xl p-2 z-40 space-y-1.5`}
            >
              {/* Exploration Progress & Auto-Tour CTA */}
              <div className={`px-2.5 py-2 rounded-xl ${theme.softBg} border ${theme.border}`}>
                <div className="flex items-center justify-between text-[11px] mb-1.5">
                  <span className={`font-medium ${theme.ink}`}>Town Exploration</span>
                  <span className={`font-mono font-semibold ${theme.accentText} tabular-nums`}>
                    {visitedIds.size} / {VILLAGE_STOPS.length} ({progressPct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-sm bg-white overflow-hidden">
                  <div
                    className={`h-full rounded-sm ${theme.accentBg} transition-all duration-300`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleTour}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[36px] rounded-lg text-xs font-medium text-white ${theme.accentBg} ${theme.accentHoverBg} transition-colors whitespace-nowrap`}
                  >
                    {isTourActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isTourActive ? 'Pause Tour' : 'Start Guided Tour'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      setIsResumeOpen(true);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-lg text-xs font-medium ${theme.panelBg} border ${theme.border} ${theme.ink} ${theme.softHover} transition-colors whitespace-nowrap`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Print CV</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 [@media(max-height:500px)]:grid-cols-2 gap-1">
              {OUTER_HUTS.map((hut) => {
                const isSelected = activeStopId === hut.id || walkingTargetId === hut.id;
                const isVisited = visitedIds.has(hut.id);
                return (
                  <button
                    key={hut.id}
                    type="button"
                    onClick={() => handleSelectStop(hut.id)}
                    className={`w-full flex items-center gap-2.5 px-2.5 min-h-[44px] py-1.5 rounded-xl text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                      isSelected ? `${theme.accentBg} text-white` : `${theme.ink} ${theme.softHover}`
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-lg inline-flex items-center justify-center font-mono text-[10px] font-semibold tabular-nums shrink-0 ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : isVisited
                            ? `${theme.softBg} ${theme.accentText}`
                            : 'bg-neutral-200/80 text-neutral-700'
                      }`}
                    >
                      {isVisited && !isSelected ? <Check className="w-3 h-3" /> : hut.code}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium truncate">{hut.title}</span>
                      <span
                        className={`block text-[10px] truncate ${
                          isSelected ? 'text-white/80' : theme.mutedInk
                        }`}
                      >
                        {hut.discipline}
                      </span>
                    </span>
                  </button>
                );
              })}
              </div>

              <div className={`my-1 border-t ${theme.border}`} />
              <button
                type="button"
                onClick={() => handleSelectStop('contact')}
                className={`w-full flex items-center gap-2.5 px-2.5 min-h-[44px] py-1.5 rounded-xl text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                  activeStopId === 'contact' || walkingTargetId === 'contact'
                    ? `${theme.hubBg} text-white`
                    : `${theme.ink} ${theme.softHover}`
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg inline-flex items-center justify-center font-mono text-[10px] font-semibold ${theme.hubBg} text-white shrink-0`}
                >
                  W
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium truncate">Get in Touch</span>
                  <span
                    className={`block text-[10px] truncate ${
                      activeStopId === 'contact' || walkingTargetId === 'contact'
                        ? 'text-white/85'
                        : theme.mutedInk
                    }`}
                  >
                    Central Plaza · Direct Channels
                  </span>
                </span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Live Ride Telemetry Sheet when riding in Rider View */}
      {cameraMode === 'pov' && rideTelemetry && rideTelemetry.isRiding && !activeStop ? (
        <RideTelemetryDock
          telemetry={rideTelemetry}
          era={activeEra}
          theme={theme}
          ridePace={ridePace}
          onChangePace={setRidePace}
          onTogglePause={() => setIsRidePaused((p) => !p)}
          onArriveNow={() => handleArriveStop(rideTelemetry.stopId ?? walkingTargetId ?? 'summary')}
          onSwitchToOverview={() => handleSwitchCameraMode('overview')}
          onEndRide={handleResetView}
        />
      ) : (
        /* Travel Status Notification & Unified Collapsible Bottom Control Dock */
        <div
          className={`no-print pointer-events-none fixed z-20 bottom-[max(0.5rem,env(safe-area-inset-bottom))] inset-x-2 sm:inset-x-4 flex flex-col items-center gap-1.5 transition-all ${
            activeStop
              ? 'hidden md:flex md:pr-[416px] lg:pr-[458px] [@media(max-height:500px)]:hidden'
              : 'flex'
          }`}
        >
          {/* Riding Toast OR Gentle First-Time Prompt */}
          {walkingStop ? (
            <div
              className={`pointer-events-auto ${theme.accentBg} text-white rounded-xl pl-2.5 pr-1.5 py-1 shadow-lg flex items-center gap-1.5 text-xs max-w-[95vw]`}
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Navigation className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate font-medium">
                  {theme.transportVerb} to {walkingStop.shortLabel}…
                </span>
              </span>
              <button
                type="button"
                onClick={() => handleSwitchCameraMode('pov')}
                className="px-2 min-h-[28px] rounded-lg bg-[#A3E635] text-[#111518] hover:bg-[#BEF264] text-[11px] font-semibold transition-colors shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span className="min-[400px]:hidden">Rider</span>
                <span className="hidden min-[400px]:inline">Rider View</span>
              </button>
              <button
                type="button"
                onClick={() => handleArriveStop(walkingStop.id)}
                className="px-2 min-h-[28px] rounded-lg bg-white/20 hover:bg-white/30 text-[11px] font-semibold transition-colors shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Open
              </button>
            </div>
          ) : (
            !hasInteracted &&
            !activeStop &&
            !isHudCollapsed && (
              <div
                className={`hidden sm:block [@media(max-height:500px)]:hidden pointer-events-none ${theme.panelBg} border ${theme.border} ${theme.mutedInk} rounded-lg px-2.5 py-1 shadow-sm text-[11px] font-medium text-center max-w-[94vw]`}
              >
                <span className="whitespace-nowrap">
                  Click any stop to explore · Switch to Rider View to ride town streets
                </span>
              </div>
            )
          )}

          {/* Sovereignty & Mutually Exclusive Battle Controls (compact, zero-pill) */}
          {!isHudCollapsed && (
            <div className="pointer-events-auto flex flex-col items-center gap-1 max-w-[96vw]">
              {battleState.announcement && (
                <div
                  role="status"
                  className={`[@media(max-height:500px)]:hidden px-2.5 py-1 rounded-lg border text-[11px] font-semibold shadow-md text-center ${
                    battleState.isPirateTown
                      ? 'bg-[#1b191d] border-[#9e1c24] text-[#fce7e9]'
                      : `${theme.panelBg} ${theme.border} ${theme.ink}`
                  }`}
                >
                  {battleState.announcement}
                </div>
              )}

              <div
                className={`flex flex-wrap items-center justify-center gap-1.5 rounded-xl border px-2 py-1 [@media(max-height:500px)]:py-0.5 shadow-md text-[11px] ${
                  battleState.isPirateTown
                    ? 'bg-[#1b191d] border-[#9e1c24]/70 text-stone-100'
                    : `${theme.panelBg} ${theme.border} ${theme.ink}`
                }`}
              >
                {/* Current Kingdom Sovereignty */}
                <span className="inline-flex items-center gap-1.5 font-semibold whitespace-nowrap">
                  {battleState.isPirateTown ? (
                    <>
                      <Skull className="w-3.5 h-3.5 text-[#e24c55] shrink-0" />
                      <span>Pirate Town</span>
                    </>
                  ) : (
                    <>
                      <Shield
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: TRIBE_INFO[battleState.landRulerTribe].primaryHex }}
                      />
                      <span>
                        {TRIBE_INFO[battleState.landRulerTribe].shortName} Rule
                        <span className="hidden sm:inline font-normal opacity-75"> · Town &amp; Navy</span>
                      </span>
                    </>
                  )}
                </span>

                <span className="w-px h-3.5 bg-current opacity-20 shrink-0" />

                {battleState.activeBattle ? (
                  <div className="inline-flex items-center gap-1.5 min-w-0">
                    <span className="inline-flex items-center gap-1 font-medium truncate max-w-[175px] sm:max-w-none">
                      {battleState.activeBattle === 'naval' ? (
                        <Anchor className="w-3 h-3 text-amber-400 shrink-0" />
                      ) : (
                        <Swords className="w-3 h-3 text-amber-400 shrink-0" />
                      )}
                      <span className="truncate">{battleState.battleTitle}</span>
                    </span>
                    {battleState.battleStage && (
                      <span className="hidden md:inline text-[10px] opacity-80 whitespace-nowrap">
                        · {battleState.battleStage}
                      </span>
                    )}
                    <span className="w-12 h-1.5 rounded-sm bg-black/20 overflow-hidden shrink-0">
                      <span
                        className="block h-full bg-amber-400 transition-[width] duration-200"
                        style={{ width: `${battleState.progressPct}%` }}
                      />
                    </span>
                    <button
                      type="button"
                      onClick={() => sceneControlsRef.current?.focusBattle()}
                      className="px-2.5 min-h-[30px] sm:min-h-[26px] rounded-md bg-amber-500 text-stone-950 hover:bg-amber-400 font-semibold transition-colors whitespace-nowrap"
                    >
                      Watch
                    </button>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => sceneControlsRef.current?.triggerNavalBattle()}
                      title="Start Pirates vs Navy sea battle"
                      className={`inline-flex items-center gap-1 px-2.5 min-h-[30px] sm:min-h-[26px] rounded-md font-medium transition-colors whitespace-nowrap ${
                        battleState.isPirateTown
                          ? 'bg-[#9e1c24] text-white hover:bg-[#b8252e]'
                          : `${theme.softBg} ${theme.ink} ${theme.softHover}`
                      }`}
                    >
                      <Anchor className="w-3 h-3 shrink-0" />
                      <span>Sea Battle</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => sceneControlsRef.current?.triggerLandBattle()}
                      title="Start Tribal Battalion land battle"
                      className={`inline-flex items-center gap-1 px-2.5 min-h-[30px] sm:min-h-[26px] rounded-md font-medium transition-colors whitespace-nowrap ${
                        battleState.isPirateTown
                          ? 'bg-stone-800 text-stone-100 hover:bg-stone-700'
                          : `${theme.softBg} ${theme.ink} ${theme.softHover}`
                      }`}
                    >
                      <Swords className="w-3 h-3 shrink-0" />
                      <span>Land Battle</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Collapsible Unified Control Dock (single crisp row on mobile & desktop) */}
          {isHudCollapsed ? (
            <button
              type="button"
              onClick={() => setIsHudCollapsed(false)}
              aria-expanded={false}
              title="Show town controls (H)"
              className={`pointer-events-auto inline-flex items-center gap-1.5 px-3 min-h-[38px] sm:min-h-[34px] rounded-xl border ${theme.border} ${theme.panelBg} ${theme.ink} ${theme.softHover} text-[11px] font-medium shadow-md transition-colors`}
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Controls</span>
            </button>
          ) : (
            <div
              className={`pointer-events-auto flex flex-wrap ${activeStop ? 'xl:flex-nowrap' : 'md:flex-nowrap'} items-center justify-center gap-1 sm:gap-1.5 ${theme.panelBg} border ${theme.border} rounded-xl p-1 shadow-xl max-w-[96vw]`}
            >
              {/* Camera Perspective Switcher (Overview vs Rider View) */}
              <div
                role="group"
                aria-label="Camera perspective"
                className={`inline-flex items-center gap-0.5 rounded-lg ${theme.softBg} p-0.5 shrink-0`}
              >
                <button
                  type="button"
                  onClick={() => handleSwitchCameraMode('overview')}
                  aria-pressed={cameraMode === 'overview'}
                  title="Bird's-eye town overview (V)"
                  className={`inline-flex items-center gap-1 px-2 min-h-[34px] sm:min-h-[28px] rounded-md text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                    cameraMode === 'overview'
                      ? `${theme.accentBg} text-white shadow-sm`
                      : `${theme.ink} ${theme.softHover}`
                  }`}
                >
                  <Eye className="w-3 h-3 shrink-0" />
                  <span>Overview</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchCameraMode('pov')}
                  aria-pressed={cameraMode === 'pov'}
                  title="Over-the-shoulder horseback rider view (V)"
                  className={`inline-flex items-center gap-1 px-2 min-h-[34px] sm:min-h-[28px] rounded-md text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                    cameraMode === 'pov'
                      ? 'bg-[#65A30D] text-white shadow-sm'
                      : `${theme.ink} ${theme.softHover}`
                  }`}
                >
                  <Navigation className="w-3 h-3 shrink-0" />
                  <span className="min-[410px]:hidden">Rider</span>
                  <span className="hidden min-[410px]:inline">Rider View</span>
                </button>
              </div>

              <span className={`hidden sm:block w-px h-4 ${theme.border} border-l shrink-0`} />

              {/* Morning / Afternoon / Night Atmosphere Switcher */}
              <div
                role="group"
                aria-label="Time of day atmosphere"
                className={`inline-flex items-center gap-0.5 rounded-lg ${theme.softBg} p-0.5 shrink-0`}
              >
                {ATMOSPHERE_OPTIONS.map((opt) => {
                  const selected = atmosphere === opt.id;
                  const Icon = opt.id === 'morning' ? Sunrise : opt.id === 'night' ? Moon : Sun;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAtmosphere(opt.id)}
                      aria-pressed={selected}
                      title={`${opt.label} atmosphere`}
                      className={`inline-flex items-center gap-1 px-2 min-h-[34px] sm:min-h-[28px] rounded-md text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                        selected
                          ? opt.id === 'night'
                            ? 'bg-slate-900 text-amber-200 shadow-sm'
                            : opt.id === 'morning'
                              ? 'bg-amber-600 text-white shadow-sm'
                              : `${theme.accentBg} text-white shadow-sm`
                          : `${theme.ink} ${theme.softHover}`
                      }`}
                    >
                      <Icon className="w-3 h-3 shrink-0" />
                      <span className="hidden min-[400px]:inline sm:hidden">
                        {opt.id === 'morning' ? 'AM' : opt.id === 'afternoon' ? 'Day' : 'Night'}
                      </span>
                      <span className="hidden sm:inline">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <span className={`hidden sm:block w-px h-4 ${theme.border} border-l shrink-0`} />

              {/* Guided Tour + Camera + Audio + Collapse Controls */}
              <div className="inline-flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleToggleTour}
                  aria-pressed={isTourActive}
                  title={isTourActive ? 'Pause guided tour (Space)' : 'Start guided tour (Space)'}
                  className={`inline-flex items-center gap-1 px-2 min-h-[34px] sm:min-h-[28px] rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                    isTourActive
                      ? `${theme.accentBg} text-white`
                      : `${theme.softBg} ${theme.ink} ${theme.softHover}`
                  }`}
                >
                  {isTourActive ? (
                    <Pause className="w-3 h-3 shrink-0" />
                  ) : (
                    <Play className="w-3 h-3 shrink-0" />
                  )}
                  <span>{isTourActive ? 'Touring' : 'Tour'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => sceneControlsRef.current?.zoomIn()}
                  aria-label="Zoom in"
                  title="Zoom in"
                  className={`hidden min-[360px]:inline-flex w-[34px] h-[34px] sm:w-[28px] sm:h-[28px] rounded-lg ${theme.softBg} ${theme.softHover} ${theme.ink} items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => sceneControlsRef.current?.zoomOut()}
                  aria-label="Zoom out"
                  title="Zoom out"
                  className={`hidden min-[360px]:inline-flex w-[34px] h-[34px] sm:w-[28px] sm:h-[28px] rounded-lg ${theme.softBg} ${theme.softHover} ${theme.ink} items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleResetView}
                  aria-label="Reset camera view"
                  title="Reset camera overview"
                  className={`w-[34px] h-[34px] sm:w-[28px] sm:h-[28px] rounded-lg ${theme.softBg} ${theme.softHover} ${theme.ink} inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
                >
                  <Compass className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleToggleAudio}
                  aria-pressed={audioEnabled}
                  aria-label={audioEnabled ? 'Mute ambient sound' : 'Play gentle ambient sound'}
                  title={audioEnabled ? 'Mute ambient sound' : 'Play gentle ambient sound'}
                  className={`w-[34px] h-[34px] sm:w-[28px] sm:h-[28px] rounded-lg inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                    audioEnabled
                      ? `${theme.accentBg} text-white`
                      : `${theme.softBg} ${theme.mutedInk} ${theme.softHover}`
                  }`}
                >
                  {audioEnabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsHudCollapsed(true)}
                  aria-label="Hide town controls"
                  title="Hide controls (H)"
                  className={`w-[34px] h-[34px] sm:w-[28px] sm:h-[28px] rounded-lg ${theme.softBg} ${theme.softHover} ${theme.mutedInk} hover:${theme.ink} inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Slide-Over Detail Drawer upon Arrival */}
      <HutDetailDrawer
        stop={activeStop}
        theme={theme}
        isExperienceOverview={experienceOverview}
        isTourActive={isTourActive}
        visitedIds={visitedIds}
        cameraMode={cameraMode}
        rideSummary={rideSummary}
        onToggleCameraMode={() =>
          handleSwitchCameraMode(cameraMode === 'overview' ? 'pov' : 'overview')
        }
        onRateRide={(rating) =>
          setRideSummary((prev) => (prev ? { ...prev, rating } : prev))
        }
        onDismissRideSummary={() => setRideSummary(null)}
        onToggleTour={handleToggleTour}
        onSetExperienceOverview={setExperienceOverview}
        onClose={() => {
          setIsTourActive(false);
          setActiveStopId(null);
          setRideSummary(null);
          setExperienceOverview(false);
          sceneControlsRef.current?.returnToStable();
        }}
        onWalkToStop={handleSelectStop}
        onOpenContactModal={() => {
          setIsTourActive(false);
          setIsContactOpen(true);
        }}
        onOpenResumeModal={() => {
          setIsTourActive(false);
          setIsResumeOpen(true);
        }}
      />

      {/* Printable 1-Page Curriculum Vitae Modal */}
      <ResumeModal
        isOpen={isResumeOpen}
        onClose={() => setIsResumeOpen(false)}
        onJumpToStop={handleSelectStop}
        theme={theme}
      />

      {/* Direct Message Modal */}
      <ContactModal
        isOpen={isContactOpen}
        onClose={() => setIsContactOpen(false)}
        theme={theme}
      />
    </div>
  );
}

export default App;
