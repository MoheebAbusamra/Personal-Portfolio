import { getMode, MODE_EVENT, toggleMode } from '@/lib/mode';

/**
 * Wires the pill nav: mode switch, small-screen menu, and the highlight under
 * the current page. Safe to call on every page load. Listeners from the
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
  initActiveMark(nav, signal);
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

/**
 * The highlight sits under the current page's item. While the footer, which
 * holds the contact details, is on screen it moves to Contact.
 */
function initActiveMark(nav: HTMLElement, signal: AbortSignal): void {
  const mark = nav.querySelector<HTMLElement>('.pill-nav__mark');
  const links = [...nav.querySelectorAll<HTMLAnchorElement>('.pill-nav__item')];
  if (!mark) return;
  const page = links.find((l) => l.getAttribute('aria-current') === 'page') ?? null;
  const contact = nav.querySelector<HTMLAnchorElement>('[data-footer-link]');
  let active = page;

  const place = (animate: boolean) => {
    if (!active) {
      nav.removeAttribute('data-has-active');
      return;
    }
    const slot = active.parentElement as HTMLElement;
    mark.style.transition = animate ? '' : 'none';
    mark.style.setProperty('--mark-x', `${slot.offsetLeft}px`);
    mark.style.setProperty('--mark-w', `${slot.offsetWidth}px`);
    nav.setAttribute('data-has-active', '');
    links.forEach((l) => l.toggleAttribute('data-active', l === active));
  };
  place(false);

  const footer = document.getElementById('contact');
  if (contact && footer) {
    const observer = new IntersectionObserver(
      ([entry]) => {
        active = entry?.isIntersecting ? contact : page;
        place(true);
      },
      { threshold: 0.35 },
    );
    observer.observe(footer);
    signal.addEventListener('abort', () => observer.disconnect());
  }

  // Labels change width between modes, so re-place the highlight.
  document.addEventListener(MODE_EVENT, () => place(false), { signal });
  window.addEventListener('resize', () => place(false), { signal });
}
