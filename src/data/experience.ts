/** Work history, newest first. Wording follows the current resume. */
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
      'Built an internal Request Portal on Oracle APEX with role-based access, notifications and approval workflows per request type.',
      'Added an AI assistant that answers questions and submits or updates requests only after the user confirms.',
      'Delivered a separate Loan Request Portal that runs the loan approval workflow end to end.',
    ],
  },
  {
    when: '2026',
    title: 'Freelance Full Stack Developer',
    org: 'WhatsUp, AI song platform',
    where: 'Remote, Greece',
    points: [
      'Built a guided questionnaire that turns answers into prompts for an AI music generation API.',
      'Sends each user an email with a link to their song when it is ready.',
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
