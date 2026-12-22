import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  FileText,
  FolderGit2,
  Link2,
  Mail,
  MessageCircle,
  MessageSquare,
  Pause,
  Phone,
  Play,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { OUTER_HUTS, PROFILE, VILLAGE_STOPS, VillageStop } from '../data/villageData';
import {
  CameraPerspective,
  formatRideClock,
  RideSummaryRecord,
} from '../utils/rideNavigation';
import { EraTheme } from '../utils/townTheme';

const EXPERIENCE_STOPS_ORDER = ['bi-experience', 'data-analyst', 'market-intel'] as const;

interface HutDetailDrawerProps {
  stop: VillageStop | null;
  theme: EraTheme;
  isExperienceOverview: boolean;
  isTourActive: boolean;
  visitedIds: Set<string>;
  cameraMode: CameraPerspective;
  rideSummary: RideSummaryRecord | null;
  onToggleCameraMode: () => void;
  onRateRide: (rating: 'Smooth' | 'Okay' | 'Bumpy') => void;
  onDismissRideSummary: () => void;
  onToggleTour: () => void;
  onSetExperienceOverview: (val: boolean) => void;
  onClose: () => void;
  onWalkToStop: (stopId: string) => void;
  onOpenContactModal: () => void;
  onOpenResumeModal: () => void;
}

export function HutDetailDrawer({
  stop,
  theme,
  isExperienceOverview,
  isTourActive,
  visitedIds,
  cameraMode,
  rideSummary,
  onToggleCameraMode,
  onRateRide: _onRateRide,
  onDismissRideSummary,
  onToggleTour,
  onSetExperienceOverview,
  onClose,
  onWalkToStop,
  onOpenContactModal,
  onOpenResumeModal,
}: HutDetailDrawerProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const currentIdx = stop ? OUTER_HUTS.findIndex((h) => h.id === stop.id) : -1;
  const prevHut =
    currentIdx >= 0
      ? OUTER_HUTS[(currentIdx - 1 + OUTER_HUTS.length) % OUTER_HUTS.length]
      : OUTER_HUTS[OUTER_HUTS.length - 1];
  const nextHut =
    currentIdx >= 0 ? OUTER_HUTS[(currentIdx + 1) % OUTER_HUTS.length] : OUTER_HUTS[0];

  useEffect(() => {
    if (!stop) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onWalkToStop(prevHut.id);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onWalkToStop(nextHut.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stop, onClose, onWalkToStop, prevHut.id, nextHut.id]);

  if (!stop) return null;

  const isExperienceStop = EXPERIENCE_STOPS_ORDER.includes(
    stop.id as (typeof EXPERIENCE_STOPS_ORDER)[number],
  );
  const showCombinedExperience = isExperienceStop && isExperienceOverview;

  const experienceStops = EXPERIENCE_STOPS_ORDER.map((id) =>
    VILLAGE_STOPS.find((s) => s.id === id),
  ).filter((s): s is VillageStop => Boolean(s));

  const handleCopyEmail = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(PROFILE.email).catch(() => {});
    }
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 1800);
  };

  const handleCopyStopLink = () => {
    const base = `${window.location.origin}${window.location.pathname}`;
    const url = `${base}#stop=${encodeURIComponent(stop.id)}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <aside
      aria-label={`${showCombinedExperience ? 'All Experience' : stop.title} details`}
      className={`no-print fixed z-30 left-0 right-0 bottom-0 max-h-[58dvh] sm:left-auto sm:top-[4.45rem] sm:right-4 sm:bottom-4 sm:w-[368px] md:w-[404px] lg:w-[440px] sm:max-h-none [@media(max-height:500px)]:left-auto [@media(max-height:500px)]:top-[3.45rem] [@media(max-height:500px)]:right-2.5 [@media(max-height:500px)]:bottom-2.5 [@media(max-height:500px)]:w-[min(360px,48vw)] [@media(max-height:500px)]:max-h-none [@media(max-height:500px)]:rounded-2xl [@media(max-height:500px)]:border flex flex-col ${theme.surfaceBg} border-t sm:border ${theme.border} rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden`}
    >
      {/* Mobile Sheet Handle */}
      <div className={`sm:hidden [@media(max-height:500px)]:hidden pt-2 pb-0.5 flex justify-center ${theme.panelBg} shrink-0`}>
        <span className="w-9 h-1 rounded-full bg-neutral-300" />
      </div>

      {/* Header */}
      <div className={`px-3.5 sm:px-5 pt-1 sm:pt-4 pb-2 sm:pb-3 border-b ${theme.border} ${theme.panelBg} shrink-0`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`inline-flex items-center justify-center rounded-md font-mono text-[11px] font-semibold text-white shrink-0 tabular-nums ${
                  showCombinedExperience ? `px-1.5 h-6 ${theme.accentBg}` : 'w-6 h-6'
                } ${
                  !showCombinedExperience
                    ? stop.isContactHub
                      ? theme.hubBg
                      : theme.accentBg
                    : ''
                }`}
              >
                {showCombinedExperience ? '03–05' : stop.code}
              </span>
              <span className={`text-[11px] font-medium ${theme.mutedInk} truncate`}>
                {showCombinedExperience
                  ? 'BI Analytics · Data Analyst · Market Intel'
                  : stop.discipline}
              </span>
            </div>
            <h2
              className={`font-display text-base sm:text-lg md:text-xl font-semibold ${theme.ink} mt-1 leading-snug text-balance`}
            >
              {showCombinedExperience ? 'Career Experience' : stop.title}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyStopLink}
              title={copiedLink ? 'Link copied!' : 'Copy direct link to this stop'}
              aria-label="Copy direct link to this stop"
              className={`w-9 h-9 sm:w-9 sm:h-9 rounded-lg border ${theme.border} flex items-center justify-center ${
                copiedLink ? `${theme.accentBg} text-white border-transparent` : `${theme.ink} ${theme.softHover}`
              } transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close stop details"
              className={`w-9 h-9 rounded-lg border ${theme.border} flex items-center justify-center ${theme.ink} ${theme.softHover} transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Auto-Tour slim status strip when active */}
        {isTourActive && (
          <div
            className={`mt-2 px-2.5 py-1 rounded-lg ${theme.softBg} border ${theme.border} flex items-center justify-between gap-2 text-[11px]`}
          >
            <span className={`font-medium ${theme.ink} truncate`}>
              Guided tour active
            </span>
            <button
              type="button"
              onClick={onToggleTour}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium ${theme.accentBg} text-white shrink-0`}
            >
              <Pause className="w-3 h-3" />
              Pause
            </button>
          </div>
        )}

        {/* Experience Track Switcher */}
        {isExperienceStop && (
          <div
            role="tablist"
            aria-label="Experience tracks"
            className={`mt-2.5 grid grid-cols-4 gap-1 p-1 rounded-xl ${theme.softBg} border ${theme.border}`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={showCombinedExperience}
              onClick={() => onSetExperienceOverview(true)}
              className={`px-1.5 sm:px-2 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap text-center transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                showCombinedExperience
                  ? `${theme.accentBg} text-white shadow-sm`
                  : `${theme.ink} opacity-80 hover:opacity-100`
              }`}
            >
              <span className="sm:hidden">All</span>
              <span className="hidden sm:inline">All Roles</span>
            </button>
            {experienceStops.map((exp) => {
              const isSelected = !showCombinedExperience && stop.id === exp.id;
              const compactLabel =
                exp.id === 'bi-experience'
                  ? 'BI'
                  : exp.id === 'data-analyst'
                    ? 'Analyst'
                    : 'Market';
              return (
                <button
                  key={exp.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    onSetExperienceOverview(false);
                    if (stop.id !== exp.id) {
                      onWalkToStop(exp.id);
                    }
                  }}
                  className={`px-1.5 sm:px-2 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap text-center transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                    isSelected
                      ? `${theme.accentBg} text-white shadow-sm`
                      : `${theme.ink} opacity-80 hover:opacity-100`
                  }`}
                >
                  <span className="sm:hidden">{compactLabel}</span>
                  <span className="hidden sm:inline">{exp.shortLabel}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="drawer-scroll flex-1 overflow-y-auto px-4 sm:px-5 py-3.5 sm:py-4 space-y-3.5 sm:space-y-4">
        {rideSummary && rideSummary.stopId === stop.id && (
          <div
            className={`rounded-lg ${theme.panelBg} border ${theme.border} px-2.5 py-1.5 flex items-center justify-between gap-2`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-4 h-4 rounded-md bg-[#A3E635] text-[#111518] inline-flex items-center justify-center shrink-0">
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </span>
              <span className={`text-[11px] font-medium ${theme.ink} truncate`}>
                Arrived{' '}
                <span className={`font-mono tabular-nums ${theme.mutedInk}`}>
                  · {formatRideClock(rideSummary.durationSec)}
                </span>
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleCameraMode}
                className={`font-medium text-[11px] ${theme.accentText} hover:underline whitespace-nowrap`}
              >
                {cameraMode === 'pov' ? 'Overview' : 'Rider View'}
              </button>
              <button
                type="button"
                onClick={onDismissRideSummary}
                aria-label="Dismiss arrival notice"
                className={`${theme.mutedInk} hover:text-[#172114] p-0.5 rounded transition-colors`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {stop.summaryText && (
          <p className={`text-xs sm:text-sm leading-relaxed ${theme.ink}`}>{stop.summaryText}</p>
        )}

        {stop.highlights && (
          <div
            className={`grid gap-1.5 sm:gap-2 ${
              stop.highlights.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-1 min-[340px]:grid-cols-3'
            }`}
          >
            {stop.highlights.map((h) => (
              <div
                key={h.label}
                className={`rounded-xl ${theme.panelBg} border ${theme.border} px-2.5 sm:px-3 py-2 sm:py-2.5`}
              >
                <div
                  className={`font-display text-xs sm:text-base font-bold ${theme.accentText} break-words tabular-nums`}
                >
                  {h.value}
                </div>
                <div className={`text-[10px] sm:text-[11px] ${theme.mutedInk} mt-0.5 leading-snug`}>{h.label}</div>
              </div>
            ))}
          </div>
        )}

        {stop.isContactHub && (
          <div className="space-y-2 pt-0.5">
            <a
              href={`tel:${PROFILE.phone}`}
              className={`flex items-center justify-between gap-3 rounded-xl ${theme.panelBg} border ${theme.border} px-3.5 py-2.5 transition-colors hover:border-current ${theme.ink}`}
            >
              <span className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium min-w-0">
                <Phone className={`w-4 h-4 ${theme.accentText} shrink-0`} />
                <span className="font-mono tabular-nums truncate">{PROFILE.phone}</span>
              </span>
              <span className={`text-xs ${theme.accentText} font-medium shrink-0`}>Call</span>
            </a>

            <div
              className={`flex items-center justify-between gap-2 rounded-xl ${theme.panelBg} border ${theme.border} px-3.5 py-2.5`}
            >
              <a
                href={`mailto:${PROFILE.email}`}
                className={`inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium ${theme.ink} truncate hover:underline`}
              >
                <Mail className={`w-4 h-4 ${theme.accentText} shrink-0`} />
                <span className="truncate">{PROFILE.email}</span>
              </a>
              <button
                type="button"
                onClick={handleCopyEmail}
                className={`inline-flex items-center gap-1 text-xs font-medium ${theme.mutedInk} hover:text-[#172114] shrink-0 px-2 py-1 rounded-md ${theme.softHover} transition-colors`}
              >
                {copiedEmail ? (
                  <>
                    <Check className={`w-3.5 h-3.5 ${theme.accentText}`} />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>

            <a
              href={`https://wa.me/${PROFILE.phone.replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center justify-between gap-3 rounded-xl ${theme.panelBg} border ${theme.border} px-3.5 py-2.5 transition-colors hover:border-emerald-600/50 ${theme.ink}`}
            >
              <span className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium min-w-0">
                <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate">Chat on WhatsApp</span>
              </span>
              <span className="text-xs text-emerald-700 font-medium inline-flex items-center gap-1 shrink-0">
                Open
                <ExternalLink className="w-3 h-3" />
              </span>
            </a>
          </div>
        )}

        {showCombinedExperience ? (
          <div className="space-y-5">
            {experienceStops.map((expStop) => (
              <section key={expStop.id} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSetExperienceOverview(false);
                      if (stop.id !== expStop.id) {
                        onWalkToStop(expStop.id);
                      }
                    }}
                    className={`text-left group inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} rounded-md`}
                  >
                    <span className={`font-mono text-[11px] font-semibold ${theme.accentText} tabular-nums`}>
                      {expStop.code}.
                    </span>
                    <span className={`font-display text-xs sm:text-sm font-semibold ${theme.ink} group-hover:underline`}>
                      {expStop.title}
                    </span>
                  </button>
                </div>

                {expStop.entries?.map((entry) => (
                  <div
                    key={entry.heading}
                    className={`rounded-xl ${theme.panelBg} border ${theme.border} px-3.5 py-2.5 sm:py-3`}
                  >
                    <h3 className={`font-display text-xs sm:text-sm font-semibold ${theme.ink} leading-snug`}>
                      {entry.heading}
                    </h3>
                    {entry.meta && (
                      <p className={`text-[10px] sm:text-[11px] font-mono ${theme.mutedInk} mt-0.5`}>
                        {entry.meta}
                      </p>
                    )}
                    <p className={`text-xs sm:text-[13px] ${theme.ink} opacity-85 leading-relaxed mt-1.5`}>
                      {entry.detail}
                    </p>
                  </div>
                ))}
              </section>
            ))}
          </div>
        ) : (
          stop.entries && (
            <div className="space-y-2.5 sm:space-y-3">
              {stop.entries.map((entry) => (
                <div
                  key={entry.heading}
                  className={`rounded-xl ${theme.panelBg} border ${theme.border} px-3.5 py-2.5 sm:py-3`}
                >
                  <h3 className={`font-display text-xs sm:text-sm font-semibold ${theme.ink} leading-snug`}>
                    {entry.heading}
                  </h3>
                  {entry.meta && (
                    <p className={`text-[10px] sm:text-[11px] font-mono ${theme.mutedInk} mt-0.5`}>
                      {entry.meta}
                    </p>
                  )}
                  <p className={`text-xs sm:text-[13px] ${theme.ink} opacity-85 leading-relaxed mt-1.5`}>
                    {entry.detail}
                  </p>
                </div>
              ))}
            </div>
          )
        )}

        {stop.skillBars && (
          <div className="space-y-2.5">
            {stop.skillBars.map((bar) => (
              <div
                key={bar.label}
                className={`rounded-xl ${theme.panelBg} border ${theme.border} px-3.5 py-2.5`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className={`font-display text-xs sm:text-sm font-semibold ${theme.ink}`}>
                    {bar.label}
                  </span>
                  <span className={`font-mono text-xs font-semibold ${theme.accentText} tabular-nums`}>
                    {bar.value}
                  </span>
                </div>
                {bar.sublabel && (
                  <p className={`text-[11px] ${theme.mutedInk} mt-0.5`}>{bar.sublabel}</p>
                )}
                <div
                  role="progressbar"
                  aria-label={bar.label}
                  aria-valuenow={bar.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className={`mt-2 h-2 w-full rounded-full ${theme.softBg} overflow-hidden`}
                >
                  <div
                    className={`h-full rounded-full ${theme.accentBg} transition-[width] duration-200`}
                    style={{ width: `${bar.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {stop.links && (
          <div className="space-y-2.5 sm:space-y-3">
            {stop.links.map((item) => (
              <a
                key={item.url}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`group block rounded-xl ${theme.panelBg} border ${theme.border} px-3.5 py-3 shadow-sm hover:shadow-md transition-shadow duration-150`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-lg ${theme.softBg} ${theme.accentText} inline-flex items-center justify-center shrink-0 mt-0.5 transition-colors`}
                    >
                      {item.url.includes('9ja-food') ? (
                        <UtensilsCrossed className="w-4 h-4" />
                      ) : item.url.includes('medium.com') ? (
                        <FileText className="w-4 h-4" />
                      ) : (
                        <BookOpen className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <h3 className={`font-display text-sm sm:text-[15px] font-semibold ${theme.ink} group-hover:underline`}>
                        {item.title}
                      </h3>
                      <p className={`text-[11px] font-mono ${theme.mutedInk} truncate`}>
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg ${theme.softBg} ${theme.accentText} text-[11px] font-semibold shrink-0 transition-colors`}
                  >
                    <span>{item.ctaLabel}</span>
                    <ExternalLink className="w-3 h-3" />
                  </span>
                </div>
                <p className={`text-xs sm:text-[13px] ${theme.ink} opacity-85 leading-relaxed mt-2`}>
                  {item.description}
                </p>
              </a>
            ))}
          </div>
        )}

        {stop.repoUrl && (
          <a
            href={stop.repoUrl.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`group flex items-center justify-between gap-2.5 rounded-xl ${theme.softBg} border ${theme.border} px-3.5 py-2.5 hover:bg-[#E4EEDD] transition-colors duration-150`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span className={`w-8 h-8 rounded-lg ${theme.accentBg} text-white inline-flex items-center justify-center shrink-0`}>
                <FolderGit2 className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className={`block font-display text-xs sm:text-sm font-semibold ${theme.ink} group-hover:underline truncate`}>
                  {stop.repoUrl.label}
                </span>
                <span className={`block text-[11px] font-mono ${theme.mutedInk} truncate`}>
                  {stop.repoUrl.subtitle}
                </span>
              </span>
            </span>
            <span className={`inline-flex items-center gap-1 text-xs font-semibold ${theme.accentText} shrink-0`}>
              <span>GitHub</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </span>
          </a>
        )}

        {stop.projects && (
          <div className="space-y-3">
            {stop.projects.map((proj) => (
              <article
                key={proj.title}
                className={`rounded-xl ${theme.panelBg} border ${theme.border} overflow-hidden shadow-sm`}
              >
                {proj.imageUrl && (
                  <div className="aspect-[16/9] w-full bg-neutral-100 border-b border-neutral-200 overflow-hidden">
                    <img
                      src={proj.imageUrl}
                      alt={`${proj.title} preview`}
                      loading="lazy"
                      onError={(e) => {
                        const parent = e.currentTarget.parentElement;
                        if (parent) parent.style.display = 'none';
                      }}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                )}
                <div className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className={`font-display text-xs sm:text-sm font-semibold ${theme.ink} leading-snug`}>
                      {proj.title}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md ${theme.softBg} ${theme.accentText} font-mono text-[10px] font-semibold shrink-0`}
                    >
                      {stop.id === 'ml-projects' ? (
                        <FolderGit2 className="w-3 h-3" />
                      ) : (
                        <BarChart3 className="w-3 h-3" />
                      )}
                      {proj.tool}
                    </span>
                  </div>
                  <p className={`text-xs ${theme.ink} opacity-85 leading-relaxed`}>
                    {proj.description}
                  </p>
                  <a
                    href={proj.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 px-3 min-h-[38px] sm:min-h-[34px] rounded-lg ${theme.accentBg} ${theme.accentHoverBg} text-white text-xs font-medium transition-colors`}
                  >
                    <span>{proj.ctaLabel}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Primary Contextual Actions */}
        <div className="pt-0.5 flex flex-wrap gap-2">
          {stop.briefId && (
            <a
              href={PROFILE.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex-1 min-w-[155px] inline-flex items-center justify-center gap-2 px-3.5 min-h-[40px] rounded-xl ${theme.accentBg} ${theme.accentHoverBg} text-white text-xs sm:text-sm font-medium transition-colors`}
            >
              View LinkedIn
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          {(stop.isSummary || stop.briefId || stop.id === 'skills' || stop.id === 'education') && (
            <button
              type="button"
              onClick={onOpenResumeModal}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs sm:text-sm font-medium ${theme.softBg} ${theme.ink} border ${theme.border} ${theme.softHover} transition-colors`}
            >
              <FileText className="w-3.5 h-3.5" />
              CV / Print
            </button>
          )}

          <button
            type="button"
            onClick={onOpenContactModal}
            className={`inline-flex items-center justify-center gap-2 px-3.5 min-h-[40px] rounded-xl text-xs sm:text-sm font-medium transition-colors ${
              stop.briefId || stop.isSummary || stop.id === 'skills' || stop.id === 'education'
                ? `${theme.softBg} ${theme.ink} border ${theme.border} ${theme.softHover}`
                : `flex-1 ${theme.accentBg} ${theme.accentHoverBg} text-white`
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Write to me
          </button>

          {stop.isContactHub && (
            <a
              href={PROFILE.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center justify-center gap-2 px-3.5 min-h-[40px] rounded-xl ${theme.softBg} ${theme.ink} border ${theme.border} text-xs sm:text-sm font-medium ${theme.softHover} transition-colors`}
            >
              LinkedIn
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* Stop-to-Stop Tour Footer */}
      <div
        className={`px-3 sm:px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:py-2 border-t ${theme.border} ${theme.panelBg} flex items-center justify-between gap-2 shrink-0`}
      >
        <button
          type="button"
          onClick={() => onWalkToStop(prevHut.id)}
          title={`Previous: ${prevHut.title} (Left Arrow)`}
          className={`inline-flex items-center gap-1.5 px-2.5 min-h-[40px] sm:min-h-[38px] rounded-lg text-xs font-medium ${theme.ink} ${theme.softHover} transition-colors min-w-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate max-w-[70px] min-[375px]:max-w-[96px] sm:max-w-[116px]">{prevHut.shortLabel}</span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTour}
            title={isTourActive ? 'Pause guided tour' : 'Start auto-tour'}
            aria-label={isTourActive ? 'Pause guided tour' : 'Start guided tour'}
            className={`w-9 h-9 sm:w-8 sm:h-8 rounded-md inline-flex items-center justify-center border ${theme.border} ${
              isTourActive ? `${theme.accentBg} text-white` : `${theme.softBg} ${theme.ink} ${theme.softHover}`
            } transition-colors`}
          >
            {isTourActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <span className={`text-[11px] font-mono ${theme.mutedInk} tabular-nums`}>
            {showCombinedExperience
              ? '3 Tracks'
              : currentIdx >= 0
                ? `${currentIdx + 1} / ${OUTER_HUTS.length}`
                : `${visitedIds.size} / ${VILLAGE_STOPS.length}`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onWalkToStop(nextHut.id)}
          title={`Next: ${nextHut.title} (Right Arrow)`}
          className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[40px] sm:min-h-[38px] rounded-lg text-xs font-medium ${theme.ink} ${theme.softBg} ${theme.softHover} transition-colors min-w-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
        >
          <span className="truncate max-w-[78px] min-[375px]:max-w-[104px] sm:max-w-[126px]">Next: {nextHut.shortLabel}</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>
    </aside>
  );
}
