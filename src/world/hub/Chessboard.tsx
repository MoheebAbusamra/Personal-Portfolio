/** The hub floor as a chessboard, its pieces, and the marks for a chosen piece. */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, MathUtils, SRGBColorSpace, type Mesh, type Object3D } from 'three';
import { COLORS } from '../config';
import { useEnding } from '../ending';
import { Flat, ON_FLOOR } from '../Floor';
import { MovingPieces, type PieceName } from '../models';
import { time } from '../play';
import { useGame } from '../store';
import { chess, openBoard, showAll, startPuzzle, tickChess } from './chess';
import { BOARD, squareX, squareZ } from './layout';

const KINDS: readonly (readonly [letter: string, name: PieceName, count: number])[] = [
  ['P', 'lightPawn', 8],
  ['R', 'lightRook', 2],
  ['N', 'lightKnight', 2],
  ['B', 'lightBishop', 2],
  ['Q', 'lightQueen', 1],
  ['K', 'lightKing', 1],
  ['p', 'darkPawn', 8],
  ['r', 'darkRook', 2],
  ['n', 'darkKnight', 2],
  ['b', 'darkBishop', 2],
  ['q', 'darkQueen', 1],
  ['k', 'darkKing', 1],
];

/** The most squares a piece can choose from. */
const MARKS = 28;
const SIDE = BOARD.cell * 8;
const FALL = 0.45;

export function Chessboard() {
  const finished = useGame((s) => s.finished);
  const flying = useEnding((s) => s.stage !== 'off');

  useEffect(() => (finished ? openBoard() : undefined), [finished]);
  // all the pieces for the view from above, a puzzle once the visitor is back
  useEffect(() => {
    if (!finished) return;
    if (flying) showAll();
    else startPuzzle(0);
  }, [finished, flying]);

  useFrame(() => tickChess(time.dt));

  return (
    <group>
      <Board />
      {KINDS.map(([letter, name, count]) => (
        <MovingPieces
          key={name}
          name={name}
          count={count}
          place={(i, o) => stand(letter, i, o)}
          seen={() => chess.stage !== 'off'}
        />
      ))}
      <Marks />
    </group>
  );
}

function stand(letter: string, nth: number, o: Object3D) {
  let seen = 0;
  const man = chess.men.find((m) => m.piece === letter && seen++ === nth);
  if (!man || man.gone) {
    o.scale.setScalar(0);
    return;
  }
  const k = man.size;
  o.position.set(man.x, man.y, man.z);
  o.scale.setScalar(Math.max(0, k * (1 + Math.sin(Math.PI * k) * 0.18)));
  o.rotation.set(0, 0, 0);
  // knights show their profile, toward the middle
  if (letter === 'N' || letter === 'n') o.rotation.y = man.x < BOARD.x ? Math.PI / 2 : -Math.PI / 2;
  if (man.down > 0) {
    const fall = MathUtils.smoothstep(man.down, 0, FALL) * 1.5;
    o.rotation.set(man.dz * fall, 0, -man.dx * fall);
    o.position.y += 0.35 * Math.sin(Math.min(fall, Math.PI / 2));
  }
}

function drawBoard() {
  const cell = 64;
  const rim = 20;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = cell * 8 + rim * 2;
  const c = canvas.getContext('2d')!;
  c.fillStyle = COLORS.sand;
  c.fillRect(0, 0, canvas.width, canvas.width);
  c.fillStyle = COLORS.ground;
  c.fillRect(6, 6, canvas.width - 12, canvas.width - 12);
  for (let i = 0; i < 64; i++) {
    // a1 is a dark square
    c.fillStyle = ((i % 8) + (i >> 3)) % 2 ? '#9cc3e6' : '#2a5392';
    c.fillRect(rim + (i % 8) * cell, rim + (7 - (i >> 3)) * cell, cell, cell);
  }
  return canvas;
}

function Board() {
  const ref = useRef<Mesh>(null);
  const finished = useGame((s) => s.finished);
  const size = useRef(finished ? 1 : 0);
  const map = useMemo(() => {
    const texture = new CanvasTexture(drawBoard());
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  const full = SIDE * (1 + 40 / 512);
  useFrame(() => {
    size.current = MathUtils.damp(size.current, finished ? 1 : 0, 3, time.dt);
    if (!ref.current) return;
    ref.current.visible = size.current > 0.01;
    ref.current.scale.setScalar(size.current);
  });
  return (
    <Flat layer="area" at={[BOARD.x, BOARD.z]} mesh={ref}>
      <planeGeometry args={[full, full]} />
      <meshStandardMaterial map={map} roughness={0.7} {...ON_FLOOR} />
    </Flat>
  );
}

/** A ring under the chosen piece, a dot on every square it can reach. */
function Marks() {
  const dots = useRef<(Mesh | null)[]>([]);
  const ring = useRef<Mesh>(null);
  useFrame(() => {
    const { selected, options } = chess;
    if (ring.current) {
      ring.current.visible = selected !== null;
      if (selected !== null) {
        ring.current.position.x = squareX(selected);
        ring.current.position.z = squareZ(selected);
      }
    }
    const pulse = 1 + Math.sin(time.now * 5) * 0.12;
    dots.current.forEach((dot, i) => {
      const square = options[i];
      if (!dot) return;
      dot.visible = square !== undefined;
      if (square === undefined) return;
      dot.position.x = squareX(square);
      dot.position.z = squareZ(square);
      dot.scale.setScalar(pulse);
    });
  });
  return (
    <>
      <Flat layer="signal" at={[0, 0]} mesh={ring} hidden>
        <ringGeometry args={[0.58, 0.7, 40]} />
        <meshBasicMaterial color="#ffffff" {...ON_FLOOR} toneMapped={false} />
      </Flat>
      {Array.from({ length: MARKS }, (_, i) => (
        <Flat
          key={i}
          layer="signal"
          at={[0, 0]}
          hidden
          mesh={(m) => {
            dots.current[i] = m;
          }}
        >
          <circleGeometry args={[0.3, 24]} />
          <meshBasicMaterial color={COLORS.sand} {...ON_FLOOR} toneMapped={false} />
        </Flat>
      ))}
    </>
  );
}
