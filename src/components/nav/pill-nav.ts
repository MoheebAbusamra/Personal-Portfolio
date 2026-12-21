import { getMode, MODE_EVENT, toggleMode } from '@/lib/mode';

/**
 * Wires the pill nav: mode switch, small-screen menu, and the highlight that follows
 * the section in view. Safe to call on every page load. Listeners from the
 * previous page are dropped through one AbortController.
 */
let controller: AbortController | null = null;

export function initPillNav(): void {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;

  const nav = document.querySelector<HTMLElement>('[data-pill-nav]');
  if (!nav) return;

  initModeSwitch(nav, signal);
  initMenu(nav, signal);
  initScrollSpy(nav, signal);
}

function initModeSwitch(nav: HTMLElement, signal: AbortSignal): void {
  const button = nav.querySelector<HTMLButtonElement>('[data-mode-switch]');
  if (!button) return;

  const sync = () => button.setAttribute('aria-checked', String(getMode() === 'blueprint'));
  sync();

  button.addEventListener(
    'click',
    () => {
      const rect = button.getBoundingClientRect();
      void toggleMode({ origin: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } });
    },
    { signal },
  );
  document.addEventListener(MODE_EVENT, sync, { signal });
}

function initMenu(nav: HTMLElement, signal: AbortSignal): void {
  const burger = nav.querySelector<HTMLButtonElement>('[data-pill-burger]');
  const panel = document.querySelector<HTMLElement>('[data-pill-panel]');
  if (!burger || !panel) return;

  const setOpen = (open: boolean) => {
    burger.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
  };

  burger.addEventListener('click', () => setOpen(burger.getAttribute('aria-expanded') !== 'true'), {
    signal,
  });
  panel.addEventListener(
    'click',
    (event) => {
      if ((event.target as Element).closest('a')) setOpen(false);
    },
    { signal },
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && !panel.hidden) {
        setOpen(false);
        burger.focus();
      }
    },
    { signal },
  );
}

function initScrollSpy(nav: HTMLElement, signal: AbortSignal): void {
  const links = [...nav.querySelectorAll<HTMLAnchorElement>('a[data-spy]')];
  const mark = nav.querySelector<HTMLElement>('.pill-nav__mark');
  const sections = links
    .map((link) => document.getElementById(link.dataset['spy'] ?? ''))
    .filter((el): el is HTMLElement => el !== null);
  if (!mark || sections.length === 0) return;

  const moveMark = (id: string | null) => {
    const link = links.find((l) => l.dataset['spy'] === id);
    links.forEach((l) => l.toggleAttribute('aria-current', l === link));
    if (!link) {
      nav.removeAttribute('data-has-active');
      return;
    }
    const slot = link.parentElement as HTMLElement;
    mark.style.setProperty('--mark-x', `${slot.offsetLeft}px`);
    mark.style.setProperty('--mark-w', `${slot.offsetWidth}px`);
    nav.setAttribute('data-has-active', '');
  };

  const visible = new Map<string, number>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) visible.set(entry.target.id, entry.intersectionRatio);
      let best: string | null = null;
      let bestRatio = 0;
      for (const [id, ratio] of visible) {
        if (ratio > bestRatio) [best, bestRatio] = [id, ratio];
      }
      moveMark(best);
    },
    { rootMargin: '-35% 0px -45% 0px', threshold: [0, 0.25, 0.5, 0.75, 1] },
  );
  sections.forEach((section) => observer.observe(section));
  signal.addEventListener('abort', () => observer.disconnect());

  // Labels change width between modes, so re-place the highlight.
  document.addEventListener(
    MODE_EVENT,
    () => moveMark(links.find((l) => l.hasAttribute('aria-current'))?.dataset['spy'] ?? null),
    { signal },
  );
}
