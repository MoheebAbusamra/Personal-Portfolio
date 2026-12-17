import { MODE_EVENT } from '@/lib/mode';

/**
 * Draws the leader lines from each hero callout to its anchor on the card:
 * a short horizontal run out of the label, then an angled run to the anchor,
 * ending in an accent dot. Redrawn on resize, font load and mode change.
 */
let controller: AbortController | null = null;

const SVG_NS = 'http://www.w3.org/2000/svg';
const RUN = 56;

export function initLeaderLines(): void {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;

  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const svg = hero?.querySelector<SVGSVGElement>('[data-hero-lines]');
  if (!hero || !svg) return;

  let first = true;
  let fontsReady = false;

  const draw = () => {
    // Wait for web fonts: callout widths change when they swap in.
    if (!fontsReady || getComputedStyle(svg).display === 'none') return;
    const box = hero.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    svg.replaceChildren();

    hero.querySelectorAll<HTMLElement>('[data-callout]').forEach((callout, i) => {
      const id = callout.dataset['callout'];
      const anchor = hero.querySelector<HTMLElement>(`[data-anchor="${id}"]`);
      const head = callout.querySelector<HTMLElement>('[data-callout-head]');
      if (!anchor || !head) return;

      const a = anchor.getBoundingClientRect();
      const h = head.getBoundingClientRect();
      const c = callout.getBoundingClientRect();
      const ax = a.left - box.left;
      const ay = a.top - box.top;
      const leftSide = c.right - box.left < ax;
      const sx = leftSide ? c.right - box.left + 12 : c.left - box.left - 12;
      const sy = h.top - box.top + h.height / 2;
      const kx = sx + (leftSide ? RUN : -RUN);

      const path = document.createElementNS(SVG_NS, 'path');
      path.dataset['line'] = id ?? '';
      path.setAttribute('d', `M${sx} ${sy} H${kx} L${ax} ${ay}`);
      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('cx', String(ax));
      dot.setAttribute('cy', String(ay));
      dot.setAttribute('r', '3.5');

      // Only the first drawing animates. Redraws on resize should not replay it.
      const delay = first ? `${0.3 + i * 0.15}s` : '0s';
      for (const el of [path, dot]) el.style.setProperty('--delay', delay);
      svg.appendChild(path);
      svg.appendChild(dot);
      const len = path.getTotalLength();
      path.style.setProperty('--len', String(len));
      if (!first) {
        path.style.animation = 'none';
        path.style.strokeDashoffset = '0';
        dot.style.animation = 'none';
        dot.style.opacity = '1';
      }
    });
    first = false;
  };

  let frame = 0;
  const schedule = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  };

  const resize = new ResizeObserver(schedule);
  resize.observe(hero);
  signal.addEventListener('abort', () => {
    resize.disconnect();
    cancelAnimationFrame(frame);
  });
  document.addEventListener(MODE_EVENT, schedule, { signal });
  void document.fonts.ready.then(() => {
    fontsReady = true;
    if (!signal.aborted) schedule();
  });
}
