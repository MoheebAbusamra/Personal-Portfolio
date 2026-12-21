/**
 * Facts about Moheeb shown across the site. Copy rules: no em dashes,
 * no semicolons, no filler. `npm run check:copy` enforces the first two.
 *
 * Anything marked PLACEHOLDER still needs Moheeb's confirmation.
 */

export const profile = {
  name: 'Moheeb Abusamra',
  initials: 'MA',
  role: 'AI engineer',
  roleBlueprint: 'ai_engineer',
  tagline: 'I build AI systems, data products and the software that ships them.',
  taglineBlueprint: 'builds ai systems, data products and the software that ships them',
  email: 'abusamramoheeb@gmail.com',
  /** PLACEHOLDER: confirm city. The resumes only say Egypt and El-Shorouk City. */
  location: 'Cairo, Egypt',
  github: 'https://github.com/MoheebAbusamra',
  githubHandle: 'MoheebAbusamra',
  /** PLACEHOLDER: LinkedIn URL not provided yet. */
  linkedin: null as string | null,
  chessCom: 'https://www.chess.com/member/MoheebbAbusamra',
  chessHandle: 'MoheebbAbusamra',
  /** PLACEHOLDER: add the PDF to public/ and point this at it. */
  resumeUrl: null as string | null,
  /** PLACEHOLDER: real portrait goes in src/assets/portrait.jpg. */
  photo: null as string | null,
  education: {
    school: 'The British University in Egypt',
    degree: 'B.Sc. Computer Science, AI track',
    gpa: '4.0 / 4.0',
    rank: '1st in class',
    years: '2023 to 2027',
  },
  stack: ['Python', 'TypeScript', 'React', 'PyTorch', 'scikit-learn', 'PostgreSQL', 'AWS', 'Three.js'],
} as const;

export interface Track {
  id: 'ai' | 'data' | 'fullstack';
  title: string;
  titleBlueprint: string;
  blurb: string;
  blurbBlueprint: string;
}

export const tracks: readonly Track[] = [
  {
    id: 'ai',
    title: 'AI engineering',
    titleBlueprint: 'AI engineering',
    blurb: 'LLM assistants, reinforcement learning and robots that plan their own routes',
    blurbBlueprint: 'llm agents, ppo, dqn, ros 2',
  },
  {
    id: 'data',
    title: 'Data science',
    titleBlueprint: 'Data science',
    blurb: 'Models judged by what their mistakes cost, not by accuracy',
    blurbBlueprint: 'classification, regression, mlflow',
  },
  {
    id: 'fullstack',
    title: 'Full stack',
    titleBlueprint: 'Full stack',
    blurb: 'Products from database to interface, like OfficeOurs',
    blurbBlueprint: 'postgres, api, react, aws',
  },
];

export interface NavItem {
  label: string;
  labelBlueprint: string;
  href: string;
}

export const nav: readonly NavItem[] = [
  { label: 'Work', labelBlueprint: 'work/', href: '/#work' },
  { label: 'Experience', labelBlueprint: 'log/', href: '/#experience' },
  { label: 'Off the clock', labelBlueprint: 'chess+soccer/', href: '/#beyond' },
  { label: 'Contact', labelBlueprint: 'contact/', href: '/#contact' },
];
