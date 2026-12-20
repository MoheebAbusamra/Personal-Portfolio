/**
 * The ending. With all three zones built the camera rises until the whole sheet
 * is in view, the hub turns into a chessboard, the signature writes itself, and
 * a card shows what the visitor reached. Then the world is theirs to play in.
 */
import { MathUtils, Vector3 } from 'three';
import { create } from 'zustand';
import { allBuilt } from './build';
import { useChallenge } from './challenge';
import { resetCombat, setTip } from './combat';
import { SHEET } from './config';
import { BOARD } from './hub/layout';
import { calm, mode, orders } from './play';
import { sound } from './sound';
import { useGame } from './store';

export type EndingStage = 'off' | 'rise' | 'card' | 'back';

export const useEnding = create<{ stage: EndingStage }>()(() => ({ stage: 'off' }));

/** Seconds from the start of the scene. */
const RISE = 5;
const BOARD_AT = 1;
const SIGN_AT = 4.4;
const SIGN = 2.6;
const CARD_AT = 7.8;
const BACK = 2.6;
/** A moment after the last zone is done, before the camera leaves. */
const PAUSE = 1.6;

/** Read by the camera, the floor and the signature. */
export const scene = {
  t: 0,
  wait: 0,
  /** How much of the signature is written, 0 to 1. */
  written: useGame.getState().finished ? 1 : 0,
  /** How far the card has pushed the sheet aside, 0 to 1. */
  aside: 0,
};

export function startEnding() {
  if (useEnding.getState().stage !== 'off') return;
  resetCombat();
  setTip('');
  mode.control = 'still';
  mode.fly.k = 0;
  Object.assign(scene, { t: 0, written: 0, aside: 0 });
  useEnding.setState({ stage: 'rise' });
  sound.finale();
}

/** Straight to the card. */
export function skipToCard() {
  if (useEnding.getState().stage === 'rise') scene.t = Math.max(scene.t, CARD_AT);
}

/** Back down to the robot, which now stands on the chessboard. */
export function keepPlaying() {
  if (useEnding.getState().stage !== 'card') return;
  scene.t = 0;
  orders.place = { x: BOARD.x, z: BOARD.z, yaw: Math.PI, car: false };
  useEnding.setState({ stage: 'back' });
  sound.rise();
}

/** Once a frame, in game time. */
export function tickEnding(dt: number) {
  const { stage } = useEnding.getState();
  const game = useGame.getState();
  if (stage === 'off') {
    const ready =
      allBuilt() && !game.finished && game.phase === 'playing' && useChallenge.getState().active === null;
    scene.wait = ready ? scene.wait + dt : 0;
    if (scene.wait > PAUSE) startEnding();
    if (!game.finished) scene.written = 0;
    return;
  }
  scene.t += dt;
  if (stage === 'back') {
    mode.fly.k = calm ? 0 : Math.max(0, 1 - scene.t / BACK);
    if (mode.fly.k > 0) return;
    mode.control = 'free';
    useEnding.setState({ stage: 'off' });
    setTip('The hub is a chessboard now. Moheeb’s football pitch is behind the Data Science Lab.');
    return;
  }
  mode.fly.k = calm ? 1 : Math.min(1, scene.t / RISE);
  if (scene.t > BOARD_AT && !game.finished) game.finishGame();
  const written = calm ? 1 : MathUtils.clamp((scene.t - SIGN_AT) / SIGN, 0, 1);
  if (written > 0 && scene.written === 0) sound.write();
  scene.written = written;
  if (stage === 'rise' && scene.t > CARD_AT) useEnding.setState({ stage: 'card' });
  scene.aside = MathUtils.damp(
    scene.aside,
    useEnding.getState().stage === 'card' ? 1 : 0,
    calm ? 99 : 2.6,
    dt,
  );
}

const TILT = MathUtils.degToRad(62);
const MID = { x: (SHEET.minX + SHEET.maxX) / 2, z: (SHEET.minZ + SHEET.maxZ) / 2 };

/** Puts the camera where the whole sheet fits into the part of the screen that the card leaves free. */
export function overview(at: Vector3, look: Vector3, width: number, height: number) {
  const aspect = width / height;
  const tan = 2 * Math.tan(MathUtils.degToRad(22.5));
  // the card sits on the right, on narrow screens at the bottom
  const right = width > 860 ? Math.min(0.5, 456 / width) * scene.aside : 0;
  const bottom = width > 860 ? 0 : 0.6 * scene.aside;
  const top = 0.08;
  const wide = SHEET.maxX - SHEET.minX;
  const deep = (SHEET.maxZ - SHEET.minZ) * Math.sin(TILT);
  const away = Math.max(
    (wide * (1.16 + right * 0.35)) / (tan * aspect * (1 - right)),
    (deep * 1.12) / (tan * (1 - top - bottom)),
  );
  const x = MID.x + (right / 2) * tan * aspect * away;
  const z = MID.z + (((bottom - top) / 2) * tan * away) / Math.sin(TILT);
  look.set(x, 0, z);
  at.set(x, Math.sin(TILT) * away, z + Math.cos(TILT) * away);
}
