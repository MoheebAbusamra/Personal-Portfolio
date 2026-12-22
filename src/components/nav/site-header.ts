import { getMode, MODE_EVENT, setMode, type Mode } from '@/lib/mode';

/**
 * Wires the strap: the Simple and Technical tabs, the small-screen menu, and
 * the highlight under the current page. Safe to call on every page load.
 * Listeners from the previous page are dropped through one AbortController.
 */
let controller: AbortController | null = null;

export function initSiteHeader(): void {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;

  const strap = document.querySelector<HTMLElement>('[data-strap]');
  if (!strap) return;

  initWorlds(strap, signal);
  initMenu(strap, signal);
  initActiveMark(strap, signal);
}

function initWorlds(strap: HTMLElement, signal: AbortSignal): void {
  const tabs = [...strap.querySelectorAll<HTMLButtonElement>('[data-world]')];
  const sync = () => {
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset['world'] === getMode()));
  };
  sync();

  for (const tab of tabs) {
    tab.addEventListener(
      'click',
      () => {
        const rect = tab.getBoundingClientRect();
        const origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        void setMode(tab.dataset['world'] as Mode, { origin });
      },
      { signal },
    );
  }
  document.addEventListener(MODE_EVENT, sync, { signal });
}

function initMenu(strap: HTMLElement, signal: AbortSignal): void {
  const burger = strap.querySelector<HTMLButtonElement>('[data-burger]');
  const panel = document.querySelector<HTMLElement>('[data-panel]');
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
function initActiveMark(strap: HTMLElement, signal: AbortSignal): void {
  const mark = strap.querySelector<HTMLElement>('.strap__mark');
  const links = [...strap.querySelectorAll<HTMLAnchorElement>('.strap__item')];
  if (!mark) return;
  const page = links.find((l) => l.getAttribute('aria-current') === 'page') ?? null;
  const contact = strap.querySelector<HTMLAnchorElement>('[data-footer-link]');
  let active = page;

  const place = (animate: boolean) => {
    links.forEach((l) => l.toggleAttribute('data-active', l === active));
    if (!active) {
      strap.removeAttribute('data-has-active');
      return;
    }
    const slot = active.parentElement as HTMLElement;
    mark.style.transition = animate ? '' : 'none';
    mark.style.setProperty('--mark-x', `${slot.offsetLeft}px`);
    mark.style.setProperty('--mark-w', `${slot.offsetWidth}px`);
    strap.setAttribute('data-has-active', '');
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
