/**
 * Footer behaviour: reveal on scroll, Cairo's local time, and copy the email.
 * Safe to call on every page load. Listeners from the previous page are dropped.
 */
let controller: AbortController | null = null;

const cairoTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Cairo',
  hour: '2-digit',
  minute: '2-digit',
});

export function initFooter(): void {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;

  const footer = document.querySelector<HTMLElement>('[data-footer]');
  if (!footer) return;

  // reveal
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    footer.setAttribute('data-armed', '');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        footer.setAttribute('data-in', '');
        observer.disconnect();
      },
      { threshold: 0.15 },
    );
    observer.observe(footer);
    signal.addEventListener('abort', () => observer.disconnect());
  }

  // clock, refreshed each minute
  const time = footer.querySelector<HTMLTimeElement>('[data-cairo-time]');
  if (time) {
    const tick = () => {
      time.textContent = cairoTime.format(new Date());
    };
    tick();
    const timer = window.setInterval(tick, 30_000);
    signal.addEventListener('abort', () => window.clearInterval(timer));
  }

  // copy the email
  const copy = footer.querySelector<HTMLButtonElement>('[data-copy]');
  const label = copy?.querySelector<HTMLElement>('[data-copy-label]');
  if (copy && label) {
    let reset = 0;
    copy.addEventListener(
      'click',
      async () => {
        try {
          await navigator.clipboard.writeText(copy.dataset['copy'] ?? '');
          label.textContent = 'Copied';
        } catch {
          label.textContent = 'Press Ctrl C';
        }
        window.clearTimeout(reset);
        reset = window.setTimeout(() => (label.textContent = 'Copy'), 1800);
      },
      { signal },
    );
  }
}
