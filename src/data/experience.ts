/**
 * Work history, newest first. The BADEA work is internal, so its wording stays
 * general: no workflows, features or business processes.
 */
export interface Role {
  when: string;
  title: string;
  org: string;
  where: string;
  points: string[];
  link?: string;
}

export const experience: readonly Role[] = [
  {
    when: 'Jul to Aug 2026',
    title: 'Digital Transformation Intern',
    org: 'Arab Bank for Economic Development in Africa (BADEA)',
    where: 'Riyadh, Saudi Arabia',
    points: [
      'Built an internal request portal on Oracle APEX, with an AI assistant built in.',
      'Worked on both the interface and the back end.',
    ],
  },
  {
    when: '2026',
    title: 'Front End Developer',
    org: 'Nael Yafi Studio',
    where: 'Remote, Canada',
    points: [
      'Built the studio portfolio with Three.js scenes and GSAP scroll animations in React and TypeScript.',
    ],
    link: 'https://naelyafistudio.ca',
  },
];
