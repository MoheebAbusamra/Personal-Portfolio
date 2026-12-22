/**
 * The technical home. A knight tours the board, every landing turns a tile, and
 * the tiles with a piece open into something that runs. This file has the
 * rules, the words and the dialog. stage.ts draws.
 *
 * The page works without the tour: every place is also a button under the board.
 */
import { clamp } from './machines/kit';
import { mountMachine, type Mounted } from './machines/mount';
import { PLACES, type Place, type PlaceId } from './places';
import { makeStage, type Stage } from './stage';
import { column, nameOf, jumps, ranked, shortest, solve, SQUARES, squareOf } from './tour';

/** How a page starts: with a fresh board, a finished one, or a finished one with a place open. */
export type Start = 'tour' | 'done' | PlaceId;

const SEEN_KEY = 'ma:tour';
const HOME = squareOf('e1');
/** With no click for this long, the knight starts by itself. */
const PATIENCE = 9000;
const EASE = 'cubic-bezier(.6,0,.2,1)';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const placeOn = new Map(PLACES.map((place) => [squareOf(place.square), place]));

const seen = {
  get: () => {
    try {
      return sessionStorage.getItem(SEEN_KEY) === '1';
    } catch {
      return false;
    }
  },
  set: () => {
    try {
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      // no storage, so the tour starts over next time
    }
  },
};

type State = 'idle' | 'touring' | 'driving' | 'hopping' | 'done';

export function openBoard(root: HTMLElement): { close(): void } {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const find = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-board-${name}]`)!;
  const line = find('line');
  const actions = find('actions');
  const labels = find('labels');
  const talk = find('talk');
  const dialog = find<HTMLDialogElement>('dialog');
  const dialogBody = find('dialog-body');
  const buttons = new Map(
    [...root.querySelectorAll<HTMLButtonElement>('[data-place]')].map((b) => [b.dataset['place'], b]),
  );

  const life = new AbortController();
  const { signal } = life;
  let state: State = 'idle';
  let hurry = false;
  let visited = new Set<number>();
  let stage: Stage | null = null;

  /* ---------- words ---------- */
  const say = (words: string) => (line.textContent = words);
  const offer = (...list: [label: string, run: () => void][]) => {
    actions.replaceChildren(
      ...list.map(([label, run]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'board__action';
        button.textContent = label;
        button.addEventListener('click', run);
        return button;
      }),
    );
  };

  /* ---------- labels over the board ---------- */
  interface Tag {
    el: HTMLElement;
    /** Shown at least until this moment. */
    until: number;
    width: number;
  }
  const tags = new Map(
    PLACES.map((place) => {
      const el = document.createElement('span');
      el.className = 'board__tag';
      el.textContent = place.name;
      labels.append(el);
      return [place.id, { el, until: 0, width: 0 }] as [PlaceId, Tag];
    }),
  );
  /** The place under the pointer or focus in the list. */
  let pointed: PlaceId | null = null;
  let counts: { el: HTMLElement; square: number }[] = [];
  /** The numbers on the squares the knight can reach: how many ways out each one has. */
  const count = (show: boolean) => {
    counts.forEach(({ el }) => el.remove());
    counts = [];
    if (!show || !stage) return;
    counts = ranked(stage.knightOn, visited).map(({ square, ways }, i) => {
      const el = document.createElement('span');
      el.className = i ? 'board__count' : 'board__count is-best';
      el.textContent = String(ways);
      labels.append(el);
      return { el, square };
    });
  };

  const isOut = (place: Place) =>
    place.id === 'chess' ? state === 'done' : visited.has(squareOf(place.square));
  const squareNow = (place: Place) =>
    place.id === 'chess' && stage ? stage.knightOn : squareOf(place.square);

  function onFrame(): void {
    if (!stage) return;
    const move = (el: HTMLElement, [x, y]: [number, number]) =>
      (el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`);
    const view = root.clientWidth;
    const wide = view > 700;
    const all = state === 'done' && wide;
    const now = performance.now();
    for (const place of PLACES) {
      const tag = tags.get(place.id)!;
      const square = squareNow(place);
      const on = isOut(place) && (all || now < tag.until || stage.hovered === square);
      if (on !== tag.el.classList.contains('is-on')) {
        tag.width = tag.el.offsetWidth;
        tag.el.classList.toggle('is-on', on);
      }
      tag.el.classList.toggle('is-lit', on && place.id === pointed);
      if (!on) continue;
      // beside the outer columns when there is room, otherwise in front of the piece
      const side = wide && place.id !== 'chess' ? { 0: -1, 7: 1 }[column(square)] : undefined;
      const [x, y] = side ? stage.spot(square, side * 0.75) : stage.spot(square, 0, 0.55);
      const left = side ? (side < 0 ? x - tag.width : x) : x - tag.width / 2;
      move(tag.el, [clamp(left, 6, view - tag.width - 6), side ? y - 14 : y + 4]);
    }
    for (const { el, square } of counts) move(el, stage.spot(square));
  }

  /* ---------- the tour ---------- */
  function land(square: number): void {
    if (!stage) return;
    visited.add(square);
    stage.land(square);
    const place = placeOn.get(square);
    if (!place || place.id === 'chess') return;
    stage.showPiece(place.id);
    tags.get(place.id)!.until = performance.now() + 1700;
    buttons.get(place.id)?.classList.add('is-out');
  }

  async function follow(path: readonly number[]): Promise<void> {
    if (!stage) return;
    state = 'touring';
    hurry = false;
    stage.leanIn();
    offer(['Finish it now', () => (hurry = true)]);
    for (const [i, square] of path.entries()) {
      if (hurry || signal.aborted) break;
      if (square !== stage.knightOn) await stage.hop(square, i < 4 ? 520 : Math.max(150, 330 - i * 7));
      if (signal.aborted) return;
      land(square);
      if (i < 3 && visited.size < SQUARES && !hurry) {
        // the first three jumps are slow, to show how it chooses
        say('It counts the ways out of each square and takes the lowest.');
        count(true);
        await wait(1300);
        count(false);
      } else say(`${visited.size} of ${SQUARES}`);
    }
    if (signal.aborted) return;
    const rest = path.filter((square) => !visited.has(square));
    for (const square of rest) {
      land(square);
      await wait(14);
    }
    if (rest.length) {
      stage.stand(path[path.length - 1]!);
      await wait(450);
    }
    if (!signal.aborted) await finish();
  }

  async function finish(): Promise<void> {
    if (!stage) return;
    seen.set();
    say(`${SQUARES} of ${SQUARES}.`);
    offer();
    const signed = stage.finish();
    for (const square of shortest(stage.knightOn, HOME)) await stage.hop(square, 260);
    await signed;
    if (signal.aborted) return;
    settle();
  }

  /** The finished board, where everything can be opened. */
  function settle(): void {
    state = 'done';
    buttons.forEach((button) => button.classList.add('is-out'));
    say('Every piece on the board opens.');
    offer(['Show the route', () => stage?.toggleRoute()], ['Start again', restart]);
  }

  /** Straight to the finished board, for visitors who have seen the tour or turned motion off. */
  function skipTour(): void {
    if (!stage) return;
    for (const square of solve(HOME) ?? []) land(square);
    stage.stand(HOME);
    void stage.finish();
    settle();
  }

  function restart(): void {
    if (!stage) return;
    visited = new Set();
    count(false);
    stage.clear();
    buttons.forEach((button) => button.classList.remove('is-out'));
    intro();
  }

  function intro(): void {
    state = 'idle';
    say('Pick a square. The knight will visit all 64.');
    offer(['Pick one for me', () => begin(Math.floor(Math.random() * SQUARES))], ['I will drive', drive]);
  }

  function begin(square: number): void {
    if (state !== 'idle') return;
    const path = solve(square);
    if (path) void follow(path);
  }

  /* ---------- the visitor moves the knight ---------- */
  function drive(): void {
    if (state !== 'idle' || !stage) return;
    state = 'driving';
    land(stage.knightOn);
    nextMove();
  }

  function nextMove(): void {
    if (!stage) return;
    if (visited.size === SQUARES) {
      state = 'touring';
      void finish();
      return;
    }
    state = 'driving';
    count(true);
    say(
      counts.length
        ? `${visited.size} of ${SQUARES}. The number is how many ways out a square has.`
        : `Stuck on ${nameOf(stage.knightOn)} after ${visited.size}. Low numbers first is the trick.`,
    );
    offer(['Let it finish', takeOver], ['Start again', restart]);
  }

  async function driveTo(square: number): Promise<void> {
    if (!stage) return;
    state = 'hopping';
    count(false);
    await stage.hop(square, 420);
    if (signal.aborted) return;
    land(square);
    nextMove();
  }

  function takeOver(): void {
    if (!stage) return;
    for (const { square } of ranked(stage.knightOn, visited)) {
      const path = solve(square, visited);
      if (!path) continue;
      count(false);
      void follow(path);
      return;
    }
    say('No full tour is left from here. Start again.');
  }

  /* ---------- opening a place ---------- */
  let machine: Mounted | null = null;
  let from = 'inset(50%)';
  let moving = false;

  async function open(place: Place): Promise<void> {
    if (dialog.open || moving) return;
    moving = true;
    if (state === 'touring') hurry = true;
    const square = squareNow(place);
    if (stage) {
      stage.lookAt(square);
      if (!calm) await wait(420);
      if (signal.aborted) return;
      const box = stage.boxOf(square);
      from = `inset(${box.top}px ${box.right}px ${box.bottom}px ${box.left}px)`;
    }

    const template = root.querySelector<HTMLTemplateElement>(`template[data-place-card="${place.id}"]`);
    if (template) dialogBody.replaceChildren(template.content.cloneNode(true));
    dialog.setAttribute('aria-label', place.name);
    dialog.showModal();
    const host = dialogBody.querySelector<HTMLElement>('[data-machine]');
    if (host && place.machine) {
      machine = mountMachine(host, place.machine.make(), `${place.name}. ${place.machine.say}`);
    }
    if (!calm) {
      await dialog.animate([{ clipPath: from }, { clipPath: 'inset(0)' }], { duration: 520, easing: EASE })
        .finished;
    }
    // the tour behind it still has to end, so the board rests only once it has
    if (state === 'done') stage?.rest(true);
    moving = false;
  }

  async function shut(): Promise<void> {
    if (!dialog.open || moving) return;
    moving = true;
    stage?.rest(false);
    if (!calm) {
      await dialog.animate([{ clipPath: 'inset(0)' }, { clipPath: from }], { duration: 380, easing: EASE })
        .finished;
    }
    machine?.remove();
    machine = null;
    dialog.close();
    dialogBody.replaceChildren();
    stage?.lookAt(null);
    moving = false;
  }

  /* ---------- wiring ---------- */
  for (const place of PLACES) {
    const button = buttons.get(place.id);
    button?.addEventListener('click', () => void open(place), { signal });
    for (const event of ['pointerenter', 'focus']) {
      button?.addEventListener(event, () => (pointed = place.id), { signal });
    }
    for (const event of ['pointerleave', 'blur']) {
      button?.addEventListener(event, () => (pointed = null), { signal });
    }
  }
  find('shut').addEventListener('click', () => void shut(), { signal });
  dialog.addEventListener(
    'cancel',
    (event) => {
      event.preventDefault();
      void shut();
    },
    { signal },
  );

  const usable = (square: number): Place | 'move' | 'start' | null => {
    if (state === 'driving' && stage && jumps(stage.knightOn, visited).includes(square)) return 'move';
    if (state === 'done' && square === stage?.knightOn) return PLACES.find((p) => p.id === 'chess') ?? null;
    const place = placeOn.get(square);
    if (place && place.id !== 'chess' && visited.has(square)) return place;
    return state === 'idle' ? 'start' : null;
  };

  let patience = 0;
  try {
    stage = makeStage({
      host: find('scene'),
      calm,
      pieces: PLACES.map(({ id, square }) => ({ id, square: squareOf(square) })),
      name: root.dataset['name'] ?? '',
      role: root.dataset['role'] ?? '',
      canUse: (square) => usable(square) !== null,
      onPick(square) {
        const what = usable(square);
        if (what === 'move') void driveTo(square);
        else if (what === 'start') begin(square);
        else if (what) void open(what);
      },
      onFrame,
    });
  } catch {
    root.classList.add('is-flat');
  }

  const resize = new ResizeObserver(() => {
    const header = document.querySelector<HTMLElement>('[data-strap]')?.offsetHeight ?? 0;
    // the words change height, so the board keeps a steady share of the page
    const words = Math.min(root.clientHeight * 0.3, root.clientWidth < 700 ? 240 : 200);
    stage?.resize(header + 16, words);
  });
  resize.observe(root);

  const start = (root.dataset['start'] ?? 'tour') as Start;
  if (!stage) {
    say('Pick anything to open it.');
    buttons.forEach((button) => button.classList.add('is-out'));
  } else if (calm || start !== 'tour' || seen.get()) skipTour();
  else {
    stage.stand(HOME);
    intro();
    patience = window.setTimeout(() => begin(HOME), PATIENCE);
    const awake = () => window.clearTimeout(patience);
    root.addEventListener('pointermove', awake, { signal, once: true });
    root.addEventListener('focusin', awake, { signal, once: true });
  }
  const first = PLACES.find((place) => place.id === start);
  if (first) void open(first);
  talk.hidden = false;

  return {
    close() {
      life.abort();
      window.clearTimeout(patience);
      resize.disconnect();
      machine?.remove();
      if (dialog.open) dialog.close();
      dialogBody.replaceChildren();
      labels.replaceChildren();
      actions.replaceChildren();
      root.classList.remove('is-flat');
      stage?.dispose();
      stage = null;
    },
  };
}
