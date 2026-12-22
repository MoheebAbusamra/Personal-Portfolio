/** What the machines share: colours, a few drawing helpers and the shape every machine has. */

export type Ctx = CanvasRenderingContext2D;
export type Pt = readonly [number, number];

export interface MachineButton {
  label: string | (() => string);
  run: () => void;
  /** True while the button can't be used. */
  off?: () => boolean;
}

export interface Machine {
  cursor: string;
  size(w: number, h: number): void;
  step(dt: number): void;
  draw(g: Ctx): void;
  down?(x: number, y: number): void;
  move?(x: number, y: number): void;
  /** Without a point when the gesture was cancelled. */
  up?(x?: number, y?: number): void;
  status(): string;
  buttons: MachineButton[];
}

/** The blueprint colours, for canvas, which can't read CSS variables. */
export const C = {
  navy: '#0b1b36',
  deep: '#0e2650',
  fill: '#17386b',
  cyan: '#5cc8ff',
  sand: '#e8d9b5',
  ink: '#dcebff',
  mute: '#8ba6cc',
} as const;

export const cy = (a: number) => `rgb(92 200 255 / ${a})`;
export const sa = (a: number) => `rgb(232 217 181 / ${a})`;
const MONO = "'IBM Plex Mono', monospace";
export const COND = "'IBM Plex Sans Condensed', sans-serif";

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** A random number from a normal distribution. */
export const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(TAU * Math.random());

export interface TextStyle {
  size?: number;
  color?: string;
  align?: CanvasTextAlign;
  font?: string;
  weight?: number;
}

export function text(g: Ctx, s: string, x: number, y: number, style: TextStyle = {}): void {
  const { size = 14, color = C.ink, align = 'left', font = MONO, weight = 500 } = style;
  g.font = `${weight} ${size}px ${font}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(s, x, y);
}

export function line(g: Ctx, points: readonly Pt[], color: string, width = 1): void {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

/** One straight stroke. */
export function seg(g: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, width = 1): void {
  line(
    g,
    [
      [x1, y1],
      [x2, y2],
    ],
    color,
    width,
  );
}

export function disc(g: Ctx, x: number, y: number, r: number, fill: string | null, stroke?: string): void {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = 1.5;
    g.stroke();
  }
}
