/**
 * Every sound in the game, made on the spot with the Web Audio API, so there is
 * nothing to download. Browsers only allow sound after a click, so it starts
 * with the Start button.
 */
import { useSyncExternalStore } from 'react';

const KEY = 'ma:sound';

function savedMute() {
  try {
    return localStorage.getItem(KEY) === 'off';
  } catch {
    return false;
  }
}

let muted = typeof window !== 'undefined' && savedMute();
const listeners = new Set<() => void>();

interface Mixer {
  ctx: AudioContext;
  out: GainNode;
  noise: AudioBuffer;
  engine: { a: OscillatorNode; b: OscillatorNode; filter: BiquadFilterNode; gain: GainNode };
  charge: { osc: OscillatorNode; gain: GainNode };
}

let mixer: Mixer | null = null;
const LOUD = 0.5;

function createMixer(): Mixer {
  const ctx = new AudioContext();
  const out = ctx.createGain();
  out.gain.value = muted ? 0 : LOUD;
  // keeps many sounds at once from clipping
  const limit = ctx.createDynamicsCompressor();
  out.connect(limit).connect(ctx.destination);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  // the room: a very quiet low hum of machines and air
  const hum = ctx.createGain();
  hum.gain.value = 0.035;
  hum.connect(out);
  for (const [f, type] of [
    [55, 'triangle'],
    [82.6, 'sine'],
    [110.4, 'sine'],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.connect(hum);
    o.start();
  }
  const air = ctx.createBufferSource();
  air.buffer = noise;
  air.loop = true;
  const airFilter = ctx.createBiquadFilter();
  airFilter.type = 'lowpass';
  airFilter.frequency.value = 240;
  const airGain = ctx.createGain();
  airGain.gain.value = 0.05;
  air.connect(airFilter).connect(airGain).connect(out);
  air.start();

  // the car: two low voices behind a filter that opens with the speed
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const a = ctx.createOscillator();
  const b = ctx.createOscillator();
  a.type = 'sawtooth';
  b.type = 'square';
  a.connect(filter);
  b.connect(filter);
  filter.connect(gain).connect(out);
  a.start();
  b.start();

  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  const chargeFilter = ctx.createBiquadFilter();
  chargeFilter.type = 'lowpass';
  chargeFilter.frequency.value = 900;
  const chargeGain = ctx.createGain();
  chargeGain.gain.value = 0;
  osc.connect(chargeFilter).connect(chargeGain).connect(out);
  osc.start();

  return { ctx, out, noise, engine: { a, b, filter, gain }, charge: { osc, gain: chargeGain } };
}

interface Tone {
  type?: OscillatorType;
  from: number;
  to?: number;
  time: number;
  gain: number;
  delay?: number;
}

function tone({ type = 'sine', from, to = from, time, gain, delay = 0 }: Tone) {
  if (!mixer || muted) return;
  const { ctx, out } = mixer;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + time);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + time + 0.02);
}

interface Hiss {
  type?: BiquadFilterType;
  from: number;
  to?: number;
  q?: number;
  time: number;
  gain: number;
  delay?: number;
}

function hiss({ type = 'bandpass', from, to = from, q = 1, time, gain, delay = 0 }: Hiss) {
  if (!mixer || muted) return;
  const { ctx, out, noise } = mixer;
  const t = ctx.currentTime + delay;
  const n = ctx.createBufferSource();
  n.buffer = noise;
  n.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + time);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  n.connect(f).connect(g).connect(out);
  n.start(t, Math.random() * 0.8);
  n.stop(t + time + 0.02);
}

const vary = (n: number, by = 0.06) => n * (1 - by + Math.random() * by * 2);

export const sound = {
  /** Call from a click. */
  start() {
    if (typeof AudioContext === 'undefined') return;
    mixer ??= createMixer();
    void mixer.ctx.resume();
  },
  /** Silent while the tab is hidden. */
  pause(hidden: boolean) {
    if (!mixer) return;
    void (hidden ? mixer.ctx.suspend() : mixer.ctx.resume());
  },
  toggle() {
    muted = !muted;
    if (mixer) mixer.out.gain.setTargetAtTime(muted ? 0 : LOUD, mixer.ctx.currentTime, 0.02);
    try {
      localStorage.setItem(KEY, muted ? 'off' : 'on');
    } catch {
      // the button still works for this visit
    }
    listeners.forEach((l) => l());
  },

  /** Every frame: the car's engine, 0 is off. */
  engine(speed: number, on: boolean) {
    if (!mixer) return;
    const { a, b, filter, gain } = mixer.engine;
    const t = mixer.ctx.currentTime;
    const f = 46 + speed * 6.4;
    a.frequency.setTargetAtTime(f, t, 0.06);
    b.frequency.setTargetAtTime(f * 0.505, t, 0.06);
    filter.frequency.setTargetAtTime(190 + speed * 58, t, 0.08);
    gain.gain.setTargetAtTime(on ? 0.07 + speed * 0.0035 : 0, t, 0.09);
  },
  /** Every frame: the strong shot building up, 0 to 1. */
  charge(level: number) {
    if (!mixer) return;
    const t = mixer.ctx.currentTime;
    mixer.charge.osc.frequency.setTargetAtTime(110 + level * 420, t, 0.03);
    mixer.charge.gain.gain.setTargetAtTime(level > 0 ? 0.02 + level * 0.05 : 0, t, 0.03);
  },

  shot() {
    tone({ type: 'square', from: vary(920), to: 170, time: 0.09, gain: 0.13 });
    hiss({ type: 'highpass', from: 2600, time: 0.05, gain: 0.16 });
    tone({ from: 150, to: 60, time: 0.08, gain: 0.28 });
  },
  bigShot() {
    tone({ type: 'sawtooth', from: 520, to: 62, time: 0.34, gain: 0.24 });
    tone({ from: 130, to: 38, time: 0.3, gain: 0.6 });
    hiss({ from: 1800, to: 260, time: 0.26, gain: 0.4 });
  },
  hit() {
    hiss({ from: vary(3000), to: 900, q: 2, time: 0.06, gain: 0.3 });
    tone({ type: 'triangle', from: vary(320), to: 130, time: 0.07, gain: 0.26 });
  },
  clank() {
    for (const f of [1240, 1870, 2730])
      tone({ type: 'square', from: vary(f, 0.02), time: 0.12, gain: 0.035 });
    hiss({ from: 4200, q: 3, time: 0.03, gain: 0.2 });
  },
  shieldBreak() {
    for (let i = 0; i < 6; i++)
      tone({ type: 'triangle', from: vary(2100, 0.4), to: 700, time: 0.22, gain: 0.08, delay: i * 0.022 });
    hiss({ type: 'highpass', from: 1500, time: 0.25, gain: 0.3 });
  },
  crash() {
    hiss({ type: 'lowpass', from: 1500, to: 120, time: 0.4, gain: 0.8 });
    tone({ from: 110, to: 32, time: 0.35, gain: 0.7 });
    for (const f of [420, 633, 910]) tone({ type: 'square', from: vary(f), time: 0.2, gain: 0.05 });
  },
  /** Car against car, from a nudge to a hard hit. */
  bump(hard: number) {
    hiss({
      type: 'lowpass',
      from: 700 + hard * 700,
      to: 120,
      time: 0.16 + hard * 0.16,
      gain: 0.35 + hard * 0.4,
    });
    tone({ from: 130, to: 44, time: 0.18 + hard * 0.1, gain: 0.35 + hard * 0.35 });
    for (const f of [310, 505]) tone({ type: 'square', from: vary(f), time: 0.1, gain: 0.03 + hard * 0.03 });
  },
  /** The scale of the scanner moves, higher the further it goes. */
  dial(level: number) {
    tone({ type: 'triangle', from: 320 + level * 520, time: 0.08, gain: 0.2 });
  },
  tick() {
    tone({ type: 'square', from: vary(210, 0.05), to: 150, time: 0.05, gain: 0.06 });
  },
  good() {
    tone({ type: 'triangle', from: 660, time: 0.1, gain: 0.2 });
    tone({ type: 'triangle', from: 990, time: 0.16, gain: 0.2, delay: 0.07 });
  },
  bad() {
    tone({ type: 'sawtooth', from: 210, to: 90, time: 0.26, gain: 0.2 });
    hiss({ type: 'lowpass', from: 700, to: 160, time: 0.14, gain: 0.3 });
  },
  /** Something small drops out, and something small bursts. */
  drip() {
    tone({ from: vary(520, 0.1), to: 190, time: 0.12, gain: 0.22 });
  },
  pop() {
    tone({ type: 'triangle', from: vary(300, 0.1), to: 620, time: 0.07, gain: 0.2 });
    hiss({ type: 'highpass', from: 2200, time: 0.05, gain: 0.14 });
  },
  /** A booking request bounces off. */
  refuse() {
    tone({ type: 'square', from: vary(330, 0.12), to: 180, time: 0.05, gain: 0.05 });
    hiss({ from: vary(1900), q: 2, time: 0.04, gain: 0.14 });
  },
  explode() {
    hiss({ type: 'lowpass', from: 2400, to: 70, time: 0.85, gain: 1 });
    tone({ from: 95, to: 26, time: 0.7, gain: 0.9 });
    hiss({ type: 'highpass', from: 3200, time: 0.3, gain: 0.22, delay: 0.05 });
  },
  hurt() {
    tone({ type: 'sawtooth', from: 240, to: 55, time: 0.26, gain: 0.3 });
    hiss({ type: 'lowpass', from: 900, to: 140, time: 0.2, gain: 0.5 });
  },
  dash() {
    hiss({ from: 700, to: 2600, q: 1.5, time: 0.18, gain: 0.34 });
  },
  /** Locks, clicks and a motor, in the order the parts fold. */
  transform() {
    tone({ type: 'sawtooth', from: 130, to: 420, time: 0.42, gain: 0.05 });
    tone({ type: 'sawtooth', from: 380, to: 160, time: 0.4, gain: 0.045, delay: 0.42 });
    for (const d of [0.02, 0.13, 0.22, 0.36, 0.47, 0.6, 0.72]) {
      hiss({ from: vary(2600, 0.3), q: 4, time: 0.035, gain: 0.5, delay: d });
      tone({ type: 'square', from: vary(210, 0.2), to: 90, time: 0.05, gain: 0.12, delay: d });
    }
    tone({ from: 120, to: 44, time: 0.22, gain: 0.55, delay: 0.92 });
    hiss({ type: 'lowpass', from: 900, to: 200, time: 0.14, gain: 0.5, delay: 0.92 });
  },
  leap() {
    hiss({ from: 300, to: 1800, time: 0.4, gain: 0.3 });
    tone({ type: 'triangle', from: 140, to: 420, time: 0.35, gain: 0.16 });
  },
  shockwave() {
    tone({ from: 85, to: 24, time: 0.6, gain: 1 });
    hiss({ type: 'lowpass', from: 1100, to: 80, time: 0.5, gain: 0.8 });
  },
  powerUp() {
    [330, 440, 554, 660].forEach((f, i) =>
      tone({ type: 'triangle', from: f, time: 0.16, gain: 0.16, delay: i * 0.055 }),
    );
  },
  warn() {
    tone({ type: 'square', from: 196, to: 233, time: 0.28, gain: 0.07 });
  },
  zap() {
    tone({ type: 'square', from: vary(620), to: 1300, time: 0.07, gain: 0.06 });
  },
  glitch() {
    for (let i = 0; i < 5; i++)
      tone({ type: 'square', from: 200 + Math.random() * 1800, time: 0.03, gain: 0.06, delay: i * 0.028 });
  },
  gate() {
    tone({ type: 'sawtooth', from: 60, to: 95, time: 1.3, gain: 0.14 });
    hiss({ type: 'lowpass', from: 420, time: 1.3, gain: 0.3 });
    tone({ from: 90, to: 40, time: 0.3, gain: 0.7, delay: 1.25 });
  },
  /** A zone turns solid: a long rumble, and parts that lock into place. */
  build() {
    tone({ type: 'sawtooth', from: 48, to: 120, time: 3.2, gain: 0.1 });
    hiss({ type: 'lowpass', from: 240, to: 1300, time: 3.2, gain: 0.34 });
    for (let i = 0; i < 16; i++) {
      const delay = 0.15 + i * 0.19;
      hiss({ from: vary(2300, 0.35), q: 4, time: 0.04, gain: 0.34, delay });
      tone({ type: 'triangle', from: vary(180 + i * 26, 0.05), to: 90, time: 0.07, gain: 0.12, delay });
    }
    [262, 330, 392, 523].forEach((f) => tone({ type: 'triangle', from: f, time: 1, gain: 0.11, delay: 3.2 }));
  },
  /** The camera rises over the finished world. */
  finale() {
    const chord = [131, 196, 262, 330, 392, 523, 659];
    chord.forEach((f, i) => {
      tone({ type: 'triangle', from: f, time: 5.4 - i * 0.5, gain: 0.1, delay: i * 0.5 });
      tone({ type: 'sine', from: f * 2, time: 1.2, gain: 0.04, delay: i * 0.5 });
    });
    hiss({ type: 'lowpass', from: 300, to: 1500, time: 4.6, gain: 0.16 });
  },
  /** A ball meets a boot. */
  kick(hard: number) {
    tone({ from: 190, to: 60, time: 0.12, gain: 0.3 + hard * 0.4 });
    hiss({ type: 'lowpass', from: 900 + hard * 900, to: 200, time: 0.09, gain: 0.2 + hard * 0.2 });
  },
  /** A chessman is put down. */
  wood() {
    tone({ type: 'triangle', from: vary(260), to: 150, time: 0.07, gain: 0.35 });
    hiss({ from: vary(1500), q: 3, time: 0.03, gain: 0.3 });
  },
  /** A pen on paper. */
  write() {
    for (let i = 0; i < 7; i++)
      hiss({ from: vary(3400, 0.3), q: 1.4, time: 0.22, gain: 0.07, delay: i * 0.34 });
  },
  rise() {
    tone({ type: 'sawtooth', from: 70, to: 130, time: 0.7, gain: 0.08 });
    hiss({ type: 'lowpass', from: 500, to: 900, time: 0.6, gain: 0.2 });
  },
  place() {
    tone({ from: 160, to: 60, time: 0.12, gain: 0.5 });
    hiss({ from: 1400, q: 2, time: 0.05, gain: 0.3 });
  },
  count(go: boolean) {
    tone({ type: 'triangle', from: go ? 880 : 440, time: go ? 0.4 : 0.13, gain: 0.25 });
  },
  deliver(won: boolean) {
    (won ? [523, 659, 784, 1046] : [440, 392, 330]).forEach((f, i) =>
      tone({ type: 'triangle', from: f, time: 0.24, gain: 0.2, delay: i * 0.09 }),
    );
  },
};

/** For the mute button. */
export function useMuted() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => muted,
    () => false,
  );
}
