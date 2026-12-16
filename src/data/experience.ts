import { profile } from './site';

/**
 * Work and study, newest first. Each entry is one pass on the Experience page.
 *
 * The BADEA work is internal, so its wording stays general. The portals can be
 * named, but not how their workflows or business rules work.
 */
export interface Stop {
  id: string;
  kind: string;
  title: string;
  org: string;
  /** Short name for the timeline. */
  short: string;
  /** Spoken form of the dates. */
  when: string;
  /** The two ends of the route line. */
  from: { big: string; small: string };
  to: { big: string; small: string };
  /** How far along the route is, 0 to 1. */
  progress: number;
  icon: 'plane' | 'globe' | 'cap';
  place: string;
  points: string[];
  tools: string[];
  /** The number or word on the stub. */
  stub: { label: string; value: string };
  links: { label: string; href: string }[];
  /** Position on the timeline. `end` is left out when the end month is not fixed. */
  span: { start: string; end?: string };
}

export const experience: readonly Stop[] = [
  {
    id: 'badea',
    kind: 'Internship',
    title: 'Digital Transformation Intern',
    org: 'Arab Bank for Economic Development in Africa (BADEA)',
    short: 'BADEA',
    when: 'July to August 2026',
    from: { big: 'Jul', small: '2026' },
    to: { big: 'Aug', small: '2026' },
    progress: 1,
    icon: 'plane',
    place: 'Riyadh, Saudi Arabia',
    points: [
      'Built an internal request portal on Oracle APEX, with an AI assistant built in.',
      'Delivered a separate loan request portal.',
      'Worked on both the interface and the back end.',
    ],
    tools: ['Oracle APEX', 'PL/SQL', 'SQL', 'HTML', 'CSS'],
    stub: { label: 'Season', value: 'Summer 2026' },
    links: [],
    span: { start: '2026-07', end: '2026-08' },
  },
  {
    id: 'nael-yafi-studio',
    kind: 'Client work',
    title: 'Front End Developer',
    org: 'Nael Yafi Studio',
    short: 'Nael Yafi Studio',
    when: '2026',
    from: { big: '2026', small: 'Built' },
    to: { big: 'Live', small: 'On its own domain' },
    progress: 1,
    icon: 'globe',
    place: 'Remote, Canada',
    points: [
      'Built the portfolio site of an interior design studio, with interactive Three.js scenes.',
      'Paced it with GSAP scroll animations and page transitions.',
    ],
    tools: ['React', 'TypeScript', 'Three.js', 'GSAP'],
    stub: { label: 'Client', value: 'Design studio' },
    links: [
      { label: 'Open the site', href: 'https://naelyafistudio.ca' },
      { label: 'Case study', href: '/work/nael-studio' },
    ],
    span: { start: '2026-01', end: '2026-12' },
  },
  {
    id: 'degree',
    kind: 'Degree',
    title: profile.education.degree,
    org: profile.education.school,
    short: 'Computer Science degree',
    when: 'September 2023 to 2027',
    from: { big: 'Sep', small: '2023' },
    to: { big: '2027', small: 'Graduation' },
    progress: 0.82,
    icon: 'cap',
    place: 'Cairo, Egypt',
    points: ['In the fourth and final year, on the AI track.'],
    tools: [
      'Data Science',
      'AI',
      'Computer Vision',
      'Distributed Systems',
      'Databases',
      'Algorithms',
      'Software Engineering',
    ],
    stub: { label: 'GPA', value: profile.education.gpa },
    links: [],
    span: { start: '2023-09' },
  },
];
