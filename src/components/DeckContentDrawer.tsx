import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  BookOpen,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderGit2,
  GraduationCap,
  Link2,
  Linkedin,
  Mail,
  Maximize2,
  MessageSquare,
  Minimize2,
  MonitorPlay,
  Phone,
  X,
} from 'lucide-react';
import { FLEET_TABS, FleetTabId } from '../data/fleetData';
import { PROFILE, VILLAGE_STOPS } from '../data/villageData';

const RESUME_PDF_URL = `${import.meta.env.BASE_URL}assets/aistudio/Boyega_Resume_cb62e6a9.pdf`;
const RESUME_PDF_FILENAME = 'Aare_Adegboyega_Waris_Resume.pdf';

function ProjectThumb({ imageUrl, title, tool, isMl }: { imageUrl?: string; title: string; tool: string; isMl: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!imageUrl || failed) {
    return (
      <div className="aspect-video w-full bg-slate-100 border-b border-slate-200 flex flex-col items-center justify-center gap-1 px-3 text-center">
        {isMl ? <FolderGit2 className="w-5 h-5 text-[#0284C7]" /> : <BarChart3 className="w-5 h-5 text-[#0284C7]" />}
        <span className="font-mono text-[10px] text-slate-500">{tool}</span>
      </div>
    );
  }
  return (
    <div className="aspect-video w-full overflow-hidden bg-slate-100 border-b border-slate-200">
      <img
        src={imageUrl}
        alt={title}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
function TechTagChips({ tool }: { tool: string }) {
  const tags = tool
    .split(/\s*(?:·|\||,|\/|•)\s*/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-50 text-[#0369A1] border border-sky-200/70 text-[10.5px] font-medium leading-tight"
        >
          {tag}
        </span>
      ))}
    </div>
  );
}

function ProjectDescription({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const canExpand = text.length > 130;
  return (
    <div>
      <p
        className={`text-[15px] leading-[1.5] md:text-[11px] md:leading-relaxed text-slate-600 ${
          canExpand && !expanded ? 'line-clamp-3 md:line-clamp-none' : ''
        }`}
      >
        {text}
      </p>
      {canExpand && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="md:hidden mt-1 text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] transition-colors"
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  );
}
interface DeckContentDrawerProps {
  tabId: FleetTabId | null;
  onClose: () => void;
  onLaunchNext: (nextTabId: FleetTabId) => void;
  onOpenResume: () => void;
  onOpenContact: (topic?: string, message?: string) => void;
}

export function DeckContentDrawer({
  tabId,
  onClose,
  onLaunchNext,
  onOpenResume,
  onOpenContact,
}: DeckContentDrawerProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [liveEmbed, setLiveEmbed] = useState<{ title: string; url: string } | null>(null);
  const [snapDvh, setSnapDvh] = useState<45 | 68 | 92>(68);
  const [dragDvh, setDragDvh] = useState<number | null>(null);
  const [renderedTabId, setRenderedTabId] = useState<FleetTabId | null>(tabId);
  const [isEntered, setIsEntered] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const wasOpenRef = useRef(false);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef({ y: 0, startDvh: 68, dragging: false });
  const swipeRef = useRef({ x: 0, y: 0, active: false });

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (tabId) {
      const openingFromClosed = !wasOpenRef.current;
      wasOpenRef.current = true;
      setRenderedTabId(tabId);
      setIsClosing(false);
      setDragDvh(null);
      if (openingFromClosed) {
        setSnapDvh(68);
        setIsEntered(false);
        const raf = window.requestAnimationFrame(() => setIsEntered(true));
        return () => window.cancelAnimationFrame(raf);
      }
      setIsEntered(true);
      bodyScrollRef.current?.scrollTo({ top: 0 });
    } else {
      wasOpenRef.current = false;
      setLiveEmbed(null);
      setIsEntered(false);
      setIsClosing(false);
      setRenderedTabId(null);
    }
  }, [tabId]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const activeId = tabId ?? renderedTabId;
  const stop = useMemo(() => VILLAGE_STOPS.find((s) => s.id === activeId) ?? null, [activeId]);
  const specIdx = FLEET_TABS.findIndex((j) => j.id === activeId);
  const spec = specIdx >= 0 ? FLEET_TABS[specIdx] : null;
  const prevSpec = specIdx >= 0 ? FLEET_TABS[(specIdx - 1 + FLEET_TABS.length) % FLEET_TABS.length] : null;
  const nextSpec = specIdx >= 0 ? FLEET_TABS[(specIdx + 1) % FLEET_TABS.length] : null;

  const handleAnimatedClose = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      onClose();
      return;
    }
    if (isClosing) return;
    setIsClosing(true);
    setDragDvh(null);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, 260);
  };

  useEffect(() => {
    if (!tabId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        if (liveEmbed) setLiveEmbed(null);
        else handleAnimatedClose();
      } else if (!liveEmbed && e.key === 'ArrowRight' && nextSpec) {
        onLaunchNext(nextSpec.id);
      } else if (!liveEmbed && e.key === 'ArrowLeft' && prevSpec) {
        onLaunchNext(prevSpec.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabId, onClose, liveEmbed, nextSpec, prevSpec, onLaunchNext, isClosing]);

  const handleCopy = (val: string, key: string) => {
    if (navigator.clipboard) navigator.clipboard.writeText(val).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  if (!activeId || !stop || !spec) return null;

  const whatsappHref = `https://wa.me/${PROFILE.phone.replace(/[^0-9]/g, '')}`;
  const deepLinkUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}#tab=${activeId}` : '';

  const activeDvh = dragDvh ?? snapDvh;
  const sheetOffsetDvh = !isEntered || isClosing ? 96 : Math.max(0, 92 - activeDvh);
  const visibleMobileOffsetDvh = Math.max(0, 92 - activeDvh);
  const scrimVisible = isEntered && !isClosing;

  const cycleSnap = () => {
    setSnapDvh((prev) => (prev === 68 ? 92 : prev === 92 ? 45 : 68));
  };
  const onHandlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    swipeRef.current.active = false;
    dragStartRef.current.y = e.clientY;
    dragStartRef.current.startDvh = snapDvh;
    dragStartRef.current.dragging = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onHandlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current.dragging) return;
    const deltaPx = dragStartRef.current.y - e.clientY;
    const vh = Math.max(window.innerHeight, 1);
    const next = Math.max(18, Math.min(92, dragStartRef.current.startDvh + (deltaPx / vh) * 100));
    setDragDvh(next);
  };
  const onHandlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current.dragging) return;
    dragStartRef.current.dragging = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
    const current = dragDvh ?? snapDvh;
    setDragDvh(null);
    // Tap without dragging toggles between reading (68) and full (92)
    if (Math.abs(dragStartRef.current.y - e.clientY) < 6) {
      setSnapDvh((prev) => (prev === 92 ? 68 : 92));
      return;
    }
    if (current < 28) {
      handleAnimatedClose();
      return;
    }
    const snaps: (45 | 68 | 92)[] = [45, 68, 92];
    let nearest: 45 | 68 | 92 = 68;
    let bestDist = Infinity;
    for (const s of snaps) {
      const d = Math.abs(current - s);
      if (d < bestDist) {
        bestDist = d;
        nearest = s;
      }
    }
    setSnapDvh(nearest);
  };

  const onSheetTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (typeof window === 'undefined' || window.innerWidth >= 768 || liveEmbed || dragStartRef.current.dragging) {
      swipeRef.current.active = false;
      return;
    }
    const t = e.touches[0];
    if (!t) return;
    swipeRef.current = { x: t.clientX, y: t.clientY, active: true };
  };

  const onSheetTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (!swipeRef.current.active) return;
    swipeRef.current.active = false;
    if (typeof window === 'undefined' || window.innerWidth >= 768 || liveEmbed || dragStartRef.current.dragging) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - swipeRef.current.x;
    const dy = t.clientY - swipeRef.current.y;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      if (dx < 0 && nextSpec) onLaunchNext(nextSpec.id);
      else if (dx > 0 && prevSpec) onLaunchNext(prevSpec.id);
    }
  };

  const mobilePrimaryCta = stop.repoUrl
    ? { type: 'link' as const, label: stop.repoUrl.label, url: stop.repoUrl.url, icon: 'code' as const }
    : stop.projects && stop.projects.length > 0
      ? {
          type: 'link' as const,
          label: stop.projects[0].ctaLabel || 'View Project',
          url: stop.projects[0].url,
          icon: 'external' as const,
        }
      : stop.isSummary
        ? { type: 'button' as const, label: 'Open CV', onClick: onOpenResume, icon: 'file' as const }
        : stop.isContactHub
          ? { type: 'button' as const, label: 'Message', onClick: () => onOpenContact(), icon: 'mail' as const }
          : null;

  return (
    <>
      {/* Dimmed Mobile Backdrop Scrim — taps dismiss sheet & block accidental 3D fleet clicks */}
      <div
        aria-hidden="true"
        onClick={handleAnimatedClose}
        className={`no-print md:hidden fixed inset-0 z-30 bg-[rgba(10,20,35,0.42)] transition-opacity duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          scrimVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      <div className="no-print pointer-events-none fixed inset-0 z-30 flex items-end justify-center lg:items-start lg:justify-end lg:pt-[72px] lg:pr-4 lg:pb-[88px]">
        <aside
          role="dialog"
          aria-modal="false"
          aria-label={`${stop.title} details`}
          onTouchStart={onSheetTouchStart}
          onTouchEnd={onSheetTouchEnd}
          style={{
            ['--sheet-y' as string]: `${sheetOffsetDvh}dvh`,
            ['--body-pad-b' as string]: `calc(${visibleMobileOffsetDvh}dvh + ${mobilePrimaryCta ? 88 : 44}px + env(safe-area-inset-bottom))`,
          }}
          className={`pointer-events-auto w-full lg:w-[412px] max-md:h-[92dvh] max-md:[transform:translate3d(0,var(--sheet-y),0)] max-md:will-change-transform md:h-auto md:max-h-[76dvh] lg:max-h-full rounded-t-2xl lg:rounded-2xl max-md:bg-white/99 md:bg-white/97 md:backdrop-blur-md border border-slate-200/90 text-slate-900 shadow-2xl flex flex-col overflow-hidden ${
            dragDvh === null ? 'max-md:transition-transform max-md:duration-[260ms] max-md:ease-[cubic-bezier(0.22,1,0.36,1)]' : ''
          }`}
        >
          {/* Mobile & tablet draggable grab handle (snaps: 45 / 68 / 92 dvh) */}
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="Drag to resize info sheet"
            onPointerDown={onHandlePointerDown}
            onPointerMove={onHandlePointerMove}
            onPointerUp={onHandlePointerUp}
            onPointerCancel={onHandlePointerUp}
            className="lg:hidden flex justify-center items-center h-6 pt-1.5 pb-1 shrink-0 w-full cursor-ns-resize touch-none select-none"
          >
            <span className="w-10 h-1 rounded-full bg-slate-300" />
          </div>

          {/* Header: full-width wrapping title + compact 36px corner icons */}
          <div className="px-4 pb-2.5 pt-0.5 lg:py-3 border-b border-slate-200 bg-white/95 flex items-start justify-between gap-2 shrink-0">
            <div key={activeId} className="min-w-0 flex-1 pr-1 sheet-swap-fade">
              <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-slate-500">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: spec.accentHex }}
                />
                <span className="truncate">{stop.discipline}</span>
              </div>
              <h2 className="font-display text-[15px] sm:text-base lg:text-lg font-semibold text-slate-900 leading-snug line-clamp-2 mt-0.5">
                {stop.title}
              </h2>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={cycleSnap}
                aria-label={snapDvh === 92 ? 'Shrink sheet' : 'Expand sheet'}
                title={snapDvh === 92 ? 'Shrink sheet' : 'Expand sheet'}
                className="lg:hidden w-9 h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors"
              >
                {snapDvh === 92 ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => handleCopy(deepLinkUrl, 'link')}
                aria-label="Copy link to this section"
                title="Copy shareable link"
                className="w-9 h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors"
              >
                {copiedKey === 'link' ? (
                  <Check className="w-3.5 h-3.5 text-[#0284C7]" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleAnimatedClose}
                aria-label="Close panel"
                className="w-9 h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Body with smooth momentum scrolling */}
          <div
            ref={bodyScrollRef}
            onTouchMove={(e) => e.stopPropagation()}
            className="drawer-scroll flex-1 overflow-y-auto overscroll-contain touch-pan-y px-4 pt-3 max-md:pb-[var(--body-pad-b)] md:pb-3 bg-white"
          >
            <div key={activeId} className="space-y-3.5 sheet-swap-fade">
            {stop.summaryText && (
              <p className="text-[15px] leading-[1.5] md:text-[13px] md:leading-relaxed text-slate-700">
                {stop.summaryText}
              </p>
            )}

            {stop.highlights && stop.highlights.length > 0 && (
              <div className="grid grid-cols-1 gap-2">
                {stop.highlights.map((h) => (
                  <div
                    key={h.label}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex items-baseline justify-between gap-2"
                  >
                    <span className="text-[11px] text-slate-600">{h.label}</span>
                    <span className="font-display text-sm font-bold text-[#0284C7] tabular-nums shrink-0">
                      {h.value}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {stop.isSummary && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenResume}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Open CV</span>
                </button>
                <a
                  href={RESUME_PDF_URL}
                  download={RESUME_PDF_FILENAME}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-medium transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  <span>PDF</span>
                </a>
              </div>
            )}

            {stop.entries && stop.entries.length > 0 && (
              <div className="divide-y divide-slate-200">
                {stop.entries.map((entry, idx) => (
                  <article key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <h3 className="font-display text-[13px] font-semibold text-slate-900 leading-snug">
                      {stop.id === 'certifications' && (
                        <Award className="inline w-3.5 h-3.5 text-[#0284C7] mr-1.5 -mt-0.5" />
                      )}
                      {stop.id === 'education' && (
                        <GraduationCap className="inline w-3.5 h-3.5 text-[#0284C7] mr-1.5 -mt-0.5" />
                      )}
                      {entry.heading}
                    </h3>
                    {entry.meta && (
                      <p className="text-[11px] font-medium text-[#0284C7] tabular-nums">
                        {entry.meta}
                      </p>
                    )}
                    <p className="text-[15px] leading-[1.5] md:text-xs md:leading-relaxed text-slate-600">{entry.detail}</p>
                  </article>
                ))}
              </div>
            )}

            {stop.skillBars && stop.skillBars.length > 0 && (
              <div className="space-y-3">
                {stop.skillBars.map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{bar.label}</span>
                      <span className="font-mono text-[11px] font-semibold text-[#0284C7] tabular-nums">
                        {bar.value}
                      </span>
                    </div>
                    {bar.sublabel && (
                      <p className="text-[11px] text-slate-500 leading-snug">{bar.sublabel}</p>
                    )}
                    <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0284C7]"
                        style={{ width: `${bar.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {stop.links && stop.links.length > 0 && (
              <div className="space-y-2.5">
                {stop.links.map((item) => (
                  <a
                    key={item.title}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 p-3 space-y-1 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-display text-xs font-semibold text-slate-900">
                        <BookOpen className="w-3.5 h-3.5 text-[#0284C7]" />
                        {item.title}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <p className="font-mono text-[10px] text-slate-500">{item.subtitle}</p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{item.description}</p>
                  </a>
                ))}
              </div>
            )}

            {stop.repoUrl && (
              <a
                href={stop.repoUrl.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] px-4 py-2.5 text-sm md:text-xs font-semibold text-white shadow-sm transition-colors"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Code2 className="w-4 h-4 md:w-3.5 md:h-3.5 text-sky-300 shrink-0" />
                  <span className="truncate">{stop.repoUrl.label}</span>
                </span>
                <ExternalLink className="w-4 h-4 md:w-3.5 md:h-3.5 text-slate-300 shrink-0" />
              </a>
            )}

            {stop.projects && stop.projects.length > 0 && (
              <div className="space-y-3">
                {stop.projects.map((proj) => {
                  const isPowerBi = proj.url.includes('app.powerbi.com/view');
                  const isMl = stop.id === 'ml-projects';
                  return (
                    <article
                      key={proj.title}
                      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                    >
                      <ProjectThumb
                        imageUrl={proj.imageUrl}
                        title={proj.title}
                        tool={proj.tool}
                        isMl={isMl}
                      />
                      <div className="p-3 space-y-2">
                        <TechTagChips tool={proj.tool} />
                        <h3 className="font-display text-[15px] md:text-[13px] font-semibold text-slate-900 leading-snug">
                          {proj.title}
                        </h3>
                        <ProjectDescription text={proj.description} />
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                          {isPowerBi && (
                            <button
                              type="button"
                              onClick={() => setLiveEmbed({ title: proj.title, url: proj.url })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0284C7]/10 hover:bg-[#0284C7]/20 text-[#0284C7] text-[11px] font-semibold transition-colors"
                            >
                              <MonitorPlay className="w-3 h-3" />
                              <span>Live Embed</span>
                            </button>
                          )}
                          <a
                            href={proj.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-900 hover:text-[#0284C7]"
                          >
                            <span>{isPowerBi ? 'Open' : proj.ctaLabel}</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {stop.isContactHub && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenContact()}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Message</span>
                  </button>
                  <a
                    href={RESUME_PDF_URL}
                    download={RESUME_PDF_FILENAME}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-medium transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    <span>CV PDF</span>
                  </a>
                </div>
                <div className="divide-y divide-slate-200 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => handleCopy(PROFILE.email, 'email')}
                    className="w-full py-2.5 flex items-center justify-between text-xs text-slate-800 hover:text-[#0284C7]"
                  >
                    <span className="truncate">{PROFILE.email}</span>
                    {copiedKey === 'email' ? (
                      <Check className="w-3.5 h-3.5 text-[#0284C7]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </button>
                  <a
                    href={`tel:${PROFILE.phone}`}
                    className="w-full py-2.5 flex items-center justify-between text-xs font-mono text-slate-800 hover:text-[#0284C7]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#0284C7]" />
                      {PROFILE.phone}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                  </a>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 flex items-center justify-between text-xs text-slate-800 hover:text-[#0284C7]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-[#0284C7]" />
                      WhatsApp
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                  </a>
                  <a
                    href={PROFILE.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 flex items-center justify-between text-xs text-slate-800 hover:text-[#0284C7]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Linkedin className="w-3.5 h-3.5 text-[#0284C7]" />
                      LinkedIn
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                  </a>
                </div>
              </div>
            )}
            </div>
          </div>

          {/* Slim Sticky Footer — Prev / Next Section (tablet & desktop) */}
          {nextSpec && prevSpec && (
            <div className="hidden md:flex sticky bottom-0 px-4 pb-[env(safe-area-inset-bottom)] border-t border-slate-200 bg-slate-50/95 backdrop-blur-sm items-center justify-between gap-3 shrink-0 min-h-[44px]">
              <button
                type="button"
                onClick={() => onLaunchNext(prevSpec.id)}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 h-11 lg:h-9 min-w-0 whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-[120px]">{prevSpec.tabLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => onLaunchNext(nextSpec.id)}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-900 hover:text-[#0284C7] h-11 lg:h-9 min-w-0 whitespace-nowrap"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: nextSpec.accentHex }}
                />
                <span className="truncate max-w-[140px] lg:max-w-none">{nextSpec.tabLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* Mobile Fixed Sticky Primary CTA + Pagination Dots (<768px) — stays pinned at bottom edge across GPU translate3d snap states */}
      <div
        style={{ transform: scrimVisible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)' }}
        className="no-print md:hidden fixed inset-x-0 bottom-0 z-40 px-4 pt-2.5 pb-[max(12px,env(safe-area-inset-bottom))] border-t border-slate-200 bg-white/99 flex flex-col gap-2 shadow-[0_-6px_20px_rgba(15,23,42,0.08)] transition-transform duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
      >
        {mobilePrimaryCta &&
          (mobilePrimaryCta.type === 'link' ? (
            <a
              href={mobilePrimaryCta.url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-11 px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              {mobilePrimaryCta.icon === 'code' ? (
                <Code2 className="w-4 h-4 text-sky-300 shrink-0" />
              ) : (
                <ExternalLink className="w-4 h-4 text-sky-300 shrink-0" />
              )}
              <span className="truncate">{mobilePrimaryCta.label}</span>
              <ArrowUpRight className="w-4 h-4 text-slate-300 shrink-0" />
            </a>
          ) : (
            <button
              type="button"
              onClick={mobilePrimaryCta.onClick}
              className="w-full h-11 px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              {mobilePrimaryCta.icon === 'file' ? (
                <FileText className="w-4 h-4 text-sky-300 shrink-0" />
              ) : (
                <Mail className="w-4 h-4 text-sky-300 shrink-0" />
              )}
              <span className="truncate">{mobilePrimaryCta.label}</span>
            </button>
          ))}
        <div
          className="flex items-center justify-center gap-1.5 py-0.5"
          role="tablist"
          aria-label="Portfolio sections"
        >
          {FLEET_TABS.map((item) => {
            const active = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={item.tabLabel}
                onClick={() => onLaunchNext(item.id)}
                style={active ? { backgroundColor: spec.accentHex } : undefined}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  active ? 'w-4' : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Live Interactive Power BI Report Modal */}
      {liveEmbed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Live Power BI Report: ${liveEmbed.title}`}
          className="no-print fixed inset-0 z-50 bg-slate-900/70 flex flex-col p-3 sm:p-6"
          onClick={() => setLiveEmbed(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full h-full max-w-6xl mx-auto rounded-2xl bg-white border border-slate-200 flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold text-[#0284C7]">Interactive Power BI Report</p>
                <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900 truncate">
                  {liveEmbed.title}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={liveEmbed.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-800"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">New Tab</span>
                </a>
                <button
                  type="button"
                  onClick={() => setLiveEmbed(null)}
                  aria-label="Close live Power BI preview"
                  className="w-9 h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100">
              <iframe
                src={liveEmbed.url}
                title={liveEmbed.title}
                className="w-full h-full border-0"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
