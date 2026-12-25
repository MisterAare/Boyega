import { useCallback, useEffect, useState } from 'react';
import {
  ChevronUp,
  Compass,
  FileText,
  Gauge,
  LayoutGrid,
  Mail,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BriefingIndexModal } from './components/BriefingIndexModal';
import { CarrierScene } from './components/CarrierScene';
import { CommandPalette } from './components/CommandPalette';
import { ContactModal } from './components/ContactModal';
import { DeckContentDrawer } from './components/DeckContentDrawer';
import { ResumeModal } from './components/ResumeModal';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  FLEET_TABS,
  FleetLaunchState,
  FleetTabId,
  LaunchActionKind,
  LaunchPhase,
} from './data/fleetData';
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
  const [launchRequest, setLaunchRequest] = useState<{ tabId: FleetTabId; nonce: number } | null>(null);
  const [airShowNonce, setAirShowNonce] = useState(0);
  const [launchState, setLaunchState] = useState<FleetLaunchState | null>(null);
  const [activeTabId, setActiveTabId] = useState<FleetTabId | null>(null);
  const [viewsMenuOpen, setViewsMenuOpen] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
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
      markVisited(tabId);
      setActiveTabId(null);
      setLaunchRequest((prev) => ({ tabId, nonce: (prev?.nonce ?? 0) + 1 }));
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#tab=${tabId}`);
      }
    },
    [markVisited],
  );

  const handleOpenDirect = useCallback(
    (tabId: FleetTabId) => {
      markVisited(tabId);
      setActiveTabId(tabId);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#tab=${tabId}`);
      }
    },
    [markVisited],
  );

  const handleTriggerDemo = useCallback(() => {
    setActiveTabId(null);
    setMotionPaused(false);
    setAirShowNonce((n) => n + 1);
    showToast('Strike Group demo: Jet, Missile & Helo launched');
  }, [showToast]);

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
      setActiveTabId(tabId);
    },
    [markVisited],
  );

  const handleSelectCamera = useCallback((preset: CameraPresetId) => {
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
        handleTriggerDemo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTabId, commandOpen, indexOpen, resumeOpen, contactOpen, handleSelectCamera, handleTriggerDemo, handleToggleMotion]);

  const cameraOrder: CameraPresetId[] = ['overview', 'carrier', 'destroyer', 'cruiser', 'supply', 'submarine', 'frigate1', 'frigate2'];

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#1A6894] text-slate-900 select-none">
      {/* Full-Viewport 3D Aircraft Carrier Strike Group */}
      <CarrierScene
        cameraPreset={cameraPreset}
        cameraRequestNonce={cameraNonce}
        launchRequest={launchRequest}
        airShowNonce={airShowNonce}
        activeTabId={activeTabId}
        audioEnabled={audioEnabled}
        motionPaused={motionPaused}
        liteGraphics={liteGraphics}
        onTabClick={triggerTabLaunch}
        onLaunchStateChange={setLaunchState}
        onOpenTabReady={handleOpenTabReady}
      />

      {/* Crisp White Top Bar */}
      <header className="no-print pointer-events-none absolute top-0 inset-x-0 z-20 px-2.5 pt-[max(0.6rem,env(safe-area-inset-top))] sm:p-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setActiveTabId(null);
            setViewsMenuOpen(false);
            handleSelectCamera('overview');
          }}
          title="Return to default Overview"
          className="pointer-events-auto text-left rounded-xl bg-white/95 hover:bg-slate-50 border border-slate-200 px-3 py-1.5 sm:px-3.5 sm:py-2 shadow-md min-w-0 max-w-[62vw] sm:max-w-none transition-colors cursor-pointer"
        >
          <h1 className="font-display text-xs sm:text-[15px] font-semibold text-slate-900 truncate">
            <span className="sm:hidden">Aare Adegboyega</span>
            <span className="hidden sm:inline">{PROFILE.name}</span>
          </h1>
          <p className="hidden sm:block text-[11px] text-slate-500 truncate mt-0.5">
            {PROFILE.role}
          </p>
        </button>

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIndexOpen(true)}
            aria-label="Open quick portfolio directory"
            title="All 12 Sections (G)"
            className="inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:w-auto sm:px-3 rounded-xl bg-white/95 hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold shadow-md transition-colors"
          >
            <LayoutGrid className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#0284C7] shrink-0" />
            <span className="hidden sm:inline">Index</span>
            {visitedIds.size > 0 && (
              <span className="hidden md:inline font-mono text-[10px] text-slate-400">
                {visitedIds.size}/12
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Search portfolio"
            className="inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:w-auto sm:px-3 rounded-xl bg-white/95 hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium shadow-md transition-colors"
          >
            <Search className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline font-mono text-[11px] text-slate-500">⌘K</span>
          </button>

          <button
            type="button"
            onClick={() => setResumeOpen(true)}
            aria-label="View CV"
            className="inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:w-auto sm:px-3.5 rounded-xl bg-white/95 hover:bg-slate-50 border border-slate-200 text-slate-900 text-xs font-semibold shadow-md transition-colors"
          >
            <FileText className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#0284C7]" />
            <span className="hidden sm:inline">CV</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenContact()}
            aria-label="Contact Aare"
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3 sm:px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold shadow-md transition-colors"
          >
            <Mail className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">Contact</span>
          </button>
        </div>
      </header>

      {/* Crisp White Live Launch Callout Banner */}
      {launchState && launchState.phase !== 'parked' && !activeTabId && (
        <div className="no-print pointer-events-none absolute top-[58px] sm:top-4 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-1.25rem)] max-w-sm flex justify-center">
          <div className="pointer-events-auto inline-flex items-center gap-2.5 rounded-xl bg-white/95 border border-slate-200 px-3.5 py-2 shadow-lg">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: launchState.accentHex }}
            />
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-bold tracking-wide text-slate-900 whitespace-nowrap">
                {ACTION_LABEL[launchState.action]} {launchState.code} · {launchState.callsign}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {getPhaseLabel(launchState.action, launchState.phase)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTabId(launchState.tabId)}
              className="min-h-[30px] px-2.5 rounded-lg bg-[#0284C7]/12 hover:bg-[#0284C7]/20 text-[11px] font-semibold text-[#0284C7] whitespace-nowrap"
            >
              Open now
            </button>
          </div>
        </div>
      )}

      {/* Minimal Crisp White Floating Bottom Pill (Zero overflow on mobile!) */}
      <div
        className={`no-print pointer-events-none fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pb-[env(safe-area-inset-bottom)] ${
          activeTabId ? 'hidden sm:flex' : 'flex'
        }`}
      >
        {/* Clean Popover Camera Switcher Menu */}
        {viewsMenuOpen && (
          <div className="pointer-events-auto rounded-2xl bg-white/98 border border-slate-200 shadow-2xl p-1.5 grid grid-cols-2 gap-1 min-w-[232px]">
            {cameraOrder.map((presetId, idx) => {
              const active = cameraPreset === presetId;
              return (
                <button
                  key={presetId}
                  type="button"
                  onClick={() => {
                    handleSelectCamera(presetId);
                    setViewsMenuOpen(false);
                  }}
                  className={`flex items-center justify-between gap-2 px-3 min-h-[34px] rounded-xl text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{CAMERA_PRESETS[presetId].label}</span>
                  <span className={`font-mono text-[9.5px] ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                    {idx + 1}
                  </span>
                </button>
              );
            })}
            <div className="col-span-2 grid grid-cols-2 gap-1 border-t border-slate-100 pt-1.5 mt-0.5">
              <button
                type="button"
                onClick={handleToggleMotion}
                className={`flex items-center justify-center gap-1.5 min-h-[34px] rounded-xl text-[11px] font-medium transition-colors ${
                  motionPaused
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {motionPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                <span>{motionPaused ? 'Resume' : 'Pause'}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleLiteGfx}
                className={`flex items-center justify-center gap-1.5 min-h-[34px] rounded-xl text-[11px] font-medium transition-colors ${
                  liteGraphics
                    ? 'bg-[#0284C7]/12 text-[#0284C7]'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Gauge className="w-3 h-3" />
                <span>{liteGraphics ? 'Fast Mode' : 'Full FX'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                handleSelectCamera('overview');
                setViewsMenuOpen(false);
              }}
              className="col-span-2 flex items-center justify-center gap-1.5 min-h-[32px] rounded-lg border-t border-slate-100 pt-1 text-[11px] font-medium text-slate-500 hover:text-slate-900"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Camera</span>
            </button>
          </div>
        )}

        {/* Single Compact Crisp White Pill with Direct One-Click Overview Reset */}
        <div className="pointer-events-auto rounded-full bg-white/96 border border-slate-200 shadow-xl px-1.5 py-1 flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setActiveTabId(null);
              setViewsMenuOpen(false);
              handleSelectCamera('overview');
            }}
            title="Default Overview Camera (1)"
            aria-label="Reset to default Overview view"
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors ${
              cameraPreset === 'overview'
                ? 'bg-[#0284C7] text-white'
                : 'bg-sky-50 hover:bg-sky-100 text-[#0284C7]'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>Overview</span>
          </button>

          <button
            type="button"
            onClick={() => setViewsMenuOpen((v) => !v)}
            aria-expanded={viewsMenuOpen}
            aria-label="Switch camera view"
            className="inline-flex items-center gap-1.5 min-h-[34px] pl-3 pr-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold whitespace-nowrap transition-colors"
          >
            <span>{cameraPreset === 'overview' ? 'Views' : CAMERA_PRESETS[cameraPreset].label}</span>
            <ChevronUp className={`w-3.5 h-3.5 transition-transform ${viewsMenuOpen ? '' : 'rotate-180'}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              setViewsMenuOpen(false);
              handleTriggerDemo();
            }}
            title="Scramble Jet, Missile & Helicopter Air Show"
            aria-label="Launch Air Show"
            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-semibold whitespace-nowrap transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Show</span>
          </button>

          <button
            type="button"
            onClick={() => setAudioEnabled((v) => !v)}
            aria-label={audioEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Compact Floating White Briefing Card (never blocks the ships!) */}
      <DeckContentDrawer
        tabId={activeTabId}
        onClose={() => setActiveTabId(null)}
        onLaunchNext={triggerTabLaunch}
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

      {/* Transient White Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
