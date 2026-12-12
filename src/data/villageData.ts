export type TownEra = 'day';

export function resolveTownEra(): TownEra {
  return 'day';
}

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

export interface HutProjectItem {
  title: string;
  tool: string;
  description: string;
  imageUrl?: string;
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
  | 'castle'
  | 'gallery'
  | 'observatory';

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
  projects?: HutProjectItem[];
  repoUrl?: { label: string; subtitle: string; url: string };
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
    position: [-5.2, -5.8],
    doorPosition: [-4.6, -3.5],
    rotationY: 0.24,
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
    position: [-12.6, -10.8],
    doorPosition: [-11.2, -8.8],
    rotationY: 0.45,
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
    position: [8.8, -10.6],
    doorPosition: [7.6, -8.4],
    rotationY: -0.4,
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
    position: [15.2, -3.6],
    doorPosition: [13.0, -2.6],
    rotationY: -1.05,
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
    position: [9.4, 3.0],
    doorPosition: [7.6, 1.8],
    rotationY: -0.82,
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
    position: [3.4, 7.6],
    doorPosition: [3.4, 9.9],
    rotationY: -0.12,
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
    position: [-7.4, 7.4],
    doorPosition: [-6.8, 9.7],
    rotationY: 0.2,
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
    position: [-14.6, 11.4],
    doorPosition: [-13.2, 9.4],
    rotationY: 0.48,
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
    discipline: 'Castle Keep · Blog, Medium & Culinary',
    architecture: 'castle',
    position: [-9.8, 19.6],
    doorPosition: [-8.6, 17.8],
    rotationY: 0.35,
    labelHeight: 5.15,
    summaryText:
      'Outside client analytics and dashboards, explore my personal writing, technical articles on Medium, and culinary side projects stationed at the southern riverside castle across the bridge.',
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
        title: 'Medium Page',
        subtitle: 'medium.com/@aareadegboyega',
        description:
          'Technical articles, Python tutorials, and project walkthroughs covering data cleaning, PandasAI, univariate visualization, and CLTV analysis.',
        url: 'https://medium.com/@aareadegboyega',
        ctaLabel: 'Read Medium',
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
    id: 'viz-projects',
    code: '10',
    shortLabel: 'Dashboards',
    navLabel: 'Dashboards',
    title: 'Data Visualization Projects',
    discipline: 'Power BI · Tableau · Excel',
    architecture: 'gallery',
    position: [1.6, 18.6],
    doorPosition: [0.4, 16.8],
    rotationY: -0.3,
    labelHeight: 3.75,
    summaryText:
      'Interactive BI dashboards transforming raw datasets into clear, executive-ready visuals across fashion sales, crypto markets, supply chain, sports analytics, and HR.',
    repoUrl: {
      label: 'GitHub Repository',
      subtitle: 'github.com/MisterAare/Data_Visualization_Projects',
      url: 'https://github.com/MisterAare/Data_Visualization_Projects',
    },
    projects: [
      {
        title: 'MaxVictus Fashion Brand Sales Analysis',
        tool: 'Power BI',
        description:
          'Examines fashion retail sales revenue, channel sources, and individual sales representative performance.',
        imageUrl:
          'https://github.com/MisterAare/Data_Visualization_Projects/assets/109184556/ae7e83b3-8f9c-4ce0-9d7a-631e85bf98c0',
        url: 'https://app.powerbi.com/view?r=eyJrIjoiOWM4OGEzMzgtZTBjOC00MDkyLTg5OTYtMjYyODE5NDk2MWU1IiwidCI6IjBiMWY3MDg1LWFiNTAtNGExZS1hNTFhLWVhZjk1MWNmZTU1MyJ9',
        ctaLabel: 'Interactive Dashboard',
      },
      {
        title: 'Crypto Price Analysis (BTC · ETH · LTC)',
        tool: 'Power BI',
        description:
          'Tracks 730 days of cryptocurrency market trends, price swings, and comparative performance through July 2023.',
        imageUrl:
          'https://github.com/MisterAare/Data_Visualization_Projects/assets/109184556/74d6b450-cf52-42a4-9585-9b54e4165998',
        url: 'https://app.powerbi.com/view?r=eyJrIjoiMjcwNjc5NzUtNTZjMS00ZWU2LWE4ODktY2Y5NjQ4NGNkOGU3IiwidCI6IjBiMWY3MDg1LWFiNTAtNGExZS1hNTFhLWVhZjk1MWNmZTU1MyJ9',
        ctaLabel: 'Interactive Dashboard',
      },
      {
        title: 'Supply Chain Analysis Dashboard',
        tool: 'Power BI · Excel',
        description:
          'End-to-end supply chain operational overview highlighting inventory flow, logistics steps, and cost drivers.',
        imageUrl:
          'https://github.com/MisterAare/Data_Visualization_Projects/assets/109184556/52812f50-7442-49ff-827f-e016f4cc581c',
        url: 'https://app.powerbi.com/view?r=eyJrIjoiOTU2MGYxYmEtYmQyMy00MzBlLWE4ZDgtMGNiOTBjNDE0OTdkIiwidCI6IjBiMWY3MDg1LWFiNTAtNGExZS1hNTFhLWVhZjk1MWNmZTU1MyJ9',
        ctaLabel: 'Interactive Dashboard',
      },
      {
        title: 'Maven Tour de France Infographic',
        tool: 'Power BI',
        description:
          'Infographic-style Power BI entry for Maven Analytics’ #maventourdefrancechallenge exploring race history and stage stats.',
        imageUrl:
          'https://github.com/MisterAare/Data_Visualization_Projects/assets/109184556/049de366-ffba-4d4d-8267-a9fb8f3289c6',
        url: 'https://app.powerbi.com/view?r=eyJrIjoiMzE2Zjg4YjctNjNhNi00NDYxLWJkM2MtNjVhMzhlMGM4ZWE3IiwidCI6IjBiMWY3MDg1LWFiNTAtNGExZS1hNTFhLWVhZjk1MWNmZTU1MyJ9',
        ctaLabel: 'Interactive Dashboard',
      },
      {
        title: 'Human Resource Analytics Dashboard',
        tool: 'Tableau',
        description:
          'Workforce analytics tracking employee headcount, retention rate, job satisfaction, and core HR metrics.',
        imageUrl:
          'https://github.com/MisterAare/Data_Visualization_Projects/assets/109184556/c8d40fc0-61b1-49da-998d-e84b9faa6a80',
        url: 'https://github.com/MisterAare/Data_Visualization_Projects',
        ctaLabel: 'View in Repository',
      },
    ],
  },
  {
    id: 'ml-projects',
    code: '11',
    shortLabel: 'ML Projects',
    navLabel: 'ML Projects',
    title: 'Data Science & ML Projects',
    discipline: 'Python · ML · A/B Testing · CLTV',
    architecture: 'observatory',
    position: [11.6, 16.8],
    doorPosition: [9.6, 15.8],
    rotationY: -0.52,
    labelHeight: 4.15,
    summaryText:
      'End-to-end predictive modeling, neural networks, statistical A/B testing, and customer lifetime value analysis built in Python and deployed with Flask.',
    projects: [
      {
        title: 'Telecom Customer Churn Prediction',
        tool: 'Python · Scikit-learn · Flask',
        description:
          'Trains and compares Logistic Regression, Random Forest, KNN, and Naive Bayes via AUC and ROC curves across telecom service, billing, and customer tenure features—deployed with Flask.',
        imageUrl:
          'https://github.com/MisterAare/telecom_churn_prediction/assets/109184556/1f91ef4d-37d8-48df-832a-59d003576f78',
        url: 'https://github.com/MisterAare/telecom_churn_prediction',
        ctaLabel: 'View Repository',
      },
      {
        title: 'Food Delivery Time Prediction',
        tool: 'Python · LSTM · Flask',
        description:
          'Engineers Haversine distance from restaurant and delivery coordinates and trains an LSTM neural network using partner age, ratings, and distance—served via a Flask web app.',
        imageUrl:
          'https://github.com/MisterAare/delivery_time_prediction/assets/109184556/2c3cab6a-bd63-455a-823f-7bae2fb7c084',
        url: 'https://github.com/MisterAare/delivery_time_prediction',
        ctaLabel: 'View Repository',
      },
      {
        title: 'A/B Testing: E-Commerce Marketing Strategy',
        tool: 'Python · Pandas · Seaborn',
        description:
          'Evaluates Control vs. Test marketing campaigns across impressions, searches, website clicks, content views, cart additions, and purchases to guide campaign conversion strategy.',
        url: 'https://github.com/MisterAare/A-B-Testing-E-commerce-Marketing-Strategy',
        ctaLabel: 'View Repository',
      },
      {
        title: 'Customer Lifetime Value (CLTV) Analysis',
        tool: 'Python · Matplotlib · Pandas',
        description:
          'Compares customer acquisition cost against generated revenue and ROI across marketing channels, calculating CLTV to uncover high-value acquisition and retention segments.',
        url: 'https://github.com/MisterAare/Customer_Lifetime_Value_Analysis',
        ctaLabel: 'View Repository',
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
    doorPosition: [0.45, 1.55],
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

export interface EraCampConfig {
  stableCenter: [number, number];
  stallPos: [number, number];
  stallYaw: number;
  mountPos: [number, number];
  firePos: [number, number];
  seatPos: [number, number];
}

export const ERA_CAMPS: Record<TownEra, EraCampConfig> = {
  day: {
    stableCenter: [-11.2, 0.2],
    stallPos: [-11.1, 0.28],
    stallYaw: 1.05,
    mountPos: [-9.95, 0.65],
    firePos: [-8.95, 1.2],
    seatPos: [-8.1, 1.25],
  },
};

export interface EraStopPlacement {
  position: [number, number];
  doorPosition: [number, number];
  rotationY: number;
}

export function getStopPlacement(stop: VillageStop, _era?: TownEra): EraStopPlacement {
  return {
    position: stop.position,
    doorPosition: stop.doorPosition,
    rotationY: stop.rotationY,
  };
}

export type RoadSegment = [number, number, number, number];

// Visible road segments (every doorPosition & camp mountPos connects directly to these roads)
export const ERA_ROAD_EDGES: Record<TownEra, RoadSegment[]> = {
  day: [
    // High Street (Stableyard -> Plaza West & Plaza East -> Market -> Windmill)
    [ERA_CAMPS.day.mountPos[0], ERA_CAMPS.day.mountPos[1], -4.6, 0.2],
    [-4.6, 0.2, -1.85, 0],
    [1.85, 0, 7.6, 1.8],
    [7.6, 1.8, 13.0, -2.6],

    // Summary Cottage spur
    [-4.6, 0.2, -4.6, -3.5],

    // North-South Central Spine (North Lane -> Plaza North; Plaza South -> Timber Bridge -> South Bank)
    [0.2, -8.5, 0, -1.85],
    [0.45, 1.55, -2.5, 9.6],
    [-2.5, 9.6, -2.5, 14.0],
    [-2.5, 14.0, -2.5, 17.1],
    [-2.5, 17.1, -8.6, 17.8],
    [-2.5, 17.1, 0.4, 16.8],
    [0.4, 16.8, 9.6, 15.8],

    // North Town Lane
    [-11.2, -8.8, -4.6, -8.5],
    [-4.6, -8.5, 0.2, -8.5],
    [0.2, -8.5, 7.6, -8.4],
    [7.6, -8.4, 13.0, -2.6],

    // South Riverside Lane
    [-13.2, 9.4, -6.8, 9.7],
    [-6.8, 9.7, -2.5, 9.6],
    [-2.5, 9.6, 3.4, 9.9],
    [3.4, 9.9, 8.2, 8.2],
    [8.2, 8.2, 7.6, 1.8],

    // West Commons Street
    [-11.2, -8.8, ERA_CAMPS.day.mountPos[0], ERA_CAMPS.day.mountPos[1]],
    [ERA_CAMPS.day.mountPos[0], ERA_CAMPS.day.mountPos[1], -13.2, 9.4],
  ],
};

// Paved roundabout segments circling the central monument inside the central plaza pad
export const ERA_PLAZA_EDGES: Record<TownEra, RoadSegment[]> = {
  day: [
    [-1.85, 0, 0, -1.85],
    [0, -1.85, 1.85, 0],
    [1.85, 0, 0.45, 1.55],
    [0.45, 1.55, -1.85, 0],
  ],
};

