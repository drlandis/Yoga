import { Euler, MathUtils, Quaternion } from 'three';
import type { BoneName, BoneRotations, EulerDeg, Pose, Side } from '../data/types';

export const ALL_BONES: BoneName[] = [
  'hips',
  'spine',
  'chest',
  'upperChest',
  'neck',
  'head',
  'leftShoulder',
  'leftUpperArm',
  'leftLowerArm',
  'leftHand',
  'rightShoulder',
  'rightUpperArm',
  'rightLowerArm',
  'rightHand',
  'leftUpperLeg',
  'leftLowerLeg',
  'leftFoot',
  'leftToes',
  'rightUpperLeg',
  'rightLowerLeg',
  'rightFoot',
  'rightToes',
];

export type QuaternionPose = Record<BoneName, Quaternion>;

const IDENTITY: EulerDeg = [0, 0, 0];

export function eulerDegToQuaternion([x, y, z]: EulerDeg, out = new Quaternion()): Quaternion {
  return out.setFromEuler(
    new Euler(MathUtils.degToRad(x), MathUtils.degToRad(y), MathUtils.degToRad(z), 'XYZ'),
  );
}

/** Bones not listed in a pose stay at the rest (T-pose) rotation. */
export function toQuaternionPose(bones: BoneRotations): QuaternionPose {
  const out = {} as QuaternionPose;
  for (const name of ALL_BONES) {
    out[name] = eulerDegToQuaternion(bones[name] ?? IDENTITY);
  }
  return out;
}

function swapSideName(name: BoneName): BoneName {
  if (name.startsWith('left')) return ('right' + name.slice(4)) as BoneName;
  if (name.startsWith('right')) return ('left' + name.slice(5)) as BoneName;
  return name;
}

/**
 * Mirrors a pose across the body's midline (x to -x).
 * For XYZ Euler angles a reflection keeps x and negates y and z, and left and right bones swap.
 */
export function mirrorBones(bones: BoneRotations): BoneRotations {
  const out: BoneRotations = {};
  for (const [name, rot] of Object.entries(bones) as [BoneName, EulerDeg][]) {
    out[swapSideName(name)] = [rot[0], -rot[1], -rot[2]];
  }
  return out;
}

export function bonesForSide(bones: BoneRotations, pose: Pose, side: Side | undefined): BoneRotations {
  return pose.sided && side === 'left' ? mirrorBones(bones) : bones;
}

/** Target bones for a pose, optionally with its in-pose cycle fully applied. */
export function resolvePoseBones(pose: Pose, side: Side | undefined, cycleApplied = false): BoneRotations {
  const base = cycleApplied && pose.cycle ? { ...pose.bones, ...pose.cycle.bones } : pose.bones;
  return bonesForSide(base, pose, side);
}

export function easeInOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/** Smooth 0 to 1 to 0 wave over one period, starting at 0. */
export function breathWave(seconds: number, period: number): number {
  return (1 - Math.cos((2 * Math.PI * seconds) / period)) / 2;
}
