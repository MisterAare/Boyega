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
  const dragStartRef = useRef({ y: 0, startDvh: 68, dragging: false });

  const stop = useMemo(() => VILLAGE_STOPS.find((s) => s.id === tabId) ?? null, [tabId]);
  const specIdx = FLEET_TABS.findIndex((j) => j.id === tabId);
  const spec = specIdx >= 0 ? FLEET_TABS[specIdx] : null;
  const prevSpec = specIdx >= 0 ? FLEET_TABS[(specIdx - 1 + FLEET_TABS.length) % FLEET_TABS.length] : null;
  const nextSpec = specIdx >= 0 ? FLEET_TABS[(specIdx + 1) % FLEET_TABS.length] : null;

  useEffect(() => {
    if (!tabId) {
      setLiveEmbed(null);
      return;
    }
    setSnapDvh(68);
    setDragDvh(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        if (liveEmbed) setLiveEmbed(null);
        else onClose();
      } else if (!liveEmbed && e.key === 'ArrowRight' && nextSpec) {
        onLaunchNext(nextSpec.id);
      } else if (!liveEmbed && e.key === 'ArrowLeft' && prevSpec) {
        onLaunchNext(prevSpec.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tabId, onClose, liveEmbed, nextSpec, prevSpec, onLaunchNext]);

  const handleCopy = (val: string, key: string) => {
    if (navigator.clipboard) navigator.clipboard.writeText(val).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  if (!tabId || !stop || !spec) return null;

  const whatsappHref = `https://wa.me/${PROFILE.phone.replace(/[^0-9]/g, '')}`;
  const deepLinkUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}#tab=${tabId}` : '';

  const activeDvh = dragDvh ?? snapDvh;
  const cycleSnap = () => {
    setSnapDvh((prev) => (prev === 68 ? 92 : prev === 92 ? 45 : 68));
  };
  const onHandlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartRef.current.y = e.clientY;
    dragStartRef.current.startDvh = snapDvh;
    dragStartRef.current.dragging = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onHandlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current.dragging) return;
    const deltaPx = dragStartRef.current.y - e.clientY;
    const vh = Math.max(window.innerHeight, 1);
    const next = Math.max(36, Math.min(94, dragStartRef.current.startDvh + (deltaPx / vh) * 100));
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

  return (
    <>
      <div className="no-print pointer-events-none fixed inset-0 z-30 flex items-end justify-center lg:items-start lg:justify-end lg:pt-[72px] lg:pr-4 lg:pb-[88px]">
        <aside
          role="dialog"
          aria-modal="false"
          aria-label={`${stop.title} details`}
          style={{ ['--sheet-h' as string]: `${activeDvh}dvh` }}
          className={`pointer-events-auto w-full lg:w-[412px] h-[var(--sheet-h)] md:h-auto md:max-h-[76dvh] lg:max-h-full rounded-t-2xl lg:rounded-2xl bg-white/97 backdrop-blur-md border border-slate-200/90 text-slate-900 shadow-2xl flex flex-col overflow-hidden ${
            dragDvh === null ? 'transition-[height,max-height] duration-200 ease-out' : ''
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
            <div className="min-w-0 flex-1 pr-1">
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
                onClick={onClose}
                aria-label="Close panel"
                className="w-9 h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Body with smooth momentum scrolling */}
          <div className="drawer-scroll flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-3.5 bg-white">
            {stop.summaryText && (
              <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">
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
                    <p className="text-xs text-slate-600 leading-relaxed">{entry.detail}</p>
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
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-medium text-slate-800 transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Code2 className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                  <span className="truncate">{stop.repoUrl.label}</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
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
                      <div className="p-3 space-y-1.5">
                        <p className="font-mono text-[10px] font-medium text-[#0284C7]">{proj.tool}</p>
                        <h3 className="font-display text-xs sm:text-[13px] font-semibold text-slate-900 leading-snug">
                          {proj.title}
                        </h3>
                        <p className="text-[11px] text-slate-600 leading-relaxed">{proj.description}</p>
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

          {/* Slim Sticky Footer — Prev / Next Section (44px tall) */}
          {nextSpec && prevSpec && (
            <div className="sticky bottom-0 px-4 pb-[env(safe-area-inset-bottom)] border-t border-slate-200 bg-slate-50/95 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0 min-h-[44px]">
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
