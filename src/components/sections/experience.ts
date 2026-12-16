/**
 * Experience page behaviour: place the "Today" mark on the timeline, then let
 * the timeline and each pass arrive once as they scroll into view. Without
 * JavaScript, or with reduced motion, everything is simply there.
 */
let observer: IntersectionObserver | null = null;

export function initExperience(): void {
  observer?.disconnect();
  observer = null;

  const root = document.querySelector<HTMLElement>('[data-xp]');
  if (!root) return;

  const today = root.querySelector<HTMLElement>('.tl__today');
  if (today) {
    const first = Number(today.dataset['firstYear']);
    const years = Number(today.dataset['years']);
    const now = new Date();
    const at = (now.getFullYear() - first + (now.getMonth() + now.getDate() / 31) / 12) / years;
    if (at >= 0 && at <= 1) {
      today.style.setProperty('--now', `${(at * 100).toFixed(2)}%`);
      today.hidden = false;
    }
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  root.setAttribute('data-armed', '');
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute('data-in', '');
        io.unobserve(entry.target);
      }
    },
    { threshold: 0.2 },
  );
  root.querySelectorAll('.tl, [data-pass]').forEach((el) => io.observe(el));
  observer = io;
}
