/**
 * Loads the board in technical mode only, so the simple pages stay light. It
 * comes and goes with the mode, and starts loading when someone reaches for
 * the robot in the top bar.
 */
import { getMode, MODE_EVENT } from '@/lib/mode';

const load = () => import('./board');

let controller: AbortController | null = null;

export function initBoard(): void {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  const root = document.querySelector<HTMLElement>('[data-board]');
  if (!root) return;

  let open: { close(): void } | null = null;
  const sync = async () => {
    if (getMode() !== 'blueprint') {
      open?.close();
      open = null;
      return;
    }
    const { openBoard } = await load();
    // the page or the mode may have changed while it loaded
    if (signal.aborted || open || getMode() !== 'blueprint') return;
    open = openBoard(root);
  };
  void sync();

  document.addEventListener(MODE_EVENT, () => void sync(), { signal });
  document.addEventListener('astro:before-swap', () => controller?.abort(), { signal });
  signal.addEventListener('abort', () => open?.close());

  const robot = document.querySelector('[data-guide-button]');
  for (const event of ['pointerenter', 'focus']) {
    robot?.addEventListener(event, () => void load(), { signal, once: true });
  }
}
