/**
 * Low-poly props built from primitives: one model per project, shown on its
 * pedestal, and the two kinds of "problem" the player shoots.
 *
 * Every prop stands on the ground at its origin and faces +z.
 */
import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Edges, Text } from '@react-three/drei';
import { Shape, type Group } from 'three';
import { COLORS } from './config';
import { FONT_DISPLAY } from './fonts';

type V3 = [number, number, number];

function Box({
  size,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  color,
  edge,
}: {
  size: V3;
  position?: V3;
  rotation?: V3;
  color: string;
  edge?: string;
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.6} metalness={0.1} />
      {edge && <Edges color={edge} threshold={20} />}
    </mesh>
  );
}

function Wheel({ position, radius = 0.22, width = 0.14 }: { position: V3; radius?: number; width?: number }) {
  return (
    <mesh position={position} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[radius, radius, width, 16]} />
      <meshStandardMaterial color="#1b1b1f" roughness={0.9} />
      <Edges color={COLORS.muted} threshold={30} />
    </mesh>
  );
}

/** A simple person: body capsule and head. */
function Figure({ position, color, height = 1.5 }: { position: V3; color: string; height?: number }) {
  const body = height * 0.62;
  return (
    <group position={position}>
      <mesh position={[0, body / 2 + 0.05, 0]}>
        <capsuleGeometry args={[height * 0.17, body - height * 0.34, 4, 12]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      <mesh position={[0, body + height * 0.2, 0]}>
        <sphereGeometry args={[height * 0.13, 16, 12]} />
        <meshStandardMaterial color="#c99a72" roughness={0.8} />
      </mesh>
    </group>
  );
}

function Spin({ speed = 1, children }: { speed?: number; children: ReactNode }) {
  const g = useRef<Group>(null);
  useFrame((_, dt) => {
    if (g.current) g.current.rotation.y += dt * speed;
  });
  return <group ref={g}>{children}</group>;
}

/* ---------- one prop per project ---------- */

/** Census Income: a census form on a clipboard, and twelve people, one flagged. */
function CensusProp() {
  return (
    <group>
      <group position={[0, 0.2, -0.1]} rotation={[-0.25, 0, 0]}>
        <Box size={[1.2, 1.6, 0.06]} position={[0, 0.85, 0]} color="#f4f1e8" edge="#1f2a44" />
        <Box size={[0.5, 0.12, 0.08]} position={[0, 1.66, 0.02]} color="#1f2a44" />
        {[1.3, 1.08, 0.86, 0.64].map((y) => (
          <Box key={y} size={[0.9, 0.04, 0.02]} position={[0, y, 0.04]} color="#9aa3b5" />
        ))}
        <Box size={[0.14, 0.14, 0.03]} position={[-0.32, 0.36, 0.045]} color="#0f766e" />
      </group>
      {Array.from({ length: 12 }, (_, i) => (
        <Figure
          key={i}
          position={[-0.66 + (i % 6) * 0.26, 0, 0.55 + Math.floor(i / 6) * 0.3]}
          color={i === 7 ? '#14b8a6' : '#4b5975'}
          height={0.42}
        />
      ))}
    </group>
  );
}

/** Delivery Time: a delivery scooter with a hot box, and a map pin over it. */
function DeliveryProp() {
  return (
    <group rotation={[0, 0.5, 0]}>
      <Wheel position={[0, 0.25, 0.6]} radius={0.25} />
      <Wheel position={[0, 0.25, -0.55]} radius={0.25} />
      <Box size={[0.36, 0.16, 1.1]} position={[0, 0.42, 0]} color="#1d5fd1" edge="#dbe7fb" />
      <Box size={[0.3, 0.12, 0.45]} position={[0, 0.62, -0.18]} color="#17212f" />
      <Box size={[0.1, 0.6, 0.1]} position={[0, 0.75, 0.55]} rotation={[-0.3, 0, 0]} color="#1d5fd1" />
      <Box size={[0.6, 0.06, 0.06]} position={[0, 1.04, 0.64]} color="#17212f" />
      {/* the insulated food box */}
      <Box size={[0.62, 0.56, 0.56]} position={[0, 0.98, -0.45]} color="#e8d9b5" edge="#17212f" />
      <Spin speed={1.6}>
        <group position={[0, 2.05, 0]}>
          <mesh rotation={[Math.PI, 0, 0]} position={[0, -0.2, 0]}>
            <coneGeometry args={[0.2, 0.45, 16]} />
            <meshStandardMaterial color="#ef4444" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.22, 16, 12]} />
            <meshStandardMaterial color="#ef4444" />
          </mesh>
        </group>
      </Spin>
    </group>
  );
}

/** OfficeOurs: an instructor behind a desk, a student in front, a queue ticket. */
function OfficeOursProp() {
  return (
    <group>
      <Box size={[1.5, 0.08, 0.7]} position={[0, 0.78, -0.2]} color="#fcea9c" edge="#2b0710" />
      {[-0.65, 0.65].map((x) => (
        <Box key={x} size={[0.08, 0.76, 0.6]} position={[x, 0.38, -0.2]} color="#590a1c" />
      ))}
      <Figure position={[0, 0, -0.85]} color="#590a1c" height={1.75} />
      <Figure position={[0.15, 0, 0.6]} color="#a8d4f9" height={1.35} />
      {/* the live queue ticket */}
      <group position={[-0.9, 1.75, 0.3]}>
        <Box size={[0.7, 0.45, 0.05]} color="#590a1c" edge="#fcea9c" />
        <Text font={FONT_DISPLAY} position={[0, 0, 0.04]} fontSize={0.22} color="#fcea9c" anchorX="center">
          #2
        </Text>
      </group>
    </group>
  );
}

/** OpenBook: a bookshelf of session topics under a lamp. */
function OpenBookProp() {
  const books = ['#7a3434', '#2f5d50', '#2c3f6b', '#6b5420', '#2f5d50', '#2b2f3c', '#7a3434'];
  return (
    <group>
      <Box size={[1.7, 0.08, 0.45]} position={[0, 0.06, 0]} color="#4a3a2c" />
      <Box size={[1.7, 0.08, 0.45]} position={[0, 1.0, 0]} color="#4a3a2c" />
      {[-0.83, 0.83].map((x) => (
        <Box key={x} size={[0.06, 1.95, 0.45]} position={[x, 0.98, 0]} color="#4a3a2c" />
      ))}
      {books.map((c, i) => {
        const h = 0.62 + ((i * 37) % 23) / 100;
        return <Box key={i} size={[0.17, h, 0.34]} position={[-0.6 + i * 0.2, 0.1 + h / 2, 0]} color={c} />;
      })}
      {books.slice(0, 5).map((c, i) => {
        const h = 0.55 + ((i * 53) % 25) / 100;
        return (
          <Box
            key={`top-${i}`}
            size={[0.17, h, 0.34]}
            position={[-0.5 + i * 0.22, 1.04 + h / 2, 0]}
            rotation={[0, 0, i === 4 ? -0.35 : 0]}
            color={c}
          />
        );
      })}
      {/* lamp */}
      <mesh position={[0, 2.35, 0.2]}>
        <coneGeometry args={[0.32, 0.22, 16, 1, true]} />
        <meshStandardMaterial color="#3a3733" side={2} />
      </mesh>
      <mesh position={[0, 2.25, 0.2]}>
        <sphereGeometry args={[0.1, 12, 8]} />
        <meshBasicMaterial color="#f2c66d" toneMapped={false} />
      </mesh>
      <pointLight position={[0, 2.1, 0.4]} color="#f2c66d" intensity={3} distance={4} />
    </group>
  );
}

/** PPO on MuJoCo: a four-legged walker on the simulator's checker floor. */
function PpoProp() {
  const legs = useRef<Group>(null);
  useFrame((state) => {
    const g = legs.current;
    if (!g) return;
    const t = state.clock.elapsedTime * 5;
    g.children.forEach((leg, i) => {
      leg.rotation.z = (i % 2 ? 1 : -1) * (0.5 + Math.sin(t + i * Math.PI * 0.5) * 0.25);
    });
  });
  return (
    <group>
      {Array.from({ length: 16 }, (_, i) => (
        <mesh
          key={i}
          position={[-0.75 + (i % 4) * 0.5, 0.03, -0.75 + Math.floor(i / 4) * 0.5]}
          rotation-x={-Math.PI / 2}
        >
          <planeGeometry args={[0.5, 0.5]} />
          <meshStandardMaterial color={(i + Math.floor(i / 4)) % 2 ? '#2b3a55' : '#1f2b42'} />
        </mesh>
      ))}
      <mesh position={[0, 0.75, 0]}>
        <sphereGeometry args={[0.28, 20, 14]} />
        <meshStandardMaterial color="#e8d9b5" roughness={0.4} />
      </mesh>
      <group ref={legs} position={[0, 0.75, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation={[0, Math.PI / 4 + (i * Math.PI) / 2, 0]}>
            <group>
              <mesh position={[0.45, -0.1, 0]} rotation={[0, 0, -0.4]}>
                <capsuleGeometry args={[0.07, 0.6, 4, 8]} />
                <meshStandardMaterial color="#e6edf7" />
              </mesh>
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

/** Factory Fleet: a four-wheeled delivery robot carrying a crate, lidar spinning. */
function FleetProp() {
  return (
    <group rotation={[0, -0.4, 0]}>
      <Box size={[1.0, 0.32, 1.3]} position={[0, 0.42, 0]} color="#3a3a3a" edge="#5fd3c4" />
      {[
        [-0.55, 0.24, 0.42],
        [0.55, 0.24, 0.42],
        [-0.55, 0.24, -0.42],
        [0.55, 0.24, -0.42],
      ].map((p, i) => (
        <Wheel key={i} position={p as V3} />
      ))}
      <Box size={[0.7, 0.55, 0.7]} position={[0, 0.88, -0.15]} color="#a98a5f" edge="#e8d9b5" />
      <mesh position={[0, 0.66, 0.5]}>
        <cylinderGeometry args={[0.1, 0.1, 0.12, 16]} />
        <meshStandardMaterial color="#1d1d1d" />
      </mesh>
      <Spin speed={6}>
        <mesh position={[0, 0.76, 0.5]}>
          <boxGeometry args={[0.18, 0.06, 0.05]} />
          <meshBasicMaterial color="#5fd3c4" toneMapped={false} />
        </mesh>
      </Spin>
    </group>
  );
}

/** Nael Yafi Studio: a furnished corner. Armchair on a rug, a floor lamp and framed art, in the studio's navy and gold. */
function NaelProp() {
  const navy = '#0f2f4f';
  const gold = '#ebc71d';
  const oak = '#b48a5a';
  return (
    <group>
      {/* rug */}
      <mesh position={[0, 0.02, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.9, 1.4]} />
        <meshStandardMaterial color="#e8dcc6" roughness={1} />
      </mesh>
      <mesh position={[0, 0.025, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.5, 0.53, 40]} />
        <meshBasicMaterial color={gold} toneMapped={false} />
      </mesh>
      {/* armchair */}
      <group position={[-0.25, 0, 0.1]} rotation={[0, 0.35, 0]}>
        <Box size={[0.9, 0.32, 0.8]} position={[0, 0.36, 0]} color={navy} />
        <Box size={[0.9, 0.62, 0.16]} position={[0, 0.78, -0.32]} color={navy} />
        {[-0.45, 0.45].map((x) => (
          <Box key={x} size={[0.14, 0.42, 0.8]} position={[x, 0.55, 0]} color={navy} />
        ))}
        {[
          [-0.38, 0.32],
          [0.38, 0.32],
          [-0.38, -0.32],
          [0.38, -0.32],
        ].map(([x, z]) => (
          <Box key={`${x}${z}`} size={[0.05, 0.2, 0.05]} position={[x ?? 0, 0.1, z ?? 0]} color={oak} />
        ))}
      </group>
      {/* floor lamp */}
      <group position={[0.65, 0, -0.35]}>
        <Box size={[0.3, 0.04, 0.3]} position={[0, 0.02, 0]} color={gold} />
        <Box size={[0.04, 1.5, 0.04]} position={[0, 0.77, 0]} color={gold} />
        <mesh position={[0, 1.6, 0]}>
          <cylinderGeometry args={[0.14, 0.26, 0.3, 20, 1, true]} />
          <meshStandardMaterial color="#f3efe4" emissive="#f6d98a" emissiveIntensity={0.6} side={2} />
        </mesh>
        <pointLight position={[0, 1.45, 0]} color="#ffd58a" intensity={3} distance={4} />
      </group>
      {/* framed art */}
      <group position={[0, 1.45, -0.6]}>
        <Box size={[1.0, 0.7, 0.05]} color={gold} />
        <Box size={[0.88, 0.58, 0.06]} position={[0, 0, 0.01]} color={navy} />
        <Text
          font={FONT_DISPLAY}
          position={[0, 0, 0.05]}
          fontSize={0.18}
          color={gold}
          anchorX="center"
          anchorY="middle"
        >
          N Y
        </Text>
      </group>
    </group>
  );
}

const PROPS: Record<string, () => ReactNode> = {
  'census-income': CensusProp,
  'delivery-time': DeliveryProp,
  officeours: OfficeOursProp,
  openbook: OpenBookProp,
  'nael-studio': NaelProp,
  'ppo-mujoco': PpoProp,
  'factory-fleet': FleetProp,
};

export function ProjectProp({ id }: { id: string }) {
  const Prop = PROPS[id];
  return Prop ? <Prop /> : null;
}

/* ---------- the things the player shoots ---------- */

/** A code bug: a beetle with twitching legs and antennae. */
export function BugModel() {
  const legs = useRef<Group>(null);
  useFrame((state) => {
    const g = legs.current;
    if (!g) return;
    const t = state.clock.elapsedTime * 18;
    g.children.forEach((leg, i) => (leg.rotation.y = Math.sin(t + i) * 0.25));
  });
  return (
    <group scale={1.05}>
      <mesh scale={[0.42, 0.26, 0.6]}>
        <sphereGeometry args={[1, 20, 14]} />
        <meshStandardMaterial color="#d6332a" roughness={0.35} metalness={0.2} />
      </mesh>
      {/* wing split and spots */}
      <mesh position={[0, 0.25, -0.02]} scale={[0.015, 0.02, 0.56]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#1b0b0b" />
      </mesh>
      {[
        [0.18, 0.2, 0.12],
        [-0.18, 0.2, 0.12],
        [0.2, 0.17, -0.22],
        [-0.2, 0.17, -0.22],
      ].map((p, i) => (
        <mesh key={i} position={p as V3} scale={[1, 0.5, 1]}>
          <sphereGeometry args={[0.07, 10, 8]} />
          <meshBasicMaterial color="#1b0b0b" />
        </mesh>
      ))}
      <mesh position={[0, 0.02, 0.62]}>
        <sphereGeometry args={[0.2, 16, 12]} />
        <meshStandardMaterial color="#1b0b0b" roughness={0.4} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.1, 0.18, 0.85]} rotation={[0.9, 0, s * 0.45]}>
          <cylinderGeometry args={[0.012, 0.012, 0.42, 6]} />
          <meshBasicMaterial color="#1b0b0b" />
        </mesh>
      ))}
      <group ref={legs}>
        {[-0.3, 0, 0.3].flatMap((z) =>
          [-1, 1].map((s) => (
            <group key={`${z}${s}`} position={[s * 0.3, -0.05, z]}>
              <mesh position={[s * 0.22, -0.1, 0]} rotation={[0, 0, s * 1.1]}>
                <cylinderGeometry args={[0.018, 0.018, 0.48, 6]} />
                <meshBasicMaterial color="#1b0b0b" />
              </mesh>
            </group>
          )),
        )}
      </group>
    </group>
  );
}

const triangle = (() => {
  const s = new Shape();
  s.moveTo(0, 0.62);
  s.lineTo(0.58, -0.38);
  s.lineTo(-0.58, -0.38);
  s.closePath();
  return s;
})();

/** A problem that is not a code bug (bad data, a collision, overfitting): a warning sign. */
export function IssueModel() {
  return (
    <group>
      <mesh position={[0, 0, -0.06]}>
        <extrudeGeometry args={[triangle, { depth: 0.12, bevelEnabled: false }]} />
        <meshStandardMaterial color="#facc15" roughness={0.5} />
        <Edges color="#1b1b1b" />
      </mesh>
      <Text font={FONT_DISPLAY} position={[0, -0.06, 0.08]} fontSize={0.62} color="#1b1b1b" anchorX="center">
        !
      </Text>
      <Text
        font={FONT_DISPLAY}
        position={[0, -0.06, -0.08]}
        rotation-y={Math.PI}
        fontSize={0.62}
        color="#1b1b1b"
        anchorX="center"
      >
        !
      </Text>
    </group>
  );
}
