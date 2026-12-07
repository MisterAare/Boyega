import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Mail, Phone, Printer, Search, X } from 'lucide-react';
import { PROFILE, VILLAGE_STOPS } from '../data/villageData';
import { EraTheme } from '../utils/townTheme';

interface ResumeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJumpToStop: (stopId: string) => void;
  theme: EraTheme;
}

type TrackFilter = 'all' | 'bi-experience' | 'data-analyst' | 'market-intel';

export function ResumeModal({ isOpen, onClose, onJumpToStop, theme }: ResumeModalProps) {
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('all');
  const [query, setQuery] = useState('');
  const [copiedCv, setCopiedCv] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const stopMap = useMemo(() => new Map(VILLAGE_STOPS.map((s) => [s.id, s])), []);
  const summaryStop = stopMap.get('summary');
  const techStop = stopMap.get('tech-core');
  const educationStop = stopMap.get('education');
  const certsStop = stopMap.get('certifications');
  const skillsStop = stopMap.get('skills');
  const hobbiesStop = stopMap.get('hobbies');

  const experienceTracks = useMemo(() => {
    const order: ('bi-experience' | 'market-intel' | 'data-analyst')[] = [
      'bi-experience',
      'market-intel',
      'data-analyst',
    ];
    const q = query.trim().toLowerCase();
    return order
      .filter((id) => trackFilter === 'all' || trackFilter === id)
      .map((id) => stopMap.get(id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .map((stop) => ({
        stop,
        entries: (stop.entries ?? []).filter((entry) => {
          if (!q) return true;
          return `${entry.heading} ${entry.meta ?? ''} ${entry.detail}`.toLowerCase().includes(q);
        }),
      }))
      .filter((g) => g.entries.length > 0);
  }, [stopMap, trackFilter, query]);

  const plainTextResume = useMemo(() => {
    const lines: string[] = [
      `${PROFILE.name} — ${PROFILE.role}`,
      `${PROFILE.location}`,
      `Phone: ${PROFILE.phone} | Email: ${PROFILE.email} | LinkedIn: ${PROFILE.linkedin}`,
      '',
      'SUMMARY',
      summaryStop?.summaryText ?? '',
      '',
      'EXPERIENCE',
    ];
    for (const id of ['bi-experience', 'market-intel', 'data-analyst'] as const) {
      const s = stopMap.get(id);
      if (!s?.entries) continue;
      lines.push(`[${s.title}]`);
      for (const e of s.entries) {
        lines.push(`- ${e.heading}${e.meta ? ` (${e.meta})` : ''}: ${e.detail}`);
      }
      lines.push('');
    }
    if (educationStop?.entries) {
      lines.push('EDUCATION');
      educationStop.entries.forEach((e) => lines.push(`- ${e.heading} — ${e.meta ?? ''}: ${e.detail}`));
      lines.push('');
    }
    if (certsStop?.entries) {
      lines.push('CERTIFICATIONS');
      certsStop.entries.forEach((e) => lines.push(`- ${e.heading} (${e.detail})`));
      lines.push('');
    }
    if (skillsStop?.skillBars) {
      lines.push('SKILLS');
      skillsStop.skillBars.forEach((b) => lines.push(`- ${b.label} (${b.value}): ${b.sublabel ?? ''}`));
    }
    return lines.join('\n');
  }, [summaryStop, stopMap, educationStop, certsStop, skillsStop]);

  if (!isOpen) return null;

  const handleCopyResume = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(plainTextResume).catch(() => {});
    }
    setCopiedCv(true);
    setTimeout(() => setCopiedCv(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="resume-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-4xl max-h-[92dvh] flex flex-col ${theme.surfaceBg} border ${theme.border} rounded-2xl shadow-2xl overflow-hidden print-sheet`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Toolbar (hidden when printing) */}
        <div
          className={`no-print px-4 sm:px-6 py-3 border-b ${theme.border} ${theme.panelBg} flex flex-wrap items-center justify-between gap-2.5 shrink-0`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold text-white ${theme.accentBg}`}
            >
              CV
            </span>
            <span className={`font-display text-sm sm:text-base font-semibold ${theme.ink} truncate`}>
              Curriculum Vitae
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCopyResume}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-medium border ${theme.border} ${theme.softBg} ${theme.softHover} ${theme.ink} transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
            >
              {copiedCv ? <Check className={`w-3.5 h-3.5 ${theme.accentText}`} /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCv ? 'Copied CV' : 'Copy Text'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-medium text-white ${theme.accentBg} ${theme.accentHoverBg} transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close resume view"
              className={`w-9 h-9 rounded-lg border ${theme.border} flex items-center justify-center ${theme.ink} ${theme.softHover} transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filter & Search Sub-Bar (hidden when printing) */}
        <div
          className={`no-print px-4 sm:px-6 py-2.5 border-b ${theme.border} ${theme.surfaceBg} flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0`}
        >
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
            {(
              [
                { id: 'all', label: 'All Experience' },
                { id: 'bi-experience', label: 'BI Analytics' },
                { id: 'market-intel', label: 'Market Intel' },
                { id: 'data-analyst', label: 'Data Analyst' },
              ] as const
            ).map((tab) => {
              const active = trackFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTrackFilter(tab.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                    active ? `${theme.accentBg} text-white` : `${theme.ink} ${theme.softHover}`
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-56 shrink-0">
            <Search className={`w-3.5 h-3.5 ${theme.mutedInk} absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none`} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter roles, SQL, Prophet..."
              aria-label="Filter experience entries"
              className={`w-full pl-8 pr-3 py-1.5 text-xs ${theme.panelBg} border ${theme.border} rounded-lg ${theme.ink} focus:outline-none focus:ring-2 ${theme.ringFocus}`}
            />
          </div>
        </div>

        {/* Scrollable Printable Document Body */}
        <div className="drawer-scroll flex-1 overflow-y-auto px-4 sm:px-8 py-5 sm:py-6 space-y-6 bg-white">
          {/* Document Header */}
          <header className="pb-4 border-b border-neutral-200 flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <h1 id="resume-modal-title" className="font-display text-2xl sm:text-3xl font-bold text-neutral-900 tracking-tight">
                {PROFILE.name}
              </h1>
              <p className={`text-sm sm:text-base font-medium ${theme.accentText} mt-0.5`}>
                {PROFILE.role}
              </p>
              <p className="text-xs text-neutral-500 mt-1">{PROFILE.location}</p>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-700">
              <a href={`mailto:${PROFILE.email}`} className="inline-flex items-center gap-1.5 hover:underline">
                <Mail className="w-3.5 h-3.5" />
                {PROFILE.email}
              </a>
              <a href={`tel:${PROFILE.phone}`} className="inline-flex items-center gap-1.5 font-mono tabular-nums hover:underline">
                <Phone className="w-3.5 h-3.5" />
                {PROFILE.phone}
              </a>
              <a
                href={PROFILE.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium hover:underline"
              >
                LinkedIn <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </header>

          {/* Summary & Impact KPIs */}
          {summaryStop && (
            <section className="space-y-3">
              <h2 className="font-mono text-[11px] uppercase tracking-wider text-neutral-500 font-semibold">
                Executive Summary
              </h2>
              <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed">
                {summaryStop.summaryText}
              </p>
              {summaryStop.highlights && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  {summaryStop.highlights.map((h) => (
                    <div key={h.label} className="rounded-xl border border-neutral-200 bg-neutral-50/70 px-3.5 py-2.5">
                      <div className={`font-display text-base sm:text-lg font-bold ${theme.accentText} tabular-nums`}>
                        {h.value}
                      </div>
                      <div className="text-[11px] text-neutral-600 mt-0.5">{h.label}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Experience Tracks */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[11px] uppercase tracking-wider text-neutral-500 font-semibold">
                Career Experience
              </h2>
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setTrackFilter('all');
                  }}
                  className="no-print text-xs font-medium text-neutral-500 hover:text-neutral-900 underline"
                >
                  Clear filters
                </button>
              )}
            </div>

            {experienceTracks.length === 0 ? (
              <p className="text-xs sm:text-sm text-neutral-500 py-4 text-center border border-dashed border-neutral-200 rounded-xl">
                No roles matched &ldquo;{query}&rdquo;. Try clearing the search filter.
              </p>
            ) : (
              <div className="space-y-4">
                {experienceTracks.map(({ stop, entries }) => (
                  <div key={stop.id} className="space-y-2.5">
                    <div className="flex items-center justify-between border-b border-neutral-100 pb-1">
                      <h3 className="font-display text-sm font-semibold text-neutral-900">
                        {stop.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onJumpToStop(stop.id);
                        }}
                        className={`no-print text-[11px] font-medium ${theme.accentText} hover:underline`}
                      >
                        Visit in 3D Town →
                      </button>
                    </div>
                    <div className="space-y-2">
                      {entries.map((entry) => (
                        <article key={entry.heading} className="rounded-xl border border-neutral-200 px-3.5 py-2.5">
                          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5">
                            <h4 className="font-display text-xs sm:text-sm font-semibold text-neutral-900">
                              {entry.heading}
                            </h4>
                            {entry.meta && (
                              <span className="font-mono text-[11px] text-neutral-500 shrink-0">
                                {entry.meta}
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-[13px] text-neutral-700 leading-relaxed mt-1">
                            {entry.detail}
                          </p>
                        </article>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Technical Core & Skills + Education & Certifications */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className="space-y-3">
              <h2 className="font-mono text-[11px] uppercase tracking-wider text-neutral-500 font-semibold">
                Core Capabilities &amp; Stack
              </h2>
              {techStop?.entries && (
                <div className="space-y-2">
                  {techStop.entries.map((e) => (
                    <div key={e.heading} className="rounded-xl border border-neutral-200 px-3.5 py-2.5">
                      <div className="font-display text-xs font-semibold text-neutral-900">{e.heading}</div>
                      <p className="text-xs text-neutral-600 leading-relaxed mt-0.5">{e.detail}</p>
                    </div>
                  ))}
                </div>
              )}
              {skillsStop?.skillBars && (
                <div className="rounded-xl border border-neutral-200 px-3.5 py-3 space-y-2">
                  {skillsStop.skillBars.map((b) => (
                    <div key={b.label} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-medium text-neutral-900">{b.label}</span>
                        <span className={`font-mono font-semibold tabular-nums ${theme.accentText}`}>
                          {b.value}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-neutral-100 overflow-hidden">
                        <div className={`h-full rounded-full ${theme.accentBg}`} style={{ width: `${b.percent}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="font-mono text-[11px] uppercase tracking-wider text-neutral-500 font-semibold">
                Education &amp; Certifications
              </h2>
              {educationStop?.entries && (
                <div className="space-y-2">
                  {educationStop.entries.map((e) => (
                    <div key={e.heading} className="rounded-xl border border-neutral-200 px-3.5 py-2.5">
                      <div className="font-display text-xs sm:text-sm font-semibold text-neutral-900">
                        {e.heading}
                      </div>
                      {e.meta && <div className="font-mono text-[11px] text-neutral-500">{e.meta}</div>}
                      <p className="text-xs text-neutral-600 mt-1 leading-relaxed">{e.detail}</p>
                    </div>
                  ))}
                </div>
              )}
              {certsStop?.entries && (
                <div className="rounded-xl border border-neutral-200 px-3.5 py-3">
                  <div className="font-display text-xs font-semibold text-neutral-900 mb-2">
                    Verified Credentials
                  </div>
                  <ul className="space-y-1.5 text-xs">
                    {certsStop.entries.map((c) => (
                      <li key={c.heading} className="flex items-baseline justify-between gap-2 border-b border-neutral-100 last:border-0 pb-1 last:pb-0">
                        <span className="text-neutral-800 font-medium">{c.heading}</span>
                        <span className="font-mono text-[11px] text-neutral-500 shrink-0">{c.detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {hobbiesStop?.links && (
                <div className="rounded-xl border border-neutral-200 px-3.5 py-3 space-y-1.5">
                  <div className="font-display text-xs font-semibold text-neutral-900">
                    Publications &amp; Side Projects
                  </div>
                  {hobbiesStop.links.map((item) => (
                    <a
                      key={item.url}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 text-xs text-neutral-700 hover:underline py-0.5"
                    >
                      <span>
                        <strong className="font-medium text-neutral-900">{item.title}</strong> · {item.subtitle}
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
