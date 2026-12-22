import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  FileText,
  FolderGit2,
  MapPin,
  MessageSquare,
  Sparkles,
  X,
} from 'lucide-react';
import { PROFILE, VILLAGE_STOPS } from '../data/villageData';
import { EraTheme } from '../utils/townTheme';

interface PortfolioIndexModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: EraTheme;
  onJumpToStop: (stopId: string) => void;
  onOpenResume: () => void;
  onOpenContact: () => void;
}

type ToolFilter = 'all' | 'power-bi' | 'python-ml' | 'tableau-excel' | 'analytics';
type RoleTrack = 'bi' | 'ds' | 'product' | 'market';

const IMPACT_METRICS = [
  { value: '₦100M', label: 'Bad loans recovered', context: '<3 mos via RFM analytics' },
  { value: '₦1B+', label: 'Monthly lending scope', context: 'ETL & warehouse delivery' },
  { value: '15%', label: 'Stock-outs & churn cut', context: 'Prophet & behavior models' },
  { value: '+12%', label: 'Conversion lift', context: 'A/B/C experimentation' },
  { value: '+90%', label: 'Team data literacy', context: 'Client BI enablement' },
  { value: '80%', label: 'Faster SQL reporting', context: 'Automated pipelines' },
];

const ROLE_PITCHES: Record<RoleTrack, { label: string; headline: string; body: string }> = {
  bi: {
    label: 'BI Analyst',
    headline: 'Executive BI & Lending Analytics',
    body: `Hi — I'm ${PROFILE.name}, a Business Intelligence & Data Analyst with 6+ years turning raw SQL, MongoDB, and ERP data into executive Power BI, Metabase, and Looker Studio dashboards. Recently I led RFM lending analytics recovering ~₦100M in bad loans (<3 months), delivered ETL/warehouse pipelines across ₦1B+/mo lending portfolios (including Sparkle MFB & Oxygen MFB), and lifted team data literacy by 90%. Portfolio: ${typeof window !== 'undefined' ? window.location.origin : ''}#stop=bi-experience`,
  },
  ds: {
    label: 'Data Scientist',
    headline: 'Forecasting, ML & Experimentation',
    body: `Hi — I'm ${PROFILE.name}, a Data Scientist & Analyst specializing in demand forecasting (Prophet, LSTM), churn prediction, and A/B/C experimentation. I've cut stock-outs by 15%, reduced customer churn by 15%, lifted in-app conversion by 12%, and deployed Python/Flask ML models end-to-end. DeepLearning.AI (Stanford) & Azure ML certified. Portfolio: ${typeof window !== 'undefined' ? window.location.origin : ''}#stop=ml-projects`,
  },
  product: {
    label: 'Product Analyst',
    headline: 'Pricing, Funnels & Growth Analytics',
    body: `Hi — I'm ${PROFILE.name}, a Data & Product Analyst who partners directly with Product, Engineering, and Growth teams. At GoLemon Tech I built KPI frameworks, ran multivariate experiments (+12% conversion), lifted AOV by 9%, and cut reporting latency from 30m to <5m with near-real-time MongoDB/Metabase pipelines. Portfolio: ${typeof window !== 'undefined' ? window.location.origin : ''}#stop=data-analyst`,
  },
  market: {
    label: 'Market Intel',
    headline: 'Competitive & Pricing Research',
    body: `Hi — I'm ${PROFILE.name}, a Market Intelligence & Research Analyst bridging commercial field research with quantitative pricing models. I conducted port-level raw material landing cost research at the Nigerian Ports Authority (NPA), tracked competitor plant expansion and pricing, and guided commercial pricing strategy (+9% AOV). Portfolio: ${typeof window !== 'undefined' ? window.location.origin : ''}#stop=market-intel`,
  },
};

export function PortfolioIndexModal({
  isOpen,
  onClose,
  theme,
  onJumpToStop,
  onOpenResume,
  onOpenContact,
}: PortfolioIndexModalProps) {
  const [filter, setFilter] = useState<ToolFilter>('all');
  const [roleTrack, setRoleTrack] = useState<RoleTrack>('bi');
  const [copiedPitch, setCopiedPitch] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const projects = useMemo(() => {
    const list: {
      stopId: string;
      stopLabel: string;
      title: string;
      tool: string;
      description: string;
      imageUrl?: string;
      url: string;
      ctaLabel: string;
      isMl: boolean;
    }[] = [];

    for (const stop of VILLAGE_STOPS) {
      if (!stop.projects) continue;
      for (const proj of stop.projects) {
        list.push({
          ...proj,
          stopId: stop.id,
          stopLabel: stop.shortLabel,
          isMl: stop.id === 'ml-projects',
        });
      }
    }
    return list;
  }, []);

  const filteredProjects = useMemo(() => {
    if (filter === 'all') return projects;
    return projects.filter((p) => {
      const t = `${p.tool} ${p.title} ${p.description}`.toLowerCase();
      if (filter === 'power-bi') return t.includes('power bi');
      if (filter === 'python-ml') return t.includes('python') || t.includes('lstm') || t.includes('scikit');
      if (filter === 'tableau-excel') return t.includes('tableau') || t.includes('excel');
      if (filter === 'analytics') return t.includes('a/b') || t.includes('cltv') || t.includes('churn') || t.includes('supply chain');
      return true;
    });
  }, [projects, filter]);

  const experienceStops = useMemo(
    () =>
      ['bi-experience', 'data-analyst', 'market-intel']
        .map((id) => VILLAGE_STOPS.find((s) => s.id === id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s)),
    [],
  );

  if (!isOpen) return null;

  const currentPitch = ROLE_PITCHES[roleTrack];

  const handleCopyPitch = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(currentPitch.body).catch(() => {});
    }
    setCopiedPitch(true);
    setTimeout(() => setCopiedPitch(false), 1800);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="index-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] ${theme.surfaceBg} border-0 sm:border ${theme.border} rounded-none sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`px-4 sm:px-6 py-4 border-b ${theme.border} ${theme.panelBg} flex items-start justify-between gap-4 shrink-0`}>
          <div className="min-w-0">
            <p className={`text-[11px] font-mono ${theme.accentText} uppercase tracking-wider font-semibold`}>
              Fast-Read Portfolio Directory
            </p>
            <h2
              id="index-modal-title"
              className={`font-display text-lg sm:text-2xl font-bold ${theme.ink} mt-0.5 leading-tight`}
            >
              {PROFILE.name} — Impact &amp; Projects
            </h2>
            <p className={`text-xs sm:text-sm ${theme.mutedInk} mt-0.5`}>
              {PROFILE.location} · Skip straight to metrics, dashboards, code, or tailored outreach.
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenResume();
              }}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border ${theme.border} ${theme.softBg} ${theme.ink} ${theme.softHover} text-xs font-medium transition-colors`}
            >
              <FileText className="w-3.5 h-3.5" />
              CV / Print
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenContact();
              }}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 h-9 rounded-lg ${theme.accentBg} ${theme.accentHoverBg} text-white text-xs font-semibold transition-colors`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Contact
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close portfolio index"
              className={`w-9 h-9 rounded-lg border ${theme.border} inline-flex items-center justify-center ${theme.ink} ${theme.softHover} transition-colors`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="drawer-scroll flex-1 overflow-y-auto px-3.5 sm:px-6 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:py-5 space-y-5 sm:space-y-6">
          {/* Mobile Quick Actions */}
          <div className="flex sm:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenResume();
              }}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl border ${theme.border} ${theme.softBg} ${theme.ink} text-xs font-medium`}
            >
              <FileText className="w-3.5 h-3.5" />
              CV / Print
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenContact();
              }}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl ${theme.accentBg} text-white text-xs font-semibold`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Contact
            </button>
          </div>

          {/* Business Impact Summary Strip */}
          <section aria-label="Quantified business impact">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5">
              {IMPACT_METRICS.map((m) => (
                <div
                  key={m.label}
                  className={`rounded-xl ${theme.panelBg} border ${theme.border} px-3 py-2.5`}
                >
                  <div className={`font-display text-lg sm:text-xl font-bold ${theme.accentText} tabular-nums`}>
                    {m.value}
                  </div>
                  <div className={`text-[11px] font-semibold ${theme.ink} leading-snug mt-0.5`}>
                    {m.label}
                  </div>
                  <div className={`text-[10px] ${theme.mutedInk} mt-0.5 leading-snug`}>
                    {m.context}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 1-Click Outreach Pitch Generator (makes Aare's job applications effortless) */}
          <section className={`rounded-2xl ${theme.softBg} border ${theme.border} p-4 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className={`w-4 h-4 ${theme.accentText} shrink-0`} />
                <div className="min-w-0">
                  <h3 className={`font-display text-sm font-semibold ${theme.ink}`}>
                    1-Click Role Summary &amp; Intro Copy
                  </h3>
                  <p className={`text-[11px] ${theme.mutedInk}`}>
                    Pick a target role to copy a concise, metrics-backed intro linking straight to the matching 3D district.
                  </p>
                </div>
              </div>
              <div className={`inline-flex flex-wrap gap-1 p-0.5 rounded-lg ${theme.panelBg} border ${theme.border}`}>
                {(Object.keys(ROLE_PITCHES) as RoleTrack[]).map((rk) => (
                  <button
                    key={rk}
                    type="button"
                    onClick={() => {
                      setRoleTrack(rk);
                      setCopiedPitch(false);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                      roleTrack === rk ? `${theme.accentBg} text-white` : `${theme.ink} ${theme.softHover}`
                    }`}
                  >
                    {ROLE_PITCHES[rk].label}
                  </button>
                ))}
              </div>
            </div>
            <div className={`rounded-xl ${theme.panelBg} border ${theme.border} p-3 flex flex-col sm:flex-row sm:items-center gap-3`}>
              <div className="min-w-0 flex-1">
                <div className={`text-[11px] font-semibold ${theme.accentText}`}>
                  {currentPitch.headline}
                </div>
                <p className={`text-xs ${theme.ink} opacity-85 leading-relaxed mt-1`}>
                  {currentPitch.body}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyPitch}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl text-xs font-semibold shrink-0 transition-colors ${
                  copiedPitch
                    ? 'bg-emerald-600 text-white'
                    : `${theme.accentBg} ${theme.accentHoverBg} text-white`
                }`}
              >
                {copiedPitch ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPitch ? 'Copied Pitch!' : 'Copy Intro'}</span>
              </button>
            </div>
          </section>

          {/* Filterable Dashboards & ML Projects Grid */}
          <section className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className={`font-display text-base sm:text-lg font-semibold ${theme.ink}`}>
                Dashboards &amp; ML Projects ({filteredProjects.length})
              </h3>
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {(
                  [
                    ['all', 'All'],
                    ['power-bi', 'Power BI'],
                    ['python-ml', 'Python & ML'],
                    ['tableau-excel', 'Tableau / Excel'],
                    ['analytics', 'Growth & Ops'],
                  ] as [ToolFilter, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFilter(id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap ${
                      filter === id
                        ? `${theme.accentBg} border-transparent text-white`
                        : `${theme.panelBg} ${theme.border} ${theme.ink} ${theme.softHover}`
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredProjects.map((proj) => (
                <article
                  key={proj.title}
                  className={`rounded-xl ${theme.panelBg} border ${theme.border} overflow-hidden flex flex-col shadow-sm hover:shadow-md transition-shadow`}
                >
                  {proj.imageUrl && (
                    <div className="aspect-[16/9] w-full bg-neutral-100 border-b border-neutral-200 overflow-hidden">
                      <img
                        src={proj.imageUrl}
                        alt={`${proj.title} preview`}
                        loading="lazy"
                        onError={(e) => {
                          const p = e.currentTarget.parentElement;
                          if (p) p.style.display = 'none';
                        }}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  )}
                  <div className="p-3.5 flex-1 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md ${theme.softBg} ${theme.accentText} font-mono text-[10px] font-semibold`}
                      >
                        {proj.isMl ? <FolderGit2 className="w-3 h-3" /> : <BarChart3 className="w-3 h-3" />}
                        {proj.tool}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onJumpToStop(proj.stopId);
                        }}
                        className={`inline-flex items-center gap-1 text-[10px] font-medium ${theme.mutedInk} hover:underline shrink-0`}
                      >
                        <MapPin className="w-3 h-3" />
                        3D Stop
                      </button>
                    </div>
                    <h4 className={`font-display text-sm font-semibold ${theme.ink} leading-snug`}>
                      {proj.title}
                    </h4>
                    <p className={`text-xs ${theme.ink} opacity-80 leading-relaxed flex-1`}>
                      {proj.description}
                    </p>
                    <a
                      href={proj.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`mt-1 inline-flex items-center justify-center gap-1.5 px-3 min-h-[34px] rounded-lg ${theme.accentBg} ${theme.accentHoverBg} text-white text-xs font-medium transition-colors`}
                    >
                      <span>{proj.ctaLabel}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Experience Snapshot */}
          <section className="space-y-3">
            <h3 className={`font-display text-base sm:text-lg font-semibold ${theme.ink}`}>
              Experience Tracks
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {experienceStops.map((stop) => (
                <div
                  key={stop.id}
                  className={`rounded-xl ${theme.panelBg} border ${theme.border} p-3.5 flex flex-col gap-2`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-mono text-[10px] font-semibold ${theme.accentText}`}>
                      Stop {stop.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onJumpToStop(stop.id);
                      }}
                      className={`inline-flex items-center gap-1 text-[11px] font-medium ${theme.accentText} hover:underline`}
                    >
                      <MapPin className="w-3 h-3" />
                      Visit in 3D
                    </button>
                  </div>
                  <h4 className={`font-display text-sm font-semibold ${theme.ink}`}>
                    {stop.title}
                  </h4>
                  <p className={`text-[11px] ${theme.mutedInk}`}>{stop.discipline}</p>
                  <p className={`text-xs ${theme.ink} opacity-80 leading-relaxed flex-1`}>
                    {stop.entries?.[0]?.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
