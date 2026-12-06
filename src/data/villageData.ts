export interface SkillBarMetric {
  label: string;
  sublabel?: string;
  value: string;
  percent: number;
}

export interface HutTextEntry {
  heading: string;
  meta?: string;
  detail: string;
}

export interface HutLinkItem {
  title: string;
  subtitle: string;
  description: string;
  url: string;
  ctaLabel: string;
}

export type HutArchitecture =
  | 'well'
  | 'cottage'
  | 'watchtower'
  | 'workshop'
  | 'windmill'
  | 'lodge'
  | 'studyhall'
  | 'shiremound'
  | 'watermill'
  | 'castle';

export interface VillageStop {
  id: string;
  code: string;
  shortLabel: string;
  navLabel: string;
  title: string;
  discipline: string;
  architecture: HutArchitecture;
  position: [number, number]; // [x, z]
  doorPosition: [number, number]; // [x, z] where the rider stops
  rotationY: number; // facing direction of the hut
  labelHeight: number; // world Y offset for projected label
  isContactHub?: boolean;
  isSummary?: boolean;
  summaryText?: string;
  highlights?: { label: string; value: string }[];
  entries?: HutTextEntry[];
  skillBars?: SkillBarMetric[];
  links?: HutLinkItem[];
  briefId?: string;
}

export const PROFILE = {
  name: 'Aare Adegboyega Waris',
  initials: 'AA',
  role: 'Data Science · BI · Market Intelligence',
  location: 'Lagos, Nigeria · Open to Global Remote & Hybrid',
  phone: '+2347035407525',
  email: 'adegboyegaaare@gmail.com',
  linkedin: 'https://www.linkedin.com/in/aare/',
} as const;

export const VILLAGE_STOPS: VillageStop[] = [
  {
    id: 'summary',
    code: '01',
    shortLabel: 'Summary',
    navLabel: 'Summary',
    title: 'Professional Summary',
    discipline: 'BI · Data Analytics · Market Intel',
    architecture: 'cottage',
    position: [-7.0, -3.2],
    doorPosition: [-5.1, -2.35],
    rotationY: Math.atan2(7.0, 3.2),
    labelHeight: 3.1,
    isSummary: true,
    summaryText:
      'Data Scientist, Business Intelligence, and Market Intelligence Analyst (2019–Present) delivering lending analytics, predictive forecasting, experimentation, and executive dashboards across fintech, retail, healthcare, and manufacturing.',
    highlights: [
      { label: 'Bad Loans Recovered (<3 mos)', value: '₦100M' },
      { label: 'Lending Portfolio Scope', value: '₦1B+ / mo' },
      { label: 'Experience Across Industries', value: '6+ Years' },
    ],
  },
  {
    id: 'tech-core',
    code: '02',
    shortLabel: 'Tech Core',
    navLabel: 'Tech',
    title: 'Technical Core',
    discipline: 'Databases · Cloud · BI · ML',
    architecture: 'watchtower',
    position: [-3.8, -7.4],
    doorPosition: [-2.85, -5.5],
    rotationY: Math.atan2(3.8, 7.4),
    labelHeight: 4.35,
    entries: [
      {
        heading: 'Programming & Databases',
        detail:
          'Python (Prophet, ML, statistical modeling), Advanced SQL, MongoDB, ETL, data reconciliation, and API validation (Postman).',
      },
      {
        heading: 'BI & Data Visualization',
        detail:
          'Power BI, Metabase, Looker Studio, executive KPI dashboards, and automated reporting workflows.',
      },
      {
        heading: 'Cloud & Data Operations',
        detail:
          'AWS, GCP, batch & streaming data pipeline coordination, and data warehouse operations.',
      },
    ],
  },
  {
    id: 'data-analyst',
    code: '03',
    shortLabel: 'Data Analyst',
    navLabel: 'Data Analyst',
    title: 'Data Analyst Experience',
    discipline: 'GoLemon · Yetroselane · Brilliant Coats',
    architecture: 'workshop',
    position: [2.6, -7.2],
    doorPosition: [1.95, -5.35],
    rotationY: Math.atan2(-2.6, 7.2),
    labelHeight: 3.25,
    briefId: 'data-analyst-experience',
    entries: [
      {
        heading: 'Data & Product Analyst — GoLemon Tech',
        meta: 'Jan 2024 – Jul 2026 · Remote',
        detail:
          'Built demand forecasting (-15% stock-outs), ran A/B/C tests (+12% conversion), lifted AOV by 9%, and cut reporting latency from 30m to <5m.',
      },
      {
        heading: 'Data Analyst — Yetroselane Fashion Limited',
        meta: 'Aug 2022 – Sep 2023 · Hybrid',
        detail:
          'Automated SQL workflows (+80% efficiency), built Power BI dashboards, reduced churn by 15%, and supported 20% YoY revenue growth.',
      },
      {
        heading: 'Data Analyst — Brilliant Coats Industry',
        meta: 'Dec 2019 – May 2022 · On-site',
        detail:
          'Built Python (Prophet) inventory models (-12% overstock cost), integrated SAP ERP into Power BI, and raised process efficiency by 10%.',
      },
    ],
  },
  {
    id: 'bi-experience',
    code: '04',
    shortLabel: 'BI Analytics',
    navLabel: 'BI',
    title: 'Business Intelligence Experience',
    discipline: 'IziFin Technologies · Fintech & Retail',
    architecture: 'windmill',
    position: [7.6, -3.1],
    doorPosition: [5.6, -2.2],
    rotationY: Math.atan2(-7.6, 3.1),
    labelHeight: 4.5,
    briefId: 'bi-experience',
    entries: [
      {
        heading: 'Business Intelligence & Data Analyst — IziFin Technologies',
        meta: 'Sep 2026 – Present · Hybrid',
        detail:
          'Lead BI delivery across fintech, retail & healthcare. Built RFM lending analytics recovering ~₦100M in <3 months, supported >₦1B/mo ETL warehouses, tracked 30/60/90+ DPD, and lifted team data literacy by 90%.',
      },
      {
        heading: 'Selected Client Engagements',
        meta: 'Sparkle MFB · Oxygen MFB · Retail & Healthcare',
        detail:
          'Delivered credit delinquency & interest dashboards for Sparkle Microfinance Bank and Oxygen Microfinance Bank, plus BNPL & Mimic commission reporting.',
      },
    ],
  },
  {
    id: 'market-intel',
    code: '05',
    shortLabel: 'Market Intel',
    navLabel: 'Market',
    title: 'Market Intelligence Experience',
    discipline: 'Unikem & Unicane · GoLemon',
    architecture: 'lodge',
    position: [7.8, 3.2],
    doorPosition: [5.7, 2.3],
    rotationY: Math.atan2(-7.8, -3.2),
    labelHeight: 3.45,
    briefId: 'market-intel-experience',
    entries: [
      {
        heading: 'Market Intelligence & Research Analyst — Unikem & Unicane Industries Ltd',
        meta: 'Aug 2026 – Sep 2026 · Contract',
        detail:
          'Conducted market research at the Nigerian Ports Authority (NPA), analyzed ethanol & CO₂ raw material landing costs, tracked competitor pricing, and monitored rival plant construction.',
      },
      {
        heading: 'Market, Pricing & Competitor Analysis — GoLemon Tech',
        meta: 'Jan 2024 – Jul 2026 · Remote',
        detail:
          'Analyzed market trends, competitor positioning, and customer pricing sensitivity to guide commercial strategy and drive +9% Average Order Value.',
      },
    ],
  },
  {
    id: 'education',
    code: '06',
    shortLabel: 'Education',
    navLabel: 'Education',
    title: 'Education',
    discipline: 'Academic Degrees',
    architecture: 'studyhall',
    position: [3.6, 6.8],
    doorPosition: [2.6, 4.9],
    rotationY: Math.atan2(-3.6, -6.8),
    labelHeight: 3.4,
    entries: [
      {
        heading: 'Master of Information Technology (MIT)',
        meta: 'Miva Open University',
        detail:
          'Lagos State, Nigeria — Graduate focus in information technology, analytics, and systems.',
      },
      {
        heading: 'BSc, Zoology',
        meta: 'University of Ilorin',
        detail:
          'Kwara State, Nigeria — Quantitative scientific training, research design, and statistical analysis.',
      },
    ],
  },
  {
    id: 'certifications',
    code: '07',
    shortLabel: 'Certifications',
    navLabel: 'Certs',
    title: 'Certifications',
    discipline: '6 Verified Credentials',
    architecture: 'shiremound',
    position: [-2.8, 6.9],
    doorPosition: [-2.0, 5.05],
    rotationY: Math.atan2(2.8, -6.9),
    labelHeight: 2.7,
    entries: [
      {
        heading: 'Machine Learning Specialization',
        detail: 'DeepLearning.AI (Stanford)',
      },
      {
        heading: 'Microsoft Power BI Data Analyst Professional',
        detail: 'Microsoft',
      },
      {
        heading: 'Microsoft Azure Machine Learning for Data Scientists',
        detail: 'Microsoft',
      },
      {
        heading: 'Google Business Intelligence Professional',
        detail: 'Google',
      },
      {
        heading: 'Google Analytics (GA4) Certification',
        detail: 'Google',
      },
      {
        heading: 'Report Automation in Modern Excel',
        detail: 'dbrownconsulting',
      },
    ],
  },
  {
    id: 'skills',
    code: '08',
    shortLabel: 'Skills',
    navLabel: 'Skills',
    title: 'Skills',
    discipline: '6 Core Pillars',
    architecture: 'watermill',
    position: [-7.4, 3.0],
    doorPosition: [-5.4, 2.2],
    rotationY: Math.atan2(7.4, -3.0),
    labelHeight: 3.45,
    skillBars: [
      {
        label: 'Data Analysis & Modeling',
        sublabel: 'Statistical Analysis, Forecasting, RFM, Credit & Lending',
        value: '96%',
        percent: 96,
      },
      {
        label: 'Product & Business Analytics',
        sublabel: 'KPI Frameworks, A/B Testing, Pricing & Revenue Analysis',
        value: '95%',
        percent: 95,
      },
      {
        label: 'Programming & Databases',
        sublabel: 'Python, Advanced SQL, MongoDB, ETL & Postman API QA',
        value: '95%',
        percent: 95,
      },
      {
        label: 'BI & Data Visualization',
        sublabel: 'Power BI, Metabase, Looker Studio & Executive Reporting',
        value: '96%',
        percent: 96,
      },
      {
        label: 'Cloud & Data Operations',
        sublabel: 'AWS, GCP, Batch/Streaming Pipelines & Warehouse Ops',
        value: '90%',
        percent: 90,
      },
      {
        label: 'Stakeholder Collaboration',
        sublabel: 'Embedded BI Consulting, Training & Data Literacy',
        value: '94%',
        percent: 94,
      },
    ],
  },
  {
    id: 'hobbies',
    code: '09',
    shortLabel: 'Hobbies',
    navLabel: 'Hobbies',
    title: 'Hobbies & Side Projects',
    discipline: 'Castle Keep · Blog & Culinary Web',
    architecture: 'castle',
    position: [-0.5, -10.8],
    doorPosition: [-0.5, -8.25],
    rotationY: 0,
    labelHeight: 5.15,
    summaryText:
      'Outside client analytics and dashboards, explore my personal writing and culinary side projects stationed at the northern outskirt castle.',
    links: [
      {
        title: 'My Blog',
        subtitle: 'aare.substack.com',
        description:
          'Essays, notes, and deep dives on analytics, market intelligence, data storytelling, and tech.',
        url: 'https://aare.substack.com/',
        ctaLabel: 'Read Blog',
      },
      {
        title: 'CookBook Website',
        subtitle: '9ja-food.ai.studio',
        description:
          'Explore Nigerian dishes, curated recipes, and culinary inspiration in an interactive web cookbook.',
        url: 'https://9ja-food.ai.studio/',
        ctaLabel: 'Open CookBook',
      },
    ],
  },
  {
    id: 'contact',
    code: 'W',
    shortLabel: 'Contact',
    navLabel: 'Contact',
    title: 'Get in Touch',
    discipline: 'Central Wishing Well · Direct Channels',
    architecture: 'well',
    position: [0, 0],
    doorPosition: [0.35, 1.35],
    rotationY: 0,
    labelHeight: 2.55,
    isContactHub: true,
    summaryText:
      'Looking for an analyst who bridges executive Business Intelligence, predictive modeling, and commercial market research? Send a direct inquiry or connect via LinkedIn.',
    highlights: [
      { label: 'Phone / WhatsApp', value: '+234 703 540 7525' },
      { label: 'Email', value: 'adegboyegaaare@gmail.com' },
    ],
  },
];

// Outer huts only (for Prev/Next house tour)
export const OUTER_HUTS = VILLAGE_STOPS.filter((s) => !s.isContactHub);
