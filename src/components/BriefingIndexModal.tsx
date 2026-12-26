import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileText,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { FLEET_TABS, FleetTabId } from '../data/fleetData';
import { PROFILE, VILLAGE_STOPS, VillageStop } from '../data/villageData';

const RESUME_PDF_URL = `${import.meta.env.BASE_URL}assets/aistudio/Boyega_Resume_cb62e6a9.pdf`;
const RESUME_PDF_FILENAME = 'Aare_Adegboyega_Waris_Resume.pdf';

const RECRUITER_PITCH = `Hi, I'm Aare Adegboyega Waris — Data Science, BI & Market Intelligence Analyst (${PROFILE.location}).
Highlights: ₦100M+ bad loans recovered in <3 months, ₦1B+ lending portfolio analytics, 15% fewer stock-outs via demand forecasting, and 80% faster SQL/BI reporting.
CV & Portfolio: ${typeof window !== 'undefined' ? window.location.origin + window.location.pathname : ''}
Email: ${PROFILE.email} | Tel/WhatsApp: ${PROFILE.phone}`;

type IndexFilter = 'all' | 'experience' | 'projects' | 'credentials' | 'profile';

interface BriefingIndexModalProps {
  isOpen: boolean;
  visitedIds: Set<FleetTabId>;
  onClose: () => void;
  onLaunchTab: (tabId: FleetTabId) => void;
  onOpenDirect: (tabId: FleetTabId) => void;
  onOpenResume: () => void;
  onResetProgress?: () => void;
}

const SECTION_GROUPS: {
  id: VillageStop['sectionGroup'];
  label: string;
}[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects & Technical Stack' },
  { id: 'credentials', label: 'Skills, Certifications & Education' },
  { id: 'profile', label: 'Writing, Side Projects & Contact' },
];

const FILTER_TABS: { id: IndexFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects & Stack' },
  { id: 'credentials', label: 'Skills & Certs' },
  { id: 'profile', label: 'Hobbies & Contact' },
];

export function BriefingIndexModal({
  isOpen,
  visitedIds,
  onClose,
  onLaunchTab,
  onOpenDirect,
  onOpenResume,
  onResetProgress,
}: BriefingIndexModalProps) {
  const [filter, setFilter] = useState<IndexFilter>('all');
  const [copiedPitch, setCopiedPitch] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const visibleGroups = SECTION_GROUPS.filter((g) => {
    if (filter === 'all') return true;
    return g.id === filter;
  });

  const tabMetaMap = new Map(FLEET_TABS.map((t) => [t.id, t]));

  const handleCopyPitch = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(RECRUITER_PITCH).catch(() => {});
    }
    setCopiedPitch(true);
    window.setTimeout(() => setCopiedPitch(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Portfolio Index"
      onClick={onClose}
      className="no-print fixed inset-0 z-50 max-md:bg-slate-900/60 md:bg-slate-900/45 md:backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-[90dvh] sm:h-auto sm:max-h-[85dvh] rounded-t-2xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Mobile grab bar */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <span className="w-9 h-1 rounded-full bg-slate-300" />
        </div>

        {/* Clean Editorial Header */}
        <div className="px-5 sm:px-7 pt-4 pb-3 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900 tracking-tight truncate">
              {PROFILE.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {PROFILE.role} · {PROFILE.location}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close index"
            className="w-9 h-9 rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Actions + Underline Filter Strip */}
        <div className="px-5 sm:px-7 border-b border-slate-200 flex flex-col gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenResume();
              }}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>View CV</span>
            </button>
            <a
              href={RESUME_PDF_URL}
              download={RESUME_PDF_FILENAME}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>PDF</span>
            </a>
            <button
              type="button"
              onClick={handleCopyPitch}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors"
            >
              {copiedPitch ? <Check className="w-3.5 h-3.5 text-[#0284C7]" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>{copiedPitch ? 'Copied' : 'Copy Intro'}</span>
            </button>
            {visitedIds.size > 0 && onResetProgress && (
              <button
                type="button"
                onClick={onResetProgress}
                className="ml-auto inline-flex items-center gap-1 h-8 px-2 text-[11px] font-medium text-slate-400 hover:text-slate-700 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-5 overflow-x-auto no-scrollbar -mb-px">
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`pb-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
                    active
                      ? 'border-slate-900 text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Single-Column Hairline Directory List */}
        <div className="drawer-scroll flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-6">
          {visibleGroups.map((group) => {
            const stops = VILLAGE_STOPS.filter((s) => s.sectionGroup === group.id);
            if (stops.length === 0) return null;
            return (
              <section key={group.id}>
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  {group.label}
                </h3>
                <div className="divide-y divide-slate-100 border-t border-b border-slate-100">
                  {stops.map((stop) => {
                    const tabId = stop.id as FleetTabId;
                    const meta = tabMetaMap.get(tabId);
                    const visited = visitedIds.has(tabId);
                    return (
                      <div
                        key={stop.id}
                        className="group flex items-center justify-between gap-3 py-3"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenDirect(tabId);
                          }}
                          className="flex-1 min-w-0 text-left flex items-start gap-3 focus-visible:outline-none"
                        >
                          <span
                            className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: meta?.accentHex ?? '#0284C7' }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-display text-sm font-medium text-slate-900 group-hover:text-[#0284C7] transition-colors truncate">
                                {stop.title}
                              </span>
                              {visited && (
                                <Check className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5 truncate">
                              {stop.discipline}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onLaunchTab(tabId);
                            }}
                            title="View in 3D"
                            aria-label={`View ${stop.shortLabel} in 3D`}
                            className="w-8 h-8 rounded-full text-slate-400 hover:text-[#0284C7] hover:bg-sky-50 flex items-center justify-center transition-colors"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenDirect(tabId);
                            }}
                            title="Open section"
                            aria-label={`Open ${stop.shortLabel}`}
                            className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors"
                          >
                            <ArrowUpRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Quiet Minimal Footer */}
        <div className="px-5 sm:px-7 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:py-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 shrink-0">
          <span className="hidden sm:inline">
            Shortcuts: <kbd className="font-mono text-slate-600">1–8</kbd> Views · <kbd className="font-mono text-slate-600">Space</kbd> Show · <kbd className="font-mono text-slate-600">M</kbd> Motion · <kbd className="font-mono text-slate-600">⌘K</kbd> Search
          </span>
          <span className="sm:hidden">Tap a row to read, or play icon for 3D view.</span>
          <span className="tabular-nums">{visitedIds.size}/{FLEET_TABS.length}</span>
        </div>
      </div>
    </div>
  );
}
