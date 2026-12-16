import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Mail, Phone, Printer, Search, X } from 'lucide-react';
import { PROFILE, VILLAGE_STOPS } from '../data/villageData';
import { EraTheme } from '../utils/townTheme';

interface ResumeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJumpToStop: (stopId: string) => void;
  theme: EraTheme;
}

type TrackFilter = 'all' | 'bi-experience' | 'market-intel' | 'data-analyst';

interface CvClientEngagement {
  client: string;
  detail: string;
}

interface CvExperienceItem {
  id: string;
  track: Exclude<TrackFilter, 'all'>;
  stopId: string;
  stopLabel: string;
  role: string;
  company: string;
  period: string;
  bullets: string[];
  clientEngagements?: CvClientEngagement[];
}

interface CvSkillGroup {
  category: string;
  items: string;
}

const RESUME_PDF_URL = `${import.meta.env.BASE_URL}assets/aistudio/Boyega_Resume_cb62e6a9.pdf`;
const RESUME_PDF_FILENAME = 'Aare_Adegboyega_Waris_Resume.pdf';

const FULL_CV_EXPERIENCE: CvExperienceItem[] = [
  {
    id: 'izifin',
    track: 'bi-experience',
    stopId: 'bi-experience',
    stopLabel: 'BI Analytics',
    role: 'Business Intelligence & Data Analyst',
    company: 'IziFin Technologies',
    period: 'Sep 2026 – Present (Hybrid)',
    bullets: [
      'Lead business intelligence delivery for internal operations and client organizations across fintech, retail, and healthcare, translating business requirements into analytical solutions, management reports, and performance dashboards.',
      'Developed customer segmentation and RFM-based lending analytics to support collections and recovery initiatives, contributing to the recovery of approximately ₦100 million in bad loans in less than three months.',
      'Coordinated the delivery of data warehouse, ETL, and dashboard solutions for a lending fintech with monthly outstanding portfolio balances exceeding ₦1 billion, working with data and software engineers to improve access to reliable portfolio information.',
      'Build and maintain business performance dashboards for management, product, marketing, sales, and operations teams, tracking key performance indicators and translating business trends into actionable insights.',
      'Develop loan portfolio and credit performance analytics for lending clients, monitoring 30+, 60+, and 90+ Days Past Due (DPD), default rates, loan application decisions, rejection rates and reasons, and monthly loan and interest performance.',
      'Use advanced SQL to extract, transform, analyze, and reconcile data from existing data warehouses and relational databases, performing data quality checks to support lending analysis, operational investigations, and accurate reporting.',
      'Automate recurring reports and analytical workflows, while coordinating batch and streaming data pipeline implementations across AWS and GCP to improve reporting efficiency and data accessibility.',
      'Facilitate BI training and stakeholder enablement for client teams, contributing to an estimated 90% improvement in data literacy among team leads, while collaborating with in-house data teams and business stakeholders to deliver analytical solutions.',
    ],
    clientEngagements: [
      {
        client: 'Sparkle Microfinance Bank Limited',
        detail:
          'Developed loan portfolio monitoring dashboards covering delinquency analysis, default rates, loan application decisions, rejection rates and reasons, and monthly loan and interest performance.',
      },
      {
        client: 'Oxygen Microfinance Bank',
        detail:
          'Provided embedded business intelligence and data analytics support, delivering loan performance monitoring and reporting solutions to improve portfolio visibility and support operational decision-making.',
      },
      {
        client: 'Retail & Healthcare Clients',
        detail:
          "Delivered business performance dashboards to monitor business activity, transaction volumes, service adoption, and revenue generation. Supported reporting and commission tracking across IziFin's BNPL and Mimic services.",
      },
    ],
  },
  {
    id: 'unikem',
    track: 'market-intel',
    stopId: 'market-intel',
    stopLabel: 'Market Intel',
    role: 'Market Intelligence & Research Analyst',
    company: 'Unikem & Unicane Industries Ltd',
    period: 'Aug 2026 – Sep 2026 (Contract)',
    bullets: [
      'Conducted market research at the Nigerian Ports Authority (NPA), gathering market and industry information to support commercial planning and decision-making.',
      'Monitored competitor pricing and analysed the landing costs of raw materials used in ethanol and CO₂ production, providing insights to support procurement and pricing decisions.',
      'Tracked competitor plant developments, including facilities under construction, monitoring project progress and providing updates on industry expansion activities.',
      'Researched emerging market trends and evaluated potential business opportunities to support market expansion and commercial growth.',
      'Consolidated market intelligence findings into reports and updates to support management and commercial decision-making.',
    ],
  },
  {
    id: 'golemon',
    track: 'data-analyst',
    stopId: 'data-analyst',
    stopLabel: 'Data Analyst',
    role: 'Data & Product Analyst',
    company: 'GoLemon Tech',
    period: 'Jan 2024 – July 2026 (Remote)',
    bullets: [
      'Partnered with Product, Engineering, Growth, and Customer Experience teams to define KPI frameworks and analyze pricing performance, customer behavior, demand forecasting, conversion, and customer experience.',
      'Conducted product, customer, pricing, market, and competitor analysis to identify trends, uncover growth opportunities, and support product strategy and business decisions.',
      'Built predictive demand forecasting models that reduced stock-outs by 15% and informed pricing and inventory strategies.',
      'Developed interactive dashboards in Metabase and Looker Studio, enabling stakeholders to monitor product, operational, commercial, and business KPIs in real time.',
      'Designed, executed, and evaluated A/B, A/B/C, and multivariate experiments, increasing in-app conversion by 12%.',
      'Built reusable SQL and Python workflows and a near-real-time analytics pipeline integrating MongoDB, Metabase, and Google Sheets, reducing reporting latency from 30 minutes to under 5 minutes while improving reporting reliability.',
      'Performed customer segmentation, behavioral analysis, and user journey analysis, increasing Average Order Value by 9% and supporting personalized pricing and customer engagement strategies.',
      'Presented actionable insights and recommendations to Product, Growth, and business stakeholders, influencing roadmap prioritization, pricing optimization, and commercial strategy.',
      'Partnered with Engineering to validate APIs using Postman, improving data quality and supporting reliable product releases.',
    ],
  },
  {
    id: 'yetroselane',
    track: 'data-analyst',
    stopId: 'data-analyst',
    stopLabel: 'Data Analyst',
    role: 'Data Analyst',
    company: 'Yetroselane Fashion Limited',
    period: 'Aug 2022 – Sep 2023 (Hybrid)',
    bullets: [
      'Developed interactive Power BI dashboards tracking customer behavior, revenue, campaign performance, operational KPIs, and business performance, enabling data-driven decision-making.',
      'Designed advanced SQL queries and automated reporting workflows, improving reporting efficiency by 80% while increasing data accuracy and accessibility.',
      'Performed customer behavior analysis, anomaly detection, and trend analysis to identify churn drivers, contributing to a 15% reduction in customer churn.',
      'Delivered actionable business intelligence through revenue, campaign, and market performance analysis, influencing commercial strategy and supporting 20% year-over-year revenue growth.',
    ],
  },
  {
    id: 'brilliant-coats',
    track: 'data-analyst',
    stopId: 'data-analyst',
    stopLabel: 'Data Analyst',
    role: 'Data Analyst',
    company: 'Brilliant Coats Industry',
    period: 'Dec 2019 – May 2022 (On-site)',
    bullets: [
      'Developed Python (Prophet) forecasting models to optimize inventory planning, reducing overstock costs by 12% and improving demand forecasting accuracy.',
      'Performed statistical analysis, root cause analysis, and anomaly detection to identify operational inefficiencies, improving process efficiency by 10%.',
      'Developed Power BI dashboards integrating SAP ERP data, enabling real-time operational reporting, KPI monitoring, and data-driven decision-making.',
    ],
  },
];

const FULL_CV_SKILLS: CvSkillGroup[] = [
  {
    category: 'Data Analysis & Modeling',
    items:
      'Statistical Analysis, Predictive Modeling, Forecasting, Customer Segmentation, RFM Analysis, Credit & Lending Analytics, Portfolio Monitoring',
  },
  {
    category: 'Product & Business Analytics',
    items:
      'Product Analytics, Business Intelligence, KPI Development, A/B Testing, Pricing Analytics, Revenue Analysis, Customer & Transaction Analytics',
  },
  {
    category: 'Programming & Databases',
    items:
      'Python, Advanced SQL, MongoDB, ETL, Data Extraction & Transformation, Data Reconciliation, Data Quality Assurance, API Testing & Validation (Postman)',
  },
  {
    category: 'BI & Data Visualization',
    items:
      'Power BI, Metabase, Looker Studio, Dashboard Development, KPI Reporting, Executive Reporting, Portfolio Performance Dashboards, Data Storytelling',
  },
  {
    category: 'Cloud & Data Operations',
    items:
      'AWS, GCP, Data Pipeline Coordination, Batch & Streaming Data Workflows, Reporting Automation, Data Warehouse Operations',
  },
  {
    category: 'Stakeholder Collaboration',
    items:
      'Cross-functional Collaboration, Product & Engineering Partnership, Client-facing Analytics, Embedded BI Consulting, Stakeholder Management, BI Training & Data Literacy',
  },
];

const FULL_CV_CERTIFICATIONS: string[] = [
  'Machine Learning Specialization – DeepLearning.AI (Stanford)',
  'Microsoft Power BI Data Analyst Professional',
  'Microsoft Azure Machine Learning for Data Scientists',
  'Google Analytics (GA4) Certification',
  'Google Business Intelligence Professional',
  'Report Automation in Modern Excel - dbrownconsulting',
];

const FULL_CV_EDUCATION: string[] = [
  'Master of Information Technology (MIT) – Miva Open University, Lagos State, Nigeria.',
  'BSc, Zoology – University of Ilorin, Kwara State, Nigeria.',
];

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
  const hobbiesStop = stopMap.get('hobbies');

  const filteredExperience = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FULL_CV_EXPERIENCE.filter((item) => {
      if (trackFilter !== 'all' && item.track !== trackFilter) return false;
      if (!q) return true;
      const haystack = [
        item.role,
        item.company,
        item.period,
        ...item.bullets,
        ...(item.clientEngagements?.map((c) => `${c.client} ${c.detail}`) ?? []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [trackFilter, query]);

  const plainTextResume = useMemo(() => {
    const lines: string[] = [
      PROFILE.name,
      `${PROFILE.phone} • ${PROFILE.email} • ${PROFILE.linkedin}`,
      '',
      'EXPERIENCE',
    ];
    for (const exp of FULL_CV_EXPERIENCE) {
      lines.push(`${exp.role}, ${exp.company}`);
      lines.push(exp.period);
      for (const b of exp.bullets) {
        lines.push(`• ${b}`);
      }
      if (exp.clientEngagements?.length) {
        lines.push('Selected Client Engagements');
        for (const c of exp.clientEngagements) {
          lines.push(`• ${c.client}: ${c.detail}`);
        }
      }
      lines.push('');
    }
    lines.push('SKILLS');
    for (const s of FULL_CV_SKILLS) {
      lines.push(`${s.category}: ${s.items}`);
    }
    lines.push('');
    lines.push('CERTIFICATIONS');
    for (const cert of FULL_CV_CERTIFICATIONS) {
      lines.push(cert);
    }
    lines.push('');
    lines.push('EDUCATION');
    for (const edu of FULL_CV_EDUCATION) {
      lines.push(edu);
    }
    return lines.join('\n');
  }, []);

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="resume-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-4xl h-[100dvh] sm:h-auto sm:max-h-[94dvh] flex flex-col ${theme.surfaceBg} border-0 sm:border ${theme.border} rounded-none sm:rounded-2xl shadow-2xl overflow-hidden print-sheet`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Toolbar (hidden when printing) */}
        <div
          className={`no-print px-3 sm:px-6 pt-[max(0.65rem,env(safe-area-inset-top))] sm:pt-2.5 pb-2.5 border-b ${theme.border} ${theme.panelBg} flex items-center justify-between gap-2 shrink-0`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold text-white ${theme.accentBg} shrink-0`}
            >
              CV
            </span>
            <span className={`font-display text-sm sm:text-base font-semibold ${theme.ink} truncate`}>
              <span className="sm:hidden">Resume</span>
              <span className="hidden sm:inline">Curriculum Vitae</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyResume}
              aria-label="Copy resume text"
              className={`inline-flex items-center justify-center gap-1.5 min-w-[38px] px-2.5 sm:px-3 min-h-[38px] sm:min-h-[34px] rounded-lg text-xs font-medium border ${theme.border} ${theme.softBg} ${theme.softHover} ${theme.ink} transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
            >
              {copiedCv ? <Check className={`w-3.5 h-3.5 ${theme.accentText}`} /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copiedCv ? 'Copied CV' : 'Copy Text'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Print resume"
              className={`inline-flex items-center justify-center gap-1.5 min-w-[38px] px-2.5 sm:px-3 min-h-[38px] sm:min-h-[34px] rounded-lg text-xs font-medium border ${theme.border} ${theme.softBg} ${theme.softHover} ${theme.ink} transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print</span>
            </button>

            <a
              href={RESUME_PDF_URL}
              download={RESUME_PDF_FILENAME}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 min-h-[38px] sm:min-h-[34px] rounded-lg text-xs font-medium text-white ${theme.accentBg} ${theme.accentHoverBg} transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
            >
              <Download className="w-3.5 h-3.5" />
              <span className="sm:hidden">PDF</span>
              <span className="hidden sm:inline">Download PDF</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close resume view"
              className={`w-10 h-10 sm:w-9 sm:h-9 rounded-lg border ${theme.border} flex items-center justify-center ${theme.ink} ${theme.softHover} transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filter & Search Sub-Bar (hidden when printing) */}
        <div
          className={`no-print px-3 sm:px-6 py-2 border-b ${theme.border} ${theme.surfaceBg} flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0`}
        >
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'All Roles' },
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
                  className={`px-2.5 min-h-[32px] rounded-lg text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus} ${
                    active ? `${theme.accentBg} text-white` : `${theme.ink} ${theme.softHover}`
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-52 shrink-0">
            <Search className={`w-3.5 h-3.5 ${theme.mutedInk} absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none`} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter roles, SQL, Prophet..."
              aria-label="Filter experience entries"
              className={`w-full pl-8 pr-3 py-1.5 sm:py-1 text-base sm:text-xs ${theme.panelBg} border ${theme.border} rounded-lg ${theme.ink} focus:outline-none focus:ring-2 ${theme.ringFocus}`}
            />
          </div>
        </div>

        {/* Scrollable Printable Document Body */}
        <div className="drawer-scroll flex-1 overflow-y-auto px-3.5 sm:px-8 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:py-6 space-y-5 sm:space-y-6 bg-white">
          {/* Document Header */}
          <header className="pb-4 border-b border-neutral-200 flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <h1 id="resume-modal-title" className="font-display text-xl sm:text-3xl font-bold text-neutral-900 tracking-tight">
                {PROFILE.name}
              </h1>
              <p className={`text-sm sm:text-base font-medium ${theme.accentText} mt-0.5`}>
                {PROFILE.role}
              </p>
              <p className="text-xs text-neutral-500 mt-1">{PROFILE.location}</p>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-700">
              <a href={`tel:${PROFILE.phone}`} className="inline-flex items-center gap-1.5 font-mono tabular-nums hover:underline">
                <Phone className="w-3.5 h-3.5" />
                {PROFILE.phone}
              </a>
              <a href={`mailto:${PROFILE.email}`} className="inline-flex items-center gap-1.5 hover:underline">
                <Mail className="w-3.5 h-3.5" />
                {PROFILE.email}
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

          {/* Key Highlights Strip */}
          {summaryStop?.highlights && (
            <section className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-2">
              {summaryStop.highlights.map((h) => (
                <div key={h.label} className="rounded-xl border border-neutral-200 bg-neutral-50/70 px-2.5 sm:px-3 py-2">
                  <div className={`font-display text-xs sm:text-base font-bold ${theme.accentText} tabular-nums`}>
                    {h.value}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-neutral-600 leading-tight mt-0.5">{h.label}</div>
                </div>
              ))}
            </section>
          )}

          {/* Full Experience Section */}
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-1.5">
              <h2 className="font-mono text-xs uppercase tracking-wider text-neutral-800 font-bold">
                Experience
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

            {filteredExperience.length === 0 ? (
              <p className="text-xs sm:text-sm text-neutral-500 py-4 text-center border border-dashed border-neutral-200 rounded-xl">
                No roles matched &ldquo;{query}&rdquo;. Try clearing the search filter.
              </p>
            ) : (
              <div className="space-y-4">
                {filteredExperience.map((exp) => (
                  <article key={exp.id} className="rounded-xl border border-neutral-200 px-4 py-3.5 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1">
                      <div>
                        <h3 className="font-display text-sm sm:text-[15px] font-bold text-neutral-900">
                          {exp.role}, {exp.company}
                        </h3>
                        <p className="text-xs italic text-neutral-600 mt-0.5">{exp.period}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onJumpToStop(exp.stopId);
                        }}
                        className="no-print text-[11px] font-medium text-neutral-500 hover:text-neutral-900 hover:underline shrink-0 text-left sm:text-right"
                      >
                        View in town →
                      </button>
                    </div>

                    <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-[13px] text-neutral-700 leading-relaxed">
                      {exp.bullets.map((bullet, idx) => (
                        <li key={idx}>{bullet}</li>
                      ))}
                    </ul>

                    {exp.clientEngagements && exp.clientEngagements.length > 0 && (
                      <div className="pt-2 border-t border-neutral-100 space-y-1.5">
                        <h4 className="font-display text-xs font-bold text-neutral-900">
                          Selected Client Engagements
                        </h4>
                        <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-[13px] text-neutral-700 leading-relaxed">
                          {exp.clientEngagements.map((clientItem) => (
                            <li key={clientItem.client}>
                              <strong className="font-semibold text-neutral-900">{clientItem.client}:</strong>{' '}
                              {clientItem.detail}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Full Skills Section */}
          <section className="space-y-3">
            <div className="border-b border-neutral-200 pb-1.5">
              <h2 className="font-mono text-xs uppercase tracking-wider text-neutral-800 font-bold">
                Skills
              </h2>
            </div>
            <div className="rounded-xl border border-neutral-200 px-4 py-3.5 space-y-2.5">
              {FULL_CV_SKILLS.map((group) => (
                <p key={group.category} className="text-xs sm:text-[13px] text-neutral-700 leading-relaxed">
                  <strong className="font-semibold text-neutral-900">{group.category}:</strong> {group.items}
                </p>
              ))}
            </div>
          </section>

          {/* Certifications & Education Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className="space-y-2.5">
              <div className="border-b border-neutral-200 pb-1.5">
                <h2 className="font-mono text-xs uppercase tracking-wider text-neutral-800 font-bold">
                  Certifications
                </h2>
              </div>
              <div className="rounded-xl border border-neutral-200 px-4 py-3">
                <ul className="space-y-1.5 text-xs sm:text-[13px] text-neutral-800">
                  {FULL_CV_CERTIFICATIONS.map((cert) => (
                    <li key={cert} className="border-b border-neutral-100 last:border-0 pb-1.5 last:pb-0">
                      {cert}
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="space-y-2.5">
              <div className="border-b border-neutral-200 pb-1.5">
                <h2 className="font-mono text-xs uppercase tracking-wider text-neutral-800 font-bold">
                  Education
                </h2>
              </div>
              <div className="rounded-xl border border-neutral-200 px-4 py-3 space-y-2">
                {FULL_CV_EDUCATION.map((edu) => (
                  <p key={edu} className="text-xs sm:text-[13px] text-neutral-800 leading-relaxed">
                    {edu}
                  </p>
                ))}
              </div>

              <div className="rounded-xl border border-neutral-200 px-4 py-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-display text-xs font-semibold text-neutral-900">
                    Data Visualization Projects
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToStop('viz-projects');
                    }}
                    className="no-print text-[11px] font-medium text-neutral-500 hover:text-neutral-900 hover:underline"
                  >
                    View gallery →
                  </button>
                </div>
                <a
                  href="https://github.com/MisterAare/Data_Visualization_Projects"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 text-xs text-neutral-700 hover:underline min-w-0"
                >
                  <span className="min-w-0 break-words">
                    <strong className="font-medium text-neutral-900">Power BI &amp; Tableau Portfolio</strong> · Sales, Crypto, Supply Chain, Tour de France &amp; HR
                  </span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>

              <div className="rounded-xl border border-neutral-200 px-4 py-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-display text-xs font-semibold text-neutral-900">
                    Data Science &amp; ML Projects
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToStop('ml-projects');
                    }}
                    className="no-print text-[11px] font-medium text-neutral-500 hover:text-neutral-900 hover:underline shrink-0"
                  >
                    View projects →
                  </button>
                </div>
                <div className="space-y-1.5">
                  {[
                    {
                      label: 'Telecom Churn Prediction (Scikit-learn · Flask)',
                      url: 'https://github.com/MisterAare/telecom_churn_prediction',
                    },
                    {
                      label: 'Delivery Time Prediction (LSTM · Flask)',
                      url: 'https://github.com/MisterAare/delivery_time_prediction',
                    },
                    {
                      label: 'A/B Testing: E-Commerce Marketing Strategy',
                      url: 'https://github.com/MisterAare/A-B-Testing-E-commerce-Marketing-Strategy',
                    },
                    {
                      label: 'Customer Lifetime Value (CLTV) Analysis',
                      url: 'https://github.com/MisterAare/Customer_Lifetime_Value_Analysis',
                    },
                  ].map((repo) => (
                    <a
                      key={repo.url}
                      href={repo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 text-xs text-neutral-700 hover:underline min-w-0"
                    >
                      <span className="min-w-0 break-words">{repo.label}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>

              {hobbiesStop?.links && (
                <div className="rounded-xl border border-neutral-200 px-4 py-3 space-y-1.5">
                  <div className="font-display text-xs font-semibold text-neutral-900">
                    Publications &amp; Side Projects
                  </div>
                  {hobbiesStop.links.map((item) => (
                    <a
                      key={item.url}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 text-xs text-neutral-700 hover:underline py-0.5 min-w-0"
                    >
                      <span className="min-w-0 break-words">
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
