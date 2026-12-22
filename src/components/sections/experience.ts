/**
 * Experience page behaviour: each pass arrives once as it scrolls into view. Without
 * JavaScript, or with reduced motion, everything is simply there.
 */
let observer: IntersectionObserver | null = null;

export function initExperience(): void {
  observer?.disconnect();
  observer = null;

  const root = document.querySelector<HTMLElement>('[data-xp]');
  if (!root) return;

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
  root.querySelectorAll('[data-pass]').forEach((el) => io.observe(el));
  observer = io;
}
