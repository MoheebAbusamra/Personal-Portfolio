/**
 * The robot's skeleton and its fold into the car, read from rig.json, which
 * tools/robot/build.py writes together with the model.
 *
 * Every part is rigid. Standing, it follows a joint. As a car, it has a fixed
 * place. `morph` blends each part between the two inside its own window, so the
 * fold runs through the body in order instead of all at once.
 */
import { Euler, MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import data from './rig.json';

interface PoseData {
  p: number[];
  q: number[];
  s: number[];
}

export interface Pose {
  p: Vector3;
  q: Quaternion;
  s: Vector3;
}

const toPose = ({ p, q, s }: PoseData): Pose => ({
  p: new Vector3().fromArray(p),
  q: new Quaternion().fromArray(q),
  s: new Vector3().fromArray(s),
});
const toMatrix = (pose: Pose) => new Matrix4().compose(pose.p, pose.q, pose.s);

export type JointName =
  'hips' | 'spine' | 'chest' | 'neck' | `${'shoulder' | 'elbow' | 'hip' | 'knee' | 'ankle'}${'L' | 'R'}`;

export interface Joint {
  parent: Joint | null;
  rest: Pose;
  /** Turn added on top of the rest pose, set every frame. */
  turn: Euler;
  /** Shift added to the rest position, set every frame. */
  shift: Vector3;
  /** Where the joint goes while the cannon is aimed, for the right arm. */
  aim: Pose | null;
  world: Matrix4;
}

export interface Part {
  name: string;
  mesh: string;
  joint: Joint;
  offset: Matrix4;
  car: Pose;
  from: number;
  to: number;
  lift: Vector3;
}

export interface Rig {
  joints: Record<JointName, Joint>;
  /** Parents come before children. */
  order: Joint[];
  parts: Part[];
}

export function createRig(): Rig {
  const joints = {} as Record<JointName, Joint>;
  const aims = data.aim as Record<string, PoseData | undefined>;
  const order = data.joints.map((j) => {
    const aim = aims[j.name];
    const joint: Joint = {
      parent: j.parent ? joints[j.parent as JointName] : null,
      rest: toPose(j.rest),
      turn: new Euler(),
      shift: new Vector3(),
      aim: aim ? toPose(aim) : null,
      world: new Matrix4(),
    };
    joints[j.name as JointName] = joint;
    return joint;
  });
  const parts = data.parts.map((part) => ({
    name: part.name,
    mesh: part.mesh,
    joint: joints[part.joint as JointName],
    offset: toMatrix(toPose(part.offset)),
    car: toPose(part.car),
    from: part.from,
    to: part.to,
    lift: new Vector3().fromArray(part.lift),
  }));
  return { joints, order, parts };
}

const ONE = new Vector3(1, 1, 1);
const p = new Vector3();
const q = new Quaternion();
const s = new Vector3();
const turn = new Quaternion();
const m = new Matrix4();

/** Forward kinematics. `aim` (0 to 1) brings the right arm up to fire. */
export function solveJoints(order: Joint[], aim: number): void {
  for (const joint of order) {
    p.copy(joint.rest.p).add(joint.shift);
    q.copy(joint.rest.q).multiply(turn.setFromEuler(joint.turn));
    if (joint.aim && aim > 0) {
      p.lerp(joint.aim.p, aim);
      q.slerp(joint.aim.q, aim);
    }
    joint.world.compose(p, q, ONE);
    if (joint.parent) joint.world.premultiply(joint.parent.world);
  }
}

export const smooth = (t: number) => MathUtils.smoothstep(t, 0, 1);

/** Puts one part where it belongs at this point of the fold. */
export function placePart(part: Part, target: Object3D, morph: number, drop: number): void {
  const k = smooth((morph - part.from) / (part.to - part.from));
  if (k < 1) {
    m.multiplyMatrices(part.joint.world, part.offset).decompose(p, q, s);
    p.y += drop;
    const arc = Math.sin(k * Math.PI);
    target.position.lerpVectors(p, part.car.p, k).addScaledVector(part.lift, arc);
    target.quaternion.slerpQuaternions(q, part.car.q, k);
    target.scale.lerpVectors(s, part.car.s, k);
  } else {
    target.position.copy(part.car.p);
    target.quaternion.copy(part.car.q);
    target.scale.copy(part.car.s);
  }
}
