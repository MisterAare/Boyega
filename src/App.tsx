import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { ContactModal } from './components/ContactModal';
import { FloorBarStack } from './components/FloorBarStack';
import { SkyscraperClimber } from './components/SkyscraperClimber';
import { PROFILE, SKYSCRAPER_FLOORS } from './data/towerData';

const AUTO_STEP_MS = 1875; // 8 levels x 1.875s = 15 seconds full descent cycle

export default function App() {
  const [activeFloorId, setActiveFloorId] = useState<string>('floor-08');
  const [isFloorExpanded, setIsFloorExpanded] = useState<boolean>(true);
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(min-width: 1024px)').matches;
    }
    return true;
  });
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      const desktop = window.matchMedia('(min-width: 1024px)').matches;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      return desktop && !reducedMotion;
    }
    return false;
  });
  const [isContactOpen, setIsContactOpen] = useState(false);

  const activeIndex = Math.max(
    0,
    SKYSCRAPER_FLOORS.findIndex((f) => f.id === activeFloorId)
  );
  const activeFloor = SKYSCRAPER_FLOORS[activeIndex] ?? SKYSCRAPER_FLOORS[0];

  // Keep desktop detection synced; stop auto-play on mobile & tablet
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleViewportChange = (e: MediaQueryListEvent) => {
      setIsDesktop(e.matches);
      if (!e.matches) {
        setIsAutoPlaying(false);
      }
    };
    setIsDesktop(mq.matches);
    if (!mq.matches) {
      setIsAutoPlaying(false);
    }
    mq.addEventListener('change', handleViewportChange);
    return () => mq.removeEventListener('change', handleViewportChange);
  }, []);

  // Auto-animate downward from F08 to F01 (~15s cycle) on desktop only until user interacts
  useEffect(() => {
    if (!isAutoPlaying || !isDesktop || isContactOpen) return;

    const timer = window.setInterval(() => {
      setActiveFloorId((prev) => {
        const idx = SKYSCRAPER_FLOORS.findIndex((f) => f.id === prev);
        const nextIdx = idx >= SKYSCRAPER_FLOORS.length - 1 ? 0 : idx + 1;
        return SKYSCRAPER_FLOORS[nextIdx].id;
      });
      setIsFloorExpanded(true);
    }, AUTO_STEP_MS);

    return () => window.clearInterval(timer);
  }, [isAutoPlaying, isDesktop, isContactOpen]);

  const stopAutoAndSelectFloor = (floorId: string) => {
    setIsAutoPlaying(false);
    setActiveFloorId(floorId);
    setIsFloorExpanded(true);
  };

  const handleToggleCollapse = () => {
    setIsAutoPlaying(false);
    setIsFloorExpanded((prev) => !prev);
  };

  const climbStep = (direction: 'up' | 'down') => {
    setIsAutoPlaying(false);
    const nextIndex =
      direction === 'up'
        ? Math.max(0, activeIndex - 1)
        : Math.min(SKYSCRAPER_FLOORS.length - 1, activeIndex + 1);
    setActiveFloorId(SKYSCRAPER_FLOORS[nextIndex].id);
    setIsFloorExpanded(true);
  };

  useEffect(() => {
    if (isContactOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setIsAutoPlaying(false);
        setActiveFloorId((prev) => {
          const idx = SKYSCRAPER_FLOORS.findIndex((f) => f.id === prev);
          return SKYSCRAPER_FLOORS[Math.max(0, idx - 1)].id;
        });
        setIsFloorExpanded(true);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setIsAutoPlaying(false);
        setActiveFloorId((prev) => {
          const idx = SKYSCRAPER_FLOORS.findIndex((f) => f.id === prev);
          return SKYSCRAPER_FLOORS[Math.min(SKYSCRAPER_FLOORS.length - 1, idx + 1)].id;
        });
        setIsFloorExpanded(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isContactOpen]);

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-gradient-to-b from-[#E6F1FA] via-[#F2F6FA] to-[#E8EFF6] text-[#0F172A] flex flex-col">
      {/* Top Bar: Brand Wordmark + Contact CTA */}
      <header className="shrink-0 bg-[#F2F6FA]/95 backdrop-blur-sm border-b border-[#D5E1EC]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              stopAutoAndSelectFloor('floor-08');
            }}
            className="font-display text-base sm:text-lg font-semibold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            {PROFILE.name}
          </a>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsAutoPlaying(false);
                setIsContactOpen(true);
              }}
              className="px-4 py-2 sm:py-1.5 text-sm font-medium text-white bg-[#0F172A] rounded-lg hover:bg-[#0284C7] lg:transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive / Single-Viewport Desktop Stage */}
      <main
        id="top"
        className="flex-1 min-h-0 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 lg:py-3 flex flex-col justify-between gap-4 lg:gap-3"
      >
        {/* Header Strip with Collapse All / Open Tab + Ascend / Dive Controls */}
        <div className="shrink-0 flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 lg:pb-2.5 border-b border-[#D0DCE7]">
          <div className="min-w-0">
            <p className="text-xs text-[#475569] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="font-mono tabular-nums">{PROFILE.phone}</span>
              <span aria-hidden="true">·</span>
              <span className="break-all">{PROFILE.email}</span>
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A] mt-0.5 text-balance">
              Level {activeFloor.number} — {activeFloor.title}
            </h1>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
            <button
              type="button"
              onClick={handleToggleCollapse}
              aria-pressed={!isFloorExpanded}
              className="flex-1 md:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2.5 md:py-2 text-xs sm:text-sm font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] lg:transition-colors whitespace-nowrap shrink-0"
            >
              {isFloorExpanded ? (
                <>
                  <ChevronsDownUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  Collapse All
                </>
              ) : (
                <>
                  <ChevronsUpDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  Open Tab
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => climbStep('up')}
              disabled={activeIndex === 0}
              className="flex-1 md:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2.5 md:py-2 text-xs sm:text-sm font-medium text-white bg-[#0F172A] rounded-lg hover:bg-[#0284C7] disabled:opacity-40 disabled:cursor-not-allowed lg:transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              Ascend
            </button>

            <button
              type="button"
              onClick={() => climbStep('down')}
              disabled={activeIndex === SKYSCRAPER_FLOORS.length - 1}
              className="flex-1 md:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2.5 md:py-2 text-xs sm:text-sm font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] disabled:opacity-40 disabled:cursor-not-allowed lg:transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              Dive Down
            </button>
          </div>
        </div>

        {/* Mobile Stacked / Tablet Split / Desktop Single-Viewport */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 lg:gap-8 items-start lg:items-center">
          <div className="md:col-span-5 md:sticky md:top-4 lg:static flex items-center justify-center min-h-0 bg-white/60 border border-[#D5E1EC] rounded-2xl py-3 px-3 md:bg-transparent md:border-0 md:p-0">
            <SkyscraperClimber
              activeFloorId={activeFloorId}
              onSelectFloor={stopAutoAndSelectFloor}
              disableAnimations={!isDesktop}
            />
          </div>

          <div className="md:col-span-7 lg:max-h-full lg:overflow-y-auto lg:pr-0.5 pb-2 lg:pb-0">
            <FloorBarStack
              activeFloorId={activeFloorId}
              isExpanded={isFloorExpanded}
              onSelectFloor={stopAutoAndSelectFloor}
              onToggleActiveFloor={handleToggleCollapse}
              onOpenContact={() => {
                setIsAutoPlaying(false);
                setIsContactOpen(true);
              }}
            />
          </div>
        </div>
      </main>

      <footer className="shrink-0 border-t border-[#D5E1EC] bg-white/70">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-3 lg:py-2.5 flex flex-col sm:flex-row items-center justify-between gap-1 sm:gap-4 text-xs text-[#475569] text-center sm:text-left">
          <span>
            © {new Date().getFullYear()} {PROFILE.name}
          </span>
          <span className="lg:hidden">Tap any level on the iceberg or cards below to explore</span>
          <span className="hidden lg:inline">
            Click any level on the iceberg or use ↑ / ↓ keys to dive
          </span>
        </div>
      </footer>

      <ContactModal
        isOpen={isContactOpen}
        onClose={() => setIsContactOpen(false)}
      />
    </div>
  );
}
