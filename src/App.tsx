import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronUp,
  Compass,
  Eye,
  EyeOff,
  FileText,
  Gauge,
  LayoutGrid,
  Mail,
  Moon,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BriefingIndexModal } from './components/BriefingIndexModal';
import { CarrierScene } from './components/CarrierScene';
import { CommandPalette } from './components/CommandPalette';
import { ContactModal } from './components/ContactModal';
import { DeckContentDrawer } from './components/DeckContentDrawer';
import { CockpitHud } from './components/CockpitHud';
import { RadarMinimap } from './components/RadarMinimap';
import { ResumeModal } from './components/ResumeModal';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  createInitialFleetTelemetry,
  FLEET_TABS,
  FleetLaunchState,
  FleetTabId,
  FleetTelemetry,
  FpvMode,
  LaunchActionKind,
  LaunchPhase,
  TimeOfDay,
} from './data/fleetData';
import { syncFpvAudioState } from './utils/navalAudio';
import { PROFILE } from './data/villageData';
import { NAVAL_THEME } from './utils/navalTheme';

const VALID_TABS = new Set<FleetTabId>(FLEET_TABS.map((t) => t.id));

const ACTION_LABEL: Record<LaunchActionKind, string> = {
  jet: 'JET',
  missile: 'MISSILE',
  helicopter: 'HELO',
};

function getPhaseLabel(action: LaunchActionKind, phase: LaunchPhase): string {
  if (action === 'missile') {
    if (phase === 'preparing') return 'Arming VLS Launcher · Ignition';
    if (phase === 'launch') return 'Missile Fired · Vertical Climb';
    if (phase === 'airborne') return 'Tracking Over Ocean';
    if (phase === 'returning') return 'Reloading Launch Cell';
    return 'Ready to Fire';
  }
  if (action === 'helicopter') {
    if (phase === 'preparing') return 'Spinning Up Rotors · Wash Active';
    if (phase === 'launch') return 'Vertical Liftoff · Clearing Deck';
    if (phase === 'airborne') return 'Banking Patrol Over Fleet';
    if (phase === 'returning') return 'Landing on Helipad';
    return 'Ready on Helipad';
  }
  if (phase === 'preparing') return 'Preparing Catapult · Afterburners On';
  if (phase === 'launch') return 'Catapult Launch · Clearing Bow';
  if (phase === 'airborne') return 'Airborne · Flyby Over Fleet';
  if (phase === 'returning') return 'Returning to Flight Deck';
  return 'Ready on Carrier';
}

export function App() {
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [cameraNonce, setCameraNonce] = useState(0);
  const telemetryRef = useRef<FleetTelemetry>(createInitialFleetTelemetry());
  const [launchRequest, setLaunchRequest] = useState<{
    tabId: FleetTabId;
    nonce: number;
    focusOnly?: boolean;
  } | null>(null);
  const [airShowNonce, setAirShowNonce] = useState(0);
  const [stopAirShowNonce, setStopAirShowNonce] = useState(0);
  const [airShowActive, setAirShowActive] = useState(false);
  const [launchState, setLaunchState] = useState<FleetLaunchState | null>(null);
  const [activeTabId, setActiveTabId] = useState<FleetTabId | null>(null);
  const [viewsMenuOpen, setViewsMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const userManuallyMutedRef = useRef(false);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [motionPaused, setMotionPaused] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });
  const [liteGraphics, setLiteGraphics] = useState<boolean>(() => {
    try {
      return localStorage.getItem('fleet_lite_gfx') === '1';
    } catch {
      return false;
    }
  });
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('day');
  const [commandOpen, setCommandOpen] = useState(false);
  const [indexOpen, setIndexOpen] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactTopic, setContactTopic] = useState<string | undefined>(undefined);
  const [contactMessage, setContactMessage] = useState<string | undefined>(undefined);
  const [toast, setToast] = useState<string | null>(null);
  const [visitedIds, setVisitedIds] = useState<Set<FleetTabId>>(() => {
    try {
      const saved = localStorage.getItem('fleet_visited_tabs');
      if (saved) {
        const arr = JSON.parse(saved) as string[];
        return new Set(arr.filter((x): x is FleetTabId => VALID_TABS.has(x as FleetTabId)));
      }
    } catch {
      // ignore storage errors
    }
    return new Set<FleetTabId>();
  });

  const markVisited = useCallback((tabId: FleetTabId) => {
    setVisitedIds((prev) => {
      if (prev.has(tabId)) return prev;
      const next = new Set(prev);
      next.add(tabId);
      try {
        localStorage.setItem('fleet_visited_tabs', JSON.stringify([...next]));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const handleResetProgress = useCallback(() => {
    setVisitedIds(new Set());
    try {
      localStorage.removeItem('fleet_visited_tabs');
    } catch {
      // ignore storage errors
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  const triggerTabLaunch = useCallback(
    (tabId: FleetTabId) => {
      setCameraPreset((prev) =>
        prev === 'jetPilot' || prev === 'heloPilot' || prev === 'carrierCaptain' ? 'overview' : prev,
      );
      markVisited(tabId);
      setActiveTabId(tabId);
      setLaunchRequest((prev) => ({ tabId, nonce: (prev?.nonce ?? 0) + 1, focusOnly: false }));
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#tab=${tabId}`);
      }
    },
    [markVisited],
  );

  const handleSwitchSection = useCallback(
    (tabId: FleetTabId) => {
      setCameraPreset((prev) =>
        prev === 'jetPilot' || prev === 'heloPilot' || prev === 'carrierCaptain' ? 'overview' : prev,
      );
      markVisited(tabId);
      setActiveTabId(tabId);
      setLaunchRequest((prev) => ({ tabId, nonce: (prev?.nonce ?? 0) + 1, focusOnly: true }));
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#tab=${tabId}`);
      }
    },
    [markVisited],
  );

  const handleOpenDirect = useCallback(
    (tabId: FleetTabId) => {
      setCameraPreset((prev) =>
        prev === 'jetPilot' || prev === 'heloPilot' || prev === 'carrierCaptain' ? 'overview' : prev,
      );
      markVisited(tabId);
      setActiveTabId(tabId);
      setLaunchRequest((prev) => ({ tabId, nonce: (prev?.nonce ?? 0) + 1, focusOnly: true }));
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#tab=${tabId}`);
      }
    },
    [markVisited],
  );

  const handleTriggerDemo = useCallback(() => {
    setMoreMenuOpen(false);
    setViewsMenuOpen(false);
    setActiveTabId(null);
    setCameraPreset('overview');
    setMotionPaused(false);
    setAirShowActive(true);
    setAirShowNonce((n) => n + 1);
  }, []);

  const handleStopAirShow = useCallback(() => {
    setStopAirShowNonce((n) => n + 1);
    setAirShowActive(false);
  }, []);

  const handleToggleMotion = useCallback(() => {
    setMotionPaused((prev) => {
      const next = !prev;
      showToast(next ? '3D motion paused (orbit still works)' : '3D motion resumed');
      return next;
    });
  }, [showToast]);

  const handleToggleLiteGfx = useCallback(() => {
    setLiteGraphics((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('fleet_lite_gfx', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      showToast(next ? 'Fast graphics mode enabled' : 'Standard graphics mode enabled');
      return next;
    });
  }, [showToast]);

  const handleOpenTabReady = useCallback(
    (tabId: FleetTabId) => {
      markVisited(tabId);
      setActiveTabId((prev) => prev ?? tabId);
    },
    [markVisited],
  );

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      userManuallyMutedRef.current = !next;
      return next;
    });
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPresetId) => {
    const isFpv = preset === 'jetPilot' || preset === 'heloPilot' || preset === 'carrierCaptain';
    if (isFpv && !userManuallyMutedRef.current) {
      setAudioEnabled(true);
      syncFpvAudioState(preset, true);
    }
    setCameraPreset(preset);
    setCameraNonce((n) => n + 1);
  }, []);

  const handleOpenContact = useCallback((topic?: string, message?: string) => {
    setContactTopic(topic);
    setContactMessage(message);
    setContactOpen(true);
  }, []);

  const handleJumpToStop = useCallback(
    (stopId: string) => {
      const candidate = stopId as FleetTabId;
      triggerTabLaunch(VALID_TABS.has(candidate) ? candidate : 'summary');
    },
    [triggerTabLaunch],
  );

  const handleCopyShareLink = useCallback(() => {
    const base = window.location.href.split('#')[0];
    const url = activeTabId ? `${base}#tab=${activeTabId}` : base;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    showToast(activeTabId ? 'Direct section link copied' : 'Portfolio link copied');
  }, [activeTabId, showToast]);

  useEffect(() => {
    const hash = window.location.hash;
    const raw = hash.startsWith('#tab=')
      ? decodeURIComponent(hash.replace('#tab=', ''))
      : hash.startsWith('#stop=')
      ? decodeURIComponent(hash.replace('#stop=', ''))
      : '';
    if (raw && VALID_TABS.has(raw as FleetTabId)) {
      const t = window.setTimeout(() => setActiveTabId(raw as FleetTabId), 180);
      return () => window.clearTimeout(t);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const inField =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
      } else if (inField) {
        return;
      } else if (e.key.toLowerCase() === 'h') {
        setViewsMenuOpen((open) => !open);
      } else if (e.key.toLowerCase() === 'g') {
        setIndexOpen((open) => !open);
      } else if (e.key.toLowerCase() === 'l') {
        setShowLabels((v) => !v);
      } else if (e.key === 'Escape' && (viewsMenuOpen || moreMenuOpen)) {
        setViewsMenuOpen(false);
        setMoreMenuOpen(false);
      } else if (e.key === 'Escape' && !activeTabId && !commandOpen && !indexOpen && !resumeOpen && !contactOpen) {
        setViewsMenuOpen(false);
        handleSelectCamera('overview');
      } else if (e.key === '1') {
        handleSelectCamera('overview');
      } else if (e.key === '2') {
        handleSelectCamera('carrier');
      } else if (e.key === '3') {
        handleSelectCamera('destroyer');
      } else if (e.key === '4') {
        handleSelectCamera('cruiser');
      } else if (e.key === '5') {
        handleSelectCamera('supply');
      } else if (e.key === '6') {
        handleSelectCamera('submarine');
      } else if (e.key === '7') {
        handleSelectCamera('frigate1');
      } else if (e.key === '8') {
        handleSelectCamera('frigate2');
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMotion();
      } else if (e.code === 'Space' && !activeTabId && !commandOpen && !indexOpen && !resumeOpen && !contactOpen) {
        e.preventDefault();
        handleToggleMotion();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTabId, commandOpen, indexOpen, resumeOpen, contactOpen, viewsMenuOpen, moreMenuOpen, handleSelectCamera, handleToggleMotion]);

  const handleCycleTimeOfDay = useCallback(() => {
    setTimeOfDay((prev) => {
      const next: TimeOfDay = prev === 'day' ? 'dusk' : prev === 'dusk' ? 'night' : 'day';
      showToast(next === 'day' ? 'Daylight mode' : next === 'dusk' ? 'Golden hour dusk' : 'Night ops lighting');
      return next;
    });
  }, [showToast]);

  const handleRadarSelect = useCallback(
    (preset: CameraPresetId, tabId?: FleetTabId) => {
      if (tabId) {
        handleSelectCamera(preset);
        handleOpenDirect(tabId);
      } else {
        setActiveTabId(null);
        handleSelectCamera(preset);
      }
    },
    [handleSelectCamera, handleOpenDirect],
  );

  const activeFpvMode: FpvMode =
    cameraPreset === 'jetPilot' || cameraPreset === 'heloPilot' || cameraPreset === 'carrierCaptain'
      ? cameraPreset
      : 'none';

  const [showGestureHint, setShowGestureHint] = useState(true);

  useEffect(() => {
    const dismiss = () => setShowGestureHint(false);
    const timer = window.setTimeout(dismiss, 3200);
    window.addEventListener('pointerdown', dismiss, { once: true, passive: true });
    window.addEventListener('touchstart', dismiss, { once: true, passive: true });
    window.addEventListener('wheel', dismiss, { once: true, passive: true });
    window.addEventListener('keydown', dismiss, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('touchstart', dismiss);
      window.removeEventListener('wheel', dismiss);
      window.removeEventListener('keydown', dismiss);
    };
  }, []);

  const isDarkUi = timeOfDay !== 'day';
  const glassSurface =
    timeOfDay === 'night'
      ? 'max-md:bg-slate-950/92 md:bg-slate-950/78 border-sky-400/25 text-slate-100'
      : timeOfDay === 'dusk'
        ? 'max-md:bg-slate-900/90 md:bg-slate-900/72 border-amber-200/25 text-slate-100'
        : 'max-md:bg-white/95 md:bg-white/90 border-white/75 text-slate-900';
  const glassBtnHover = isDarkUi ? 'hover:bg-slate-900/92' : 'hover:bg-white';
  const mutedText = isDarkUi ? 'text-slate-300' : 'text-slate-500';
  const handleBrandReset = useCallback(() => {
    setActiveTabId(null);
    setViewsMenuOpen(false);
    setMoreMenuOpen(false);
    setIndexOpen(false);
    setCommandOpen(false);
    setResumeOpen(false);
    setContactOpen(false);
    handleSelectCamera('overview');
  }, [handleSelectCamera]);

  return (
    <div
      className={`relative w-screen h-[100dvh] overflow-hidden select-none transition-colors duration-500 ${
        timeOfDay === 'night'
          ? 'bg-[#081321] text-slate-100'
          : timeOfDay === 'dusk'
            ? 'bg-[#2c3552] text-slate-100'
            : 'bg-[#1A6894] text-slate-900'
      }`}
    >
      {/* Full-Viewport 3D Aircraft Carrier Strike Group */}
      <CarrierScene
        cameraPreset={cameraPreset}
        cameraRequestNonce={cameraNonce}
        launchRequest={launchRequest}
        airShowNonce={airShowNonce}
        stopAirShowNonce={stopAirShowNonce}
        activeTabId={activeTabId}
        audioEnabled={audioEnabled}
        showLabels={showLabels}
        suppressPins={moreMenuOpen || viewsMenuOpen || indexOpen || commandOpen || resumeOpen || contactOpen}
        motionPaused={motionPaused}
        liteGraphics={liteGraphics}
        timeOfDay={timeOfDay}
        onAirShowChange={setAirShowActive}
        onTabClick={triggerTabLaunch}
        onLaunchStateChange={setLaunchState}
        onOpenTabReady={handleOpenTabReady}
        telemetryRef={telemetryRef}
      />

      {/* Lazy-Mounted First-Person Cockpit / Bridge HUD (only mounted when FPV view is active) */}
      {activeFpvMode !== 'none' && (
        <CockpitHud
          mode={activeFpvMode}
          telemetryRef={telemetryRef}
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
          onExit={() => handleSelectCamera('overview')}
        />
      )}

      {/* Crisp Glassmorphic Top Bar (auto-adapts contrast across Day, Dusk & Night) */}
      <header className="no-print pointer-events-none absolute top-0 inset-x-0 z-20 pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] pt-[max(0.6rem,env(safe-area-inset-top))] lg:p-4 flex items-center justify-between gap-2 max-w-full">
        <button
          type="button"
          onClick={handleBrandReset}
          aria-label="Reset camera to Overview and close open panels"
          title="Return to default Overview"
          className={`pointer-events-auto text-left rounded-xl max-md:backdrop-blur-none md:backdrop-blur-md border px-2.5 sm:px-3 h-9 md:h-auto md:min-h-[44px] lg:min-h-0 lg:px-3.5 lg:py-2 flex flex-col justify-center shadow-md min-w-0 max-w-[40vw] sm:max-w-[48vw] lg:max-w-none transition-colors cursor-pointer ${glassSurface} ${glassBtnHover}`}
        >
          <h1 className="font-display text-xs sm:text-sm lg:text-[15px] font-semibold truncate leading-tight">
            <span className="sm:hidden">Aare Adegboyega</span>
            <span className="hidden sm:inline">{PROFILE.name}</span>
          </h1>
          <p className={`hidden lg:block text-[11px] truncate mt-0.5 ${mutedText}`}>
            {PROFILE.role}
          </p>
        </button>

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIndexOpen(true)}
            aria-label="Open quick portfolio directory"
            title="All 12 Sections (G)"
            className={`inline-flex items-center justify-center gap-1.5 h-9 w-9 md:h-11 md:w-11 lg:h-9 lg:w-auto lg:px-3 rounded-xl max-md:backdrop-blur-none md:backdrop-blur-md border text-xs font-semibold shadow-md transition-colors ${glassSurface} ${glassBtnHover}`}
          >
            <LayoutGrid className={`w-4 h-4 lg:w-3.5 lg:h-3.5 shrink-0 ${isDarkUi ? 'text-sky-400' : 'text-[#0284C7]'}`} />
            <span className="hidden lg:inline">Index</span>
            {visitedIds.size > 0 && (
              <span className={`hidden xl:inline font-mono text-[10px] ${isDarkUi ? 'text-slate-400' : 'text-slate-400'}`}>
                {visitedIds.size}/12
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Search portfolio"
            className={`inline-flex items-center justify-center gap-1.5 h-9 w-9 md:h-11 md:w-11 lg:h-9 lg:w-auto lg:px-3 rounded-xl max-md:backdrop-blur-none md:backdrop-blur-md border text-xs font-medium shadow-md transition-colors ${glassSurface} ${glassBtnHover}`}
          >
            <Search className="w-4 h-4 lg:w-3.5 lg:h-3.5 shrink-0" />
            <span className={`hidden lg:inline font-mono text-[11px] ${mutedText}`}>⌘K</span>
          </button>

          <button
            type="button"
            onClick={() => setResumeOpen(true)}
            aria-label="View CV"
            className={`inline-flex items-center justify-center gap-1.5 h-9 w-9 md:h-11 md:w-11 lg:h-9 lg:w-auto lg:px-3.5 rounded-xl max-md:backdrop-blur-none md:backdrop-blur-md border text-xs font-semibold shadow-md transition-colors ${glassSurface} ${glassBtnHover}`}
          >
            <FileText className={`w-4 h-4 lg:w-3.5 lg:h-3.5 ${isDarkUi ? 'text-sky-400' : 'text-[#0284C7]'}`} />
            <span className="hidden lg:inline">CV</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenContact()}
            aria-label="Contact Aare"
            className="inline-flex items-center justify-center gap-1.5 h-9 min-w-[36px] md:h-11 md:min-w-[44px] px-2.5 md:px-3 lg:h-9 lg:min-w-0 lg:px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold shadow-md transition-colors"
          >
            <Mail className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
            <span className="hidden lg:inline">Contact</span>
          </button>
        </div>
      </header>

      {/* Live Launch Callout Banner (suppressed during unobstructed Air Show cinema stage) */}
      {launchState && launchState.phase !== 'parked' && !activeTabId && !airShowActive && (
        <div className="no-print pointer-events-none absolute top-[58px] lg:top-4 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-1.25rem)] max-w-sm flex justify-center">
          <div className={`pointer-events-auto inline-flex items-center gap-2.5 rounded-xl max-md:backdrop-blur-none md:backdrop-blur-md border px-3.5 py-2 shadow-lg transition-colors ${glassSurface}`}>
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: launchState.accentHex }}
            />
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-bold tracking-wide whitespace-nowrap">
                {ACTION_LABEL[launchState.action]} {launchState.code} · {launchState.callsign}
              </div>
              <div className={`text-[11px] truncate ${mutedText}`}>
                {getPhaseLabel(launchState.action, launchState.phase)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTabId(launchState.tabId)}
              className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                isDarkUi
                  ? 'bg-sky-400/20 hover:bg-sky-400/30 text-sky-200'
                  : 'bg-[#0284C7]/12 hover:bg-[#0284C7]/20 text-[#0284C7]'
              }`}
            >
              Open now
            </button>
          </div>
        </div>
      )}

      {/* Auto-Dismissing First-Time Gesture Hint Pill */}
      {!activeTabId && !airShowActive && activeFpvMode === 'none' && !indexOpen && !commandOpen && !resumeOpen && !contactOpen && (
        <div
          aria-hidden={!showGestureHint}
          className={`no-print pointer-events-none fixed bottom-[122px] lg:bottom-[110px] left-1/2 -translate-x-1/2 z-20 transition-opacity duration-500 ${
            showGestureHint ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div
            className={`px-3 py-1 rounded-full max-md:backdrop-blur-none md:backdrop-blur-md border text-[10.5px] font-medium whitespace-nowrap shadow-sm ${
              isDarkUi
                ? 'max-md:bg-slate-950/85 md:bg-slate-950/68 border-white/15 text-slate-100'
                : 'max-md:bg-slate-900/82 md:bg-slate-900/60 border-white/25 text-white'
            }`}
          >
            Drag to orbit · Tap a ship
          </div>
        </div>
      )}

      {/* Minimal Floating Stop Air Show Pill (replaces dock clutter during 18s show) */}
      {airShowActive && (
        <div className="no-print pointer-events-none fixed bottom-0 pb-[max(1rem,env(safe-area-inset-bottom))] lg:bottom-5 lg:pb-0 left-1/2 -translate-x-1/2 z-30 flex justify-center">
          <button
            type="button"
            onClick={handleStopAirShow}
            aria-label="Stop Air Show"
            className={`pointer-events-auto inline-flex items-center gap-2 h-10 px-4 rounded-full backdrop-blur-md border text-[12px] font-semibold tracking-tight shadow-[0_12px_32px_rgba(15,23,42,0.28)] active:scale-95 transition-all duration-150 cursor-pointer whitespace-nowrap ${
              isDarkUi
                ? 'bg-slate-950/78 border-white/20 text-white hover:bg-slate-900/90'
                : 'bg-slate-900/82 border-white/30 text-white hover:bg-slate-900/95'
            }`}
          >
            <Square className="w-3 h-3 fill-current shrink-0 text-amber-400" />
            <span>Stop Air Show</span>
          </button>
        </div>
      )}

      {/* Cohesive Adaptive Frosted-Glass Bottom Dock — Zero horizontal overflow on mobile */}
      <div
        className={`no-print pointer-events-none fixed bottom-0 pb-[max(0.95rem,calc(env(safe-area-inset-bottom)+0.6rem))] lg:bottom-4 lg:pb-0 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2.5 sm:gap-3 w-max max-w-[calc(100vw-16px)] transition-transform duration-150 ${
          activeFpvMode !== 'none' ? 'scale-[0.88] origin-bottom opacity-95 pb-[max(0.8rem,calc(env(safe-area-inset-bottom)+0.45rem))] lg:bottom-3 gap-2.5 sm:gap-3' : ''
        } ${
          airShowActive ? 'hidden' : activeTabId ? 'hidden lg:flex' : 'flex'
        }`}
      >
        {/* Compact Utility Strip Popover (Pause, FX, Reset Camera) */}
        {viewsMenuOpen && (
          <div
            className={`pointer-events-auto rounded-full backdrop-blur-md border shadow-[0_14px_38px_rgba(15,23,42,0.18)] p-1 flex items-center gap-1 max-w-[calc(100vw-24px)] transition-colors ${
              isDarkUi
                ? 'bg-[rgba(15,23,42,0.84)] border-white/15 text-slate-100'
                : 'bg-[rgba(255,255,255,0.86)] border-[rgba(255,255,255,0.65)] text-slate-900'
            }`}
          >
            <button
              type="button"
              onClick={handleToggleMotion}
              className={`inline-flex items-center justify-center gap-1.5 h-9 lg:h-8 px-3 rounded-full text-[11.5px] font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-all duration-150 ${
                motionPaused
                  ? isDarkUi
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'bg-[#0F172A] text-white shadow-sm'
                  : isDarkUi
                    ? 'text-slate-200 hover:bg-white/12'
                    : 'text-slate-700 hover:bg-slate-900/[0.06] hover:text-slate-950'
              }`}
            >
              {motionPaused ? <Play className="w-3 h-3 shrink-0" /> : <Pause className="w-3 h-3 shrink-0" />}
              <span>{motionPaused ? 'Resume' : 'Pause'}</span>
            </button>
            <button
              type="button"
              onClick={handleToggleLiteGfx}
              className={`inline-flex items-center justify-center gap-1.5 h-9 lg:h-8 px-3 rounded-full text-[11.5px] font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-all duration-150 ${
                liteGraphics
                  ? isDarkUi
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'bg-[#0F172A] text-white shadow-sm'
                  : isDarkUi
                    ? 'text-slate-200 hover:bg-white/12'
                    : 'text-slate-700 hover:bg-slate-900/[0.06] hover:text-slate-950'
              }`}
            >
              <Gauge className="w-3 h-3 shrink-0" />
              <span>{liteGraphics ? 'Fast Mode' : 'Full FX'}</span>
            </button>
            <span
              aria-hidden="true"
              className={`mx-0.5 h-4 w-px shrink-0 ${isDarkUi ? 'bg-white/15' : 'bg-slate-900/12'}`}
            />
            <button
              type="button"
              onClick={() => {
                handleSelectCamera('overview');
                setViewsMenuOpen(false);
              }}
              className={`inline-flex items-center justify-center gap-1.5 h-9 lg:h-8 px-3 rounded-full text-[11.5px] font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-all duration-150 ${
                isDarkUi
                  ? 'text-slate-200 hover:bg-white/12 hover:text-white'
                  : 'text-slate-700 hover:bg-slate-900/[0.06] hover:text-slate-950'
              }`}
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span>Reset Camera</span>
            </button>
          </div>
        )}

        {/* Mobile Secondary Controls Popover (Air Show, Lighting, Audio) */}
        {moreMenuOpen && (
          <div
            className={`md:hidden pointer-events-auto rounded-2xl backdrop-blur-md border shadow-[0_14px_38px_rgba(15,23,42,0.18)] p-1.5 flex items-center gap-1 max-w-[calc(100vw-24px)] transition-colors ${
              isDarkUi
                ? 'bg-[rgba(15,23,42,0.84)] border-white/15 text-slate-100'
                : 'bg-[rgba(255,255,255,0.86)] border-[rgba(255,255,255,0.65)] text-slate-900'
            }`}
          >

            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                handleTriggerDemo();
              }}
              aria-label="Launch Air Show"
              className={`flex items-center gap-2 px-3 h-10 rounded-xl text-[12px] font-semibold active:scale-95 transition-all duration-150 ${
                isDarkUi
                  ? 'text-slate-200 hover:bg-white/10'
                  : 'text-slate-700 hover:bg-slate-900/[0.06]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Air Show</span>
            </button>

            <button
              type="button"
              onClick={handleCycleTimeOfDay}
              aria-label={`Switch lighting (current: ${timeOfDay})`}
              className={`flex items-center gap-2 px-3 h-10 rounded-xl text-[12px] font-semibold active:scale-95 transition-all duration-150 ${
                isDarkUi
                  ? 'text-slate-200 hover:bg-white/10'
                  : 'text-slate-700 hover:bg-slate-900/[0.06]'
              }`}
            >
              {timeOfDay === 'day' ? (
                <Sun className="w-3.5 h-3.5 shrink-0" />
              ) : timeOfDay === 'dusk' ? (
                <Sunset className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Moon className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="capitalize">{timeOfDay}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleAudio}
              aria-pressed={audioEnabled}
              aria-label={audioEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
              className={`flex items-center gap-2 px-3 h-10 rounded-xl text-[12px] font-semibold active:scale-95 transition-all duration-150 ${
                audioEnabled
                  ? isDarkUi
                    ? 'bg-white text-[#0F172A]'
                    : 'bg-[#0F172A] text-white'
                  : isDarkUi
                    ? 'text-slate-200 hover:bg-white/10'
                    : 'text-slate-700 hover:bg-slate-900/[0.06]'
              }`}
            >
              {audioEnabled ? <Volume2 className="w-3.5 h-3.5 shrink-0" /> : <VolumeX className="w-3.5 h-3.5 shrink-0" />}
              <span>{audioEnabled ? 'Sound On' : 'Muted'}</span>
            </button>
          </div>
        )}

        {/* Dedicated Standalone First-Person Pill Row directly above the Bottom Dock */}
        <div
          role="group"
          aria-label="First-person views"
          className={`pointer-events-auto rounded-full backdrop-blur-md border shadow-[0_8px_24px_rgba(15,23,42,0.14)] px-1 py-1 flex items-center gap-1 max-w-[calc(100vw-24px)] transition-colors ${
            isDarkUi
              ? 'bg-[rgba(15,23,42,0.68)] border-white/15 text-slate-100 shadow-[0_8px_24px_rgba(2,6,23,0.38)]'
              : 'bg-[rgba(255,255,255,0.70)] border-[rgba(255,255,255,0.5)] text-slate-800'
          }`}
        >
          {(['jetPilot', 'heloPilot', 'carrierCaptain'] as const).map((fpvId) => {
            const active = activeFpvMode === fpvId;
            return (
              <button
                key={fpvId}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setViewsMenuOpen(false);
                  setMoreMenuOpen(false);
                  setActiveTabId(null);
                  handleSelectCamera(active ? 'overview' : fpvId);
                }}
                className={`inline-flex items-center justify-center h-8 lg:h-7 px-2.5 sm:px-3 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-all duration-150 ${
                  active
                    ? isDarkUi
                      ? 'bg-emerald-400 text-slate-950 shadow-sm'
                      : 'bg-[#0F172A] text-white shadow-sm'
                    : isDarkUi
                      ? 'text-slate-200 hover:bg-white/12 hover:text-white'
                      : 'text-slate-700 hover:bg-slate-900/[0.06] hover:text-slate-950'
                }`}
              >
                {CAMERA_PRESETS[fpvId].label}
              </button>
            );
          })}
          {activeFpvMode !== 'none' && (
            <button
              type="button"
              onClick={() => handleSelectCamera('overview')}
              aria-label="Exit first-person view"
              title="Exit cabin view"
              className={`inline-flex items-center justify-center h-8 w-8 lg:h-7 lg:w-7 rounded-full shrink-0 active:scale-95 transition-all duration-150 ${
                isDarkUi
                  ? 'bg-white/12 text-slate-100 hover:bg-white/22'
                  : 'bg-slate-900/[0.08] text-slate-700 hover:bg-slate-900/[0.15]'
              }`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Single Refined Frosted-Glass Pill — Zero Clipping on Every Viewport */}
        <nav
          aria-label="Fleet controls"
          className={`pointer-events-auto rounded-full backdrop-blur-md border shadow-[0_10px_30px_rgba(15,23,42,0.14)] px-1 sm:px-1.5 py-1 flex items-center gap-0.5 sm:gap-1 max-w-full overflow-hidden transition-colors ${
            isDarkUi
              ? 'bg-[rgba(15,23,42,0.72)] border-white/15 text-slate-100 shadow-[0_10px_30px_rgba(2,6,23,0.42)]'
              : 'bg-[rgba(255,255,255,0.72)] border-[rgba(255,255,255,0.45)] text-slate-800'
          }`}
        >
          {/* Navigation Group */}
          <button
            type="button"
            onClick={() => {
              setActiveTabId(null);
              setViewsMenuOpen(false);
              setMoreMenuOpen(false);
              handleSelectCamera('overview');
            }}
            title="Overview (1)"
            aria-label="Overview camera"
            aria-pressed={cameraPreset === 'overview' && !viewsMenuOpen && activeFpvMode === 'none'}
            className={`inline-flex items-center justify-center gap-1.5 h-10 w-10 md:w-auto md:px-3 lg:h-9 rounded-full text-[11.5px] font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-all duration-150 ${
              cameraPreset === 'overview' && !viewsMenuOpen && activeFpvMode === 'none'
                ? isDarkUi
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'bg-[#0F172A] text-white shadow-sm'
                : isDarkUi
                  ? 'text-slate-200 hover:bg-white/10 hover:text-white'
                  : 'text-slate-700 hover:bg-slate-900/[0.06] hover:text-slate-950'
            }`}
          >
            <Compass className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" />
            <span className="hidden md:inline">Overview</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            aria-pressed={showLabels}
            aria-label={showLabels ? 'Hide fleet pins' : 'Show fleet pins'}
            title={showLabels ? 'Hide pins' : 'Show pins'}
            className={`inline-flex items-center justify-center gap-1.5 h-10 w-10 md:w-auto md:px-2.5 lg:h-9 rounded-full text-[11.5px] font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-all duration-150 ${
              showLabels
                ? isDarkUi
                  ? 'bg-white/14 text-white hover:bg-white/20'
                  : 'bg-slate-900/[0.08] text-[#0F172A] hover:bg-slate-900/[0.12]'
                : isDarkUi
                  ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                  : 'text-slate-600 hover:bg-slate-900/[0.06] hover:text-slate-950'
            }`}
          >
            {showLabels ? <Eye className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" /> : <EyeOff className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" />}
            <span className="hidden md:inline">Pins</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMoreMenuOpen(false);
              setViewsMenuOpen((v) => !v);
            }}
            aria-expanded={viewsMenuOpen}
            aria-pressed={activeFpvMode !== 'none'}
            aria-label="Camera views"
            title="Switch camera view"
            className={`inline-flex items-center justify-center gap-1.5 h-10 px-2.5 md:px-3 lg:h-9 rounded-full text-[11.5px] font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-all duration-150 ${
              viewsMenuOpen || activeFpvMode !== 'none' || cameraPreset !== 'overview'
                ? isDarkUi
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'bg-[#0F172A] text-white shadow-sm'
                : isDarkUi
                  ? 'text-slate-200 hover:bg-white/10 hover:text-white'
                  : 'text-slate-700 hover:bg-slate-900/[0.06] hover:text-slate-950'
            }`}
          >
            <Camera className={`w-4 h-4 shrink-0 ${activeFpvMode !== 'none' ? 'hidden md:hidden' : 'md:hidden'}`} />
            {activeFpvMode !== 'none' && (
              <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            )}
            <span className={activeFpvMode !== 'none' ? 'inline' : 'hidden md:inline'}>
              {cameraPreset === 'overview' ? 'Views' : CAMERA_PRESETS[cameraPreset].label}
            </span>
            <ChevronUp className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${viewsMenuOpen ? '' : 'rotate-180'}`} />
          </button>

          {/* Subtle Vertical Divider — Navigation | Environment */}
          <span
            aria-hidden="true"
            className={`mx-0.5 h-5 w-px shrink-0 ${isDarkUi ? 'bg-white/15' : 'bg-slate-900/12'}`}
          />

          {/* Mobile Expandable Controls Trigger */}
          <button
            type="button"
            onClick={() => {
              setViewsMenuOpen(false);
              setMoreMenuOpen((v) => !v);
            }}
            aria-expanded={moreMenuOpen}
            aria-label="More controls: Air Show, Lighting, and Audio"
            title="More controls"
            className={`md:hidden relative inline-flex items-center justify-center h-10 w-10 rounded-full shrink-0 active:scale-95 transition-all duration-150 ${
              moreMenuOpen
                ? isDarkUi
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'bg-[#0F172A] text-white shadow-sm'
                : isDarkUi
                  ? 'text-slate-200 hover:bg-white/10'
                  : 'text-slate-700 hover:bg-slate-900/[0.06]'
            }`}
          >
            <MoreHorizontal className="w-4 h-4" />
            {!moreMenuOpen && (audioEnabled || timeOfDay !== 'day') && (
              <span
                aria-hidden="true"
                className={`absolute top-2 right-2 w-1.5 h-1.5 rounded-full ${
                  isDarkUi ? 'bg-white' : 'bg-[#0F172A]'
                }`}
              />
            )}
          </button>

          {/* Tablet & Desktop Environment Controls */}
          <button
            type="button"
            onClick={handleCycleTimeOfDay}
            aria-label={`Switch lighting (current: ${timeOfDay})`}
            title={`Lighting: ${timeOfDay === 'day' ? 'Day' : timeOfDay === 'dusk' ? 'Dusk' : 'Night'}`}
            className={`hidden md:flex w-10 h-10 lg:w-9 lg:h-9 rounded-full items-center justify-center shrink-0 active:scale-95 transition-all duration-150 ${
              isDarkUi
                ? 'text-slate-200 hover:text-white hover:bg-white/10'
                : 'text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.06]'
            }`}
          >
            {timeOfDay === 'day' ? (
              <Sun className="w-3.5 h-3.5" />
            ) : timeOfDay === 'dusk' ? (
              <Sunset className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleAudio}
            aria-pressed={audioEnabled}
            aria-label={audioEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
            title={audioEnabled ? 'Mute audio' : 'Unmute audio'}
            className={`hidden md:flex w-10 h-10 lg:w-9 lg:h-9 rounded-full items-center justify-center shrink-0 active:scale-95 transition-all duration-150 ${
              audioEnabled
                ? isDarkUi
                  ? 'bg-white/14 text-white hover:bg-white/20'
                  : 'bg-slate-900/[0.08] text-[#0F172A] hover:bg-slate-900/[0.12]'
                : isDarkUi
                  ? 'text-slate-300 hover:text-white hover:bg-white/10'
                  : 'text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.06]'
            }`}
          >
            {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setViewsMenuOpen(false);
              handleTriggerDemo();
            }}
            title="Launch Air Show (Jet, Missile & Helo)"
            aria-label="Launch Air Show"
            className={`hidden md:flex w-10 h-10 lg:w-9 lg:h-9 rounded-full items-center justify-center shrink-0 active:scale-95 transition-all duration-150 ${
              isDarkUi
                ? 'text-slate-200 hover:text-white hover:bg-white/10'
                : 'text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.06]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
          </button>
        </nav>
      </div>

      {/* Left-Side Tactical PPI Radar Scope (desktop pinned + mobile 44px auto-collapse toggle) */}
      <RadarMinimap
        telemetryRef={telemetryRef}
        activePreset={cameraPreset}
        activeTabId={activeTabId}
        timeOfDay={timeOfDay}
        airShowActive={airShowActive}
        onSelectVessel={handleRadarSelect}
      />

      {/* Compact Floating White Briefing Card (never blocks the ships!) */}
      <DeckContentDrawer
        tabId={activeTabId}
        onClose={() => setActiveTabId(null)}
        onLaunchNext={handleSwitchSection}
        onOpenResume={() => setResumeOpen(true)}
        onOpenContact={handleOpenContact}
      />

      {/* Quick Portfolio 2D Directory Modal (Effortless Recruiter Navigation) */}
      <BriefingIndexModal
        isOpen={indexOpen}
        visitedIds={visitedIds}
        onClose={() => setIndexOpen(false)}
        onLaunchTab={triggerTabLaunch}
        onOpenDirect={handleOpenDirect}
        onOpenResume={() => setResumeOpen(true)}
        onResetProgress={handleResetProgress}
      />

      {/* Search / Command Palette */}
      <CommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        theme={NAVAL_THEME}
        activeStopId={activeTabId}
        onSelectStop={handleJumpToStop}
        onOpenIndex={() => setIndexOpen(true)}
        onOpenResume={() => setResumeOpen(true)}
        onOpenContact={() => handleOpenContact()}
        onToggleTour={handleTriggerDemo}
        onSwitchToPov={handleTriggerDemo}
        onResetView={() => handleSelectCamera('overview')}
        onCopyShareLink={handleCopyShareLink}
      />

      {/* Printable CV Modal */}
      <ResumeModal
        isOpen={resumeOpen}
        onClose={() => setResumeOpen(false)}
        onJumpToStop={handleJumpToStop}
        theme={NAVAL_THEME}
      />

      {/* Direct Contact Modal */}
      <ContactModal
        isOpen={contactOpen}
        onClose={() => setContactOpen(false)}
        theme={NAVAL_THEME}
        initialTopic={contactTopic}
        initialMessage={contactMessage}
      />

      {/* Transient Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-xl max-md:backdrop-blur-none md:backdrop-blur-md border text-xs font-medium shadow-lg whitespace-nowrap transition-colors ${glassSurface}`}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
