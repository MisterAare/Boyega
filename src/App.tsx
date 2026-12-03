import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Compass, Minus, Navigation, Plus } from 'lucide-react';
import { ContactModal } from './components/ContactModal';
import { HutDetailDrawer } from './components/HutDetailDrawer';
import { SceneControlsHandle, VillageScene } from './components/VillageScene';
import { OUTER_HUTS, PROFILE, VILLAGE_STOPS } from './data/villageData';

export function App() {
  const [activeStopId, setActiveStopId] = useState<string | null>(null);
  const [walkingTargetId, setWalkingTargetId] = useState<string | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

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
    window.addEventListener('mousedown', onOutsideClick);
    return () => window.removeEventListener('mousedown', onOutsideClick);
  }, [isMenuOpen]);

  const handleControlsReady = useCallback((handle: SceneControlsHandle) => {
    sceneControlsRef.current = handle;
  }, []);

  const handleSelectStop = useCallback((stopId: string) => {
    setHasInteracted(true);
    setIsMenuOpen(false);
    setActiveStopId(null);
    setWalkingTargetId(stopId);
    sceneControlsRef.current?.walkTo(stopId);
  }, []);

  const handleArriveStop = useCallback((stopId: string) => {
    setWalkingTargetId(null);
    setActiveStopId(stopId);
  }, []);

  const handleResetView = useCallback(() => {
    setActiveStopId(null);
    setWalkingTargetId(null);
    sceneControlsRef.current?.resetView();
  }, []);

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#6F9E2E]">
      {/* Full-Viewport 3D Sunlit Village */}
      <VillageScene
        activeStopId={activeStopId}
        walkingTargetId={walkingTargetId}
        onSelectStop={handleSelectStop}
        onArriveStop={handleArriveStop}
        onControlsReady={handleControlsReady}
      />

      {/* Top Navigation Overlay */}
      <header className="pointer-events-none fixed top-0 inset-x-0 z-20 px-2.5 sm:px-5 pt-[max(0.75rem,env(safe-area-inset-top))] flex items-center justify-between gap-2">
        {/* Brand Identity Badge */}
        <button
          type="button"
          onClick={handleResetView}
          className="pointer-events-auto inline-flex items-center gap-2 sm:gap-2.5 bg-white/95 border border-[#DCE5D5] rounded-full pl-1 pr-3 sm:pl-1.5 sm:pr-3.5 py-1 sm:py-1.5 shadow-md hover:border-[#3F7D34] transition-colors min-w-0 max-w-[54vw] sm:max-w-none"
        >
          <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#172114] text-white font-display text-[11px] sm:text-xs font-bold inline-flex items-center justify-center shrink-0">
            {PROFILE.initials}
          </span>
          <span className="text-left leading-tight min-w-0">
            <span className="block font-display text-xs sm:text-sm font-semibold text-[#172114] truncate">
              {PROFILE.name}
            </span>
            <span className="hidden md:block text-[11px] text-[#52604D] whitespace-nowrap">
              {PROFILE.role}
            </span>
          </span>
        </button>

        {/* Quick Hut Navigation Bar */}
        <div ref={menuRef} className="pointer-events-auto relative flex items-center gap-1.5 shrink-0">
          <nav
            aria-label="Village navigation"
            className="inline-flex items-center bg-white/95 border border-[#DCE5D5] rounded-full p-0.5 sm:p-1 shadow-md gap-0.5"
          >
            <button
              type="button"
              onClick={() => setIsMenuOpen((v) => !v)}
              aria-expanded={isMenuOpen}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-xs sm:text-[13px] font-medium text-[#172114] hover:bg-[#EFF5EA] transition-colors whitespace-nowrap"
            >
              <span>Huts</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${isMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            <button
              type="button"
              onClick={() => handleSelectStop('summary')}
              className={`hidden md:inline-flex items-center px-3 py-1.5 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap ${
                activeStopId === 'summary'
                  ? 'bg-[#172114] text-white'
                  : 'text-[#2D3B29] hover:bg-[#EFF5EA]'
              }`}
            >
              Summary
            </button>

            <button
              type="button"
              onClick={() => handleSelectStop('bi-experience')}
              className={`hidden md:inline-flex items-center px-3 py-1.5 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap ${
                activeStopId === 'bi-experience'
                  ? 'bg-[#172114] text-white'
                  : 'text-[#2D3B29] hover:bg-[#EFF5EA]'
              }`}
            >
              Experience
            </button>

            <button
              type="button"
              onClick={() => handleSelectStop('skills')}
              className={`hidden lg:inline-flex items-center px-3 py-1.5 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap ${
                activeStopId === 'skills'
                  ? 'bg-[#172114] text-white'
                  : 'text-[#2D3B29] hover:bg-[#EFF5EA]'
              }`}
            >
              Skills
            </button>

            <button
              type="button"
              onClick={() => handleSelectStop('contact')}
              className={`inline-flex items-center px-2.5 sm:px-3 py-1.5 rounded-full text-xs sm:text-[13px] font-medium transition-colors whitespace-nowrap ${
                activeStopId === 'contact'
                  ? 'bg-[#C86D3B] text-white'
                  : 'bg-[#EFF5EA] text-[#172114] hover:bg-[#E1ECD9]'
              }`}
            >
              Contact
            </button>
          </nav>

          {/* All Huts Dropdown Menu */}
          {isMenuOpen && (
            <div className="absolute top-full right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] max-h-[70dvh] overflow-y-auto bg-[#FAFDF8] border border-[#DCE5D5] rounded-2xl shadow-xl p-1.5 z-40">
              {OUTER_HUTS.map((hut) => {
                const isSelected = activeStopId === hut.id || walkingTargetId === hut.id;
                return (
                  <button
                    key={hut.id}
                    type="button"
                    onClick={() => handleSelectStop(hut.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-[#172114] text-white'
                        : 'text-[#172114] hover:bg-[#EFF5EA]'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full inline-flex items-center justify-center font-mono text-[10px] font-semibold shrink-0 ${
                        isSelected ? 'bg-[#63A346] text-white' : 'bg-[#E5ECE0] text-[#172114]'
                      }`}
                    >
                      {hut.code}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium truncate">{hut.title}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {/* Bottom-Left Camera Zoom & Reset Controls */}
      <div
        className={`fixed z-20 left-2.5 sm:left-5 bottom-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col gap-1.5 transition-opacity ${
          activeStop ? 'hidden sm:flex' : 'flex'
        }`}
      >
        <button
          type="button"
          onClick={() => sceneControlsRef.current?.zoomIn()}
          aria-label="Zoom in"
          className="w-9 h-9 rounded-full bg-white/95 border border-[#DCE5D5] shadow-md flex items-center justify-center text-[#172114] hover:bg-[#EFF5EA] transition-colors"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => sceneControlsRef.current?.zoomOut()}
          aria-label="Zoom out"
          className="w-9 h-9 rounded-full bg-white/95 border border-[#DCE5D5] shadow-md flex items-center justify-center text-[#172114] hover:bg-[#EFF5EA] transition-colors"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleResetView}
          aria-label="Reset camera view"
          title="Reset camera view"
          className="w-9 h-9 rounded-full bg-white/95 border border-[#DCE5D5] shadow-md flex items-center justify-center text-[#172114] hover:bg-[#EFF5EA] transition-colors"
        >
          <Compass className="w-4 h-4" />
        </button>
      </div>

      {/* Riding Status Toast or First-Time Prompt (never overlaps bottom-left zoom controls) */}
      {walkingStop ? (
        <div className="fixed z-20 bottom-[max(0.85rem,env(safe-area-inset-bottom))] left-14 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:max-w-md bg-[#172114] text-white rounded-full pl-3 pr-2 py-1.5 shadow-xl flex items-center justify-between sm:justify-start gap-2 text-xs sm:text-sm">
          <span className="inline-flex items-center gap-2 min-w-0">
            <Navigation className="w-3.5 h-3.5 text-[#8ED666] shrink-0" />
            <span className="truncate">Riding to {walkingStop.title}...</span>
          </span>
          <button
            type="button"
            onClick={() => handleArriveStop(walkingStop.id)}
            className="px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-medium transition-colors shrink-0"
          >
            Open
          </button>
        </div>
      ) : (
        !hasInteracted &&
        !activeStop && (
          <div className="pointer-events-none fixed z-20 bottom-[max(0.85rem,env(safe-area-inset-bottom))] left-14 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 bg-white/95 border border-[#DCE5D5] text-[#172114] rounded-full px-3.5 sm:px-4 py-1.5 shadow-md text-[11px] sm:text-xs font-medium text-center leading-snug">
            <span className="sm:hidden">Tap any hut to ride there · Drag to pan</span>
            <span className="hidden sm:inline whitespace-nowrap">
              Click any hut to ride there · Drag to pan · Scroll to zoom
            </span>
          </div>
        )
      )}

      {/* Slide-Over Detail Drawer upon Arrival */}
      <HutDetailDrawer
        stop={activeStop}
        onClose={() => {
          setActiveStopId(null);
          sceneControlsRef.current?.returnToStable();
        }}
        onWalkToStop={handleSelectStop}
        onOpenContactModal={() => setIsContactOpen(true)}
      />

      {/* Direct Message Modal */}
      <ContactModal isOpen={isContactOpen} onClose={() => setIsContactOpen(false)} />
    </div>
  );
}

export default App;
