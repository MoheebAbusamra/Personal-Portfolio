/** The start: a pad, the controls and the way to each zone. The chessboard takes its place in the end. */
import { Text } from '@react-three/drei';
import { COLORS, ZONES } from '../config';
import { isTouch } from '../device';
import { Flat, LAYER, ON_FLOOR } from '../Floor';
import { FONT_MONO } from '../fonts';
import { useGame } from '../store';

/** Spawn pad with the controls drawn on the floor. */
export function Hub() {
  const finished = useGame((s) => s.finished);
  if (finished) return null;
  return (
    <group>
      <Flat layer="paint" at={[0, 3]}>
        <ringGeometry args={[1.3, 1.4, 48]} />
        <meshBasicMaterial color={COLORS.sand} {...ON_FLOOR} />
      </Flat>
      <Text
        font={FONT_MONO}
        renderOrder={LAYER.text}
        position={[0, 0.03, 5.2]}
        rotation-x={-Math.PI / 2}
        fontSize={isTouch() ? 0.36 : 0.42}
        color={COLORS.muted}
        anchorX="center"
        textAlign="center"
        lineHeight={1.6}
      >
        {isTouch()
          ? 'STICK move   TAP shoot\nHOLD strong shot\nROBOT button: car'
          : 'WASD move   SHIFT faster   Q car\nCLICK shoot   HOLD strong shot\nE open a project   ESC leave'}
      </Text>
      {/* direction markers toward each zone */}
      {ZONES.filter((zone) => zone.id !== 'robots').map((zone) => {
        const [x, z] = [Math.sign(zone.position[0]) * 5.4, 0];
        return (
          <group key={zone.id} position={[x, 0.03, z]}>
            <Text
              font={FONT_MONO}
              renderOrder={LAYER.text}
              rotation-x={-Math.PI / 2}
              fontSize={0.34}
              color={COLORS.cyan}
              anchorX="center"
            >
              {x < 0 ? `< ${zone.name}` : `${zone.name} >`}
            </Text>
          </group>
        );
      })}
    </group>
  );
}
