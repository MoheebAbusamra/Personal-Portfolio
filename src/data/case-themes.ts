/**
 * Each case study wears its project's own look. A theme is a set of the same
 * design tokens the site uses, so every component on the page follows it
 * without knowing which project it is on. Themes apply in both modes.
 *
 * OfficeOurs, OpenBook and Nael Yafi Studio take their colours and fonts from
 * the live products.
 * The other four borrow from their world: a census form, a delivery tracker,
 * a physics simulator and a robot map viewer.
 */

export interface CaseTheme {
  /** Light or dark, for form controls and scrollbars. */
  scheme: 'light' | 'dark';
  bg: string;
  sunk: string;
  raised: string;
  ink: string;
  muted: string;
  accent: string;
  onAccent: string;
  line: string;
  lineSoft: string;
  display: string;
  body: string;
  label: string;
  /** Heading weight and case. */
  weight: number;
  upper?: boolean;
  /** Heading letter spacing. */
  track?: string;
  radius: string;
  /** Shadow under cards and buttons. */
  shadow: string;
}

const MONO = "'IBM Plex Mono', ui-monospace, monospace";

export const CASE_THEMES: Record<string, CaseTheme> = {
  officeours: {
    scheme: 'light',
    bg: '#fcea9c',
    sunk: '#fff6d1',
    raised: '#fffdf6',
    ink: '#2b0710',
    muted: '#6b4a52',
    accent: '#590a1c',
    onAccent: '#fcea9c',
    line: '#2b0710',
    lineSoft: 'rgb(43 7 16 / 0.18)',
    display: "'Bricolage Grotesque Variable', system-ui, sans-serif",
    body: "'Bricolage Grotesque Variable', system-ui, sans-serif",
    label: "'Caveat', cursive",
    weight: 800,
    radius: '10px',
    shadow: '4px 4px 0 #2b0710',
  },
  openbook: {
    scheme: 'dark',
    bg: '#161513',
    sunk: '#262421',
    raised: '#1d1c1a',
    ink: '#efe9de',
    muted: '#b3ab9f',
    accent: '#f2c66d',
    onAccent: '#2a1d05',
    line: '#efe9de',
    lineSoft: 'rgb(239 233 222 / 0.14)',
    display: "'Rubik Variable', system-ui, sans-serif",
    body: "'Rubik Variable', system-ui, sans-serif",
    label: "'Rubik Variable', system-ui, sans-serif",
    weight: 500,
    radius: '12px',
    shadow: '0 24px 48px -24px rgb(0 0 0 / 0.8)',
  },
  'nael-studio': {
    scheme: 'dark',
    bg: '#002b49',
    sunk: '#00233c',
    raised: '#06365a',
    ink: '#f3f3f9',
    muted: '#a9b7c9',
    accent: '#ebc71d',
    onAccent: '#002b49',
    line: '#f3f3f9',
    lineSoft: 'rgb(243 243 249 / 0.16)',
    display: "'Cinzel', Georgia, serif",
    body: "'Josefin Sans Variable', system-ui, sans-serif",
    label: "'Josefin Sans Variable', system-ui, sans-serif",
    weight: 500,
    track: '0.02em',
    radius: '2px',
    shadow: '0 30px 60px -30px rgb(0 0 0 / 0.7)',
  },
  'census-income': {
    scheme: 'light',
    bg: '#f4f1e8',
    sunk: '#e9e4d6',
    raised: '#fbf9f3',
    ink: '#1f2a44',
    muted: '#4e5872',
    accent: '#0f766e',
    onAccent: '#f4f1e8',
    line: '#1f2a44',
    lineSoft: 'rgb(31 42 68 / 0.2)',
    display: "'Courier Prime', 'Courier New', monospace",
    body: "'Schibsted Grotesk Variable', system-ui, sans-serif",
    label: "'Courier Prime', 'Courier New', monospace",
    weight: 700,
    upper: true,
    track: '0',
    radius: '0px',
    shadow: 'none',
  },
  'delivery-time': {
    scheme: 'light',
    bg: '#eff4f9',
    sunk: '#dde7f1',
    raised: '#ffffff',
    ink: '#17212f',
    muted: '#4d5b6e',
    accent: '#1d5fd1',
    onAccent: '#ffffff',
    line: '#17212f',
    lineSoft: 'rgb(23 33 47 / 0.14)',
    display: "'Nunito Variable', system-ui, sans-serif",
    body: "'Nunito Variable', system-ui, sans-serif",
    label: "'Nunito Variable', system-ui, sans-serif",
    weight: 900,
    radius: '22px',
    shadow: '0 18px 40px -22px rgb(29 95 209 / 0.55)',
  },
  'ppo-mujoco': {
    scheme: 'dark',
    bg: '#11151c',
    sunk: '#1a2030',
    raised: '#161b25',
    ink: '#e6edf7',
    muted: '#93a1b8',
    accent: '#e8d9b5',
    onAccent: '#11151c',
    line: '#e6edf7',
    lineSoft: 'rgb(230 237 247 / 0.14)',
    display: MONO,
    body: "'Schibsted Grotesk Variable', system-ui, sans-serif",
    label: MONO,
    weight: 600,
    track: '-0.02em',
    radius: '4px',
    shadow: 'none',
  },
  'factory-fleet': {
    scheme: 'dark',
    bg: '#2b2b2b',
    sunk: '#3a3a3a',
    raised: '#333333',
    ink: '#ededed',
    muted: '#a8a8a8',
    accent: '#5fd3c4',
    onAccent: '#1d1d1d',
    line: '#ededed',
    lineSoft: 'rgb(237 237 237 / 0.14)',
    display: "'Ubuntu', system-ui, sans-serif",
    body: "'Ubuntu', system-ui, sans-serif",
    label: "'Ubuntu', system-ui, sans-serif",
    weight: 700,
    radius: '3px',
    shadow: 'none',
  },
};

/** The theme as CSS custom properties, for an inline style attribute. */
export function themeStyle(t: CaseTheme): string {
  return [
    `color-scheme: ${t.scheme}`,
    `--bg: ${t.bg}`,
    `--bg-sunk: ${t.sunk}`,
    `--bg-raised: ${t.raised}`,
    `--ink: ${t.ink}`,
    `--ink-muted: ${t.muted}`,
    `--ink-faint: ${t.muted}`,
    `--accent: ${t.accent}`,
    `--accent-ink: ${t.accent}`,
    `--on-accent: ${t.onAccent}`,
    `--ring: ${t.accent}`,
    `--cyan: ${t.accent}`,
    `--line: ${t.line}`,
    `--line-soft: ${t.lineSoft}`,
    `--font-display: ${t.display}`,
    `--font-body: ${t.body}`,
    `--font-label: ${t.label}`,
    `--case-weight: ${t.weight}`,
    `--case-case: ${t.upper ? 'uppercase' : 'none'}`,
    `--case-track: ${t.track ?? '-0.04em'}`,
    `--case-radius: ${t.radius}`,
    `--case-shadow: ${t.shadow}`,
    '--grid-major: transparent',
    '--grid-minor: transparent',
  ].join('; ');
}
