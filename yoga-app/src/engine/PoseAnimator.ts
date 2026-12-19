import { Quaternion, Vector3 } from 'three';
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm';
import type { BoneName, BoneRotations, EulerDeg, Pose, Side } from '../data/types';
import {
  ALL_BONES,
  breathWave,
  easeInOutCubic,
  eulerDegToQuaternion,
  resolvePoseBones,
  type QuaternionPose,
} from './boneMath';

/**
 * Drives a VRM character from pose data.
 *
 * Each frame it:
 * 1. Blends every humanoid bone from where it was toward the target pose (smooth transition).
 * 2. During the hold, eases back and forth through the pose's optional cycle (for example cat-cow).
 * 3. Adds a small breathing motion in the chest.
 * 4. Grounds the character: the lowest contact point is placed on the floor, and the body is
 *    centered over the mat, so pose data never needs hand-tuned root positions.
 */

/** Rough body-surface radius around each joint, in meters for a 1.6 m tall character. */
const CONTACT_RADII: Partial<Record<VRMHumanBoneName, number>> = {
  hips: 0.11,
  spine: 0.11,
  chest: 0.11,
  upperChest: 0.11,
  neck: 0.06,
  head: 0.11,
  leftUpperLeg: 0.09,
  rightUpperLeg: 0.09,
  leftLowerLeg: 0.055,
  rightLowerLeg: 0.055,
  leftFoot: 0.07,
  rightFoot: 0.07,
  leftToes: 0.025,
  rightToes: 0.025,
  leftLowerArm: 0.04,
  rightLowerArm: 0.04,
  leftHand: 0.03,
  rightHand: 0.03,
  leftMiddleDistal: 0.01,
  rightMiddleDistal: 0.01,
};

const FINGER_SEGMENTS = ['Proximal', 'Intermediate', 'Distal'] as const;
const FINGERS = ['Index', 'Middle', 'Ring', 'Little'] as const;

export interface AnimatorOptions {
  /** Seconds to blend from one pose to the next. */
  transitionSeconds?: number;
}

export class PoseAnimator {
  readonly vrm: VRM;
  private readonly isVrm0: boolean;
  private readonly heightScale: number;
  private readonly transitionSeconds: number;

  private pose: Pose | null = null;
  private baseTarget: QuaternionPose | null = null;
  private cycleTarget: QuaternionPose | null = null;
  private from: QuaternionPose;
  private elapsedInPose = 0;
  private transitionProgress = 1;
  private clock = 0;
  private nextBlinkAt = 3;
  private blinkStartedAt = -1;

  private readonly groundOffset = new Vector3();
  private grounded = false;
  private resetSprings = false;
  /** Smoothed center of the body on the mat, for the camera to look at. */
  readonly focus = new Vector3(0, 0.9, 0);
  /** Smoothed horizontal span of the body (meters), for the camera to frame. */
  extent = 0.8;
  /** Smoothed height of the body's top above the floor (meters). */
  height = 1.6;

  private readonly tmpQ = new Quaternion();
  private readonly tmpQ2 = new Quaternion();
  private readonly tmpV = new Vector3();
  private readonly breathAxisQ = new Quaternion();

  constructor(vrm: VRM, options: AnimatorOptions = {}) {
    this.vrm = vrm;
    this.isVrm0 = vrm.meta?.metaVersion === '0';
    this.transitionSeconds = options.transitionSeconds ?? 2.4;
    this.from = this.captureCurrent();

    vrm.scene.updateMatrixWorld(true);
    const hips = vrm.humanoid.getRawBoneNode('hips');
    const hipsHeight = hips ? hips.getWorldPosition(new Vector3()).y : 0.85;
    this.heightScale = hipsHeight > 0.2 ? hipsHeight / 0.85 : 1;
  }

  /** Change the target pose. The character blends there over the transition time. */
  setPose(pose: Pose, side?: Side, immediate = false): void {
    this.from = this.captureCurrent();
    this.pose = pose;
    this.baseTarget = this.toModelSpace(resolvePoseBones(pose, side, false));
    this.cycleTarget = pose.cycle ? this.toModelSpace(resolvePoseBones(pose, side, true)) : null;
    this.elapsedInPose = 0;
    this.transitionProgress = immediate ? 1 : 0;
    if (immediate) {
      this.grounded = false;
      this.resetSprings = true;
    }
  }

  /**
   * How far (degrees) the whole body would turn to reach this pose, measured at the hips.
   * Large turns (lying face down to lying face up, standing to lying) look contorted when
   * every bone blends at once, so the stage fades through them instead.
   */
  reorientDegrees(pose: Pose, side?: Side): number {
    const node = this.vrm.humanoid.getNormalizedBoneNode('hips');
    if (!node) return 0;
    const target = this.toModelSpace(resolvePoseBones(pose, side, false)).hips;
    return (node.quaternion.angleTo(target) * 180) / Math.PI;
  }

  update(delta: number): void {
    const dt = Math.min(delta, 0.1);
    this.clock += dt;
    this.elapsedInPose += dt;
    if (this.transitionProgress < 1) {
      this.transitionProgress = Math.min(1, this.transitionProgress + dt / this.transitionSeconds);
    }

    if (this.baseTarget) this.applyBones();
    this.applyFingers();
    this.applyFace();

    this.vrm.humanoid.update();
    this.vrm.scene.updateMatrixWorld(true);
    this.applyGrounding(dt);
    if (this.resetSprings) {
      // A pose placed at once: settle hair and clothing physics there, instead of letting it whip.
      this.vrm.scene.updateMatrixWorld(true);
      this.vrm.springBoneManager?.reset();
      this.resetSprings = false;
    }

    this.vrm.update(dt);
  }

  private applyBones(): void {
    const base = this.baseTarget!;
    const cycle = this.cycleTarget;
    const pose = this.pose!;
    const ease = easeInOutCubic(this.transitionProgress);
    // The cycle starts once the transition is mostly done, so the two motions do not fight.
    const cycleTime = Math.max(0, this.elapsedInPose - this.transitionSeconds * 0.8);
    const cycleAmount = cycle && pose.cycle ? breathWave(cycleTime, pose.cycle.seconds) : 0;
    const breath = Math.sin((this.clock * 2 * Math.PI) / 5.5) * 0.012;

    for (const name of ALL_BONES) {
      const node = this.vrm.humanoid.getNormalizedBoneNode(name as VRMHumanBoneName);
      if (!node) continue;
      const target = this.tmpQ.copy(base[name]);
      if (cycle) target.slerp(cycle[name], cycleAmount);
      node.quaternion.copy(this.from[name]).slerp(target, ease);

      if (name === 'chest' || name === 'upperChest') {
        // Gentle inhale and exhale: a fraction of a degree of extension in the upper back.
        this.breathAxisQ.setFromAxisAngle(this.tmpV.set(1, 0, 0), this.isVrm0 ? breath : -breath);
        node.quaternion.multiply(this.breathAxisQ);
      }
    }
  }

  private applyFingers(): void {
    const flat = this.pose?.hands === 'flat';
    const curlDeg = flat ? 4 : 14;
    for (const side of ['left', 'right'] as const) {
      const sign = (side === 'left' ? -1 : 1) * (this.isVrm0 ? -1 : 1);
      for (const finger of FINGERS) {
        for (const seg of FINGER_SEGMENTS) {
          const name = `${side}${finger}${seg}` as VRMHumanBoneName;
          const node = this.vrm.humanoid.getNormalizedBoneNode(name);
          if (!node) continue;
          const goal = eulerDegToQuaternion([0, 0, sign * curlDeg], this.tmpQ2);
          node.quaternion.slerp(goal, 0.1);
        }
      }
    }
  }

  private applyFace(): void {
    const em = this.vrm.expressionManager;
    if (!em) return;
    if (this.pose?.eyesClosed) {
      em.setValue('blink', Math.min(1, (em.getValue('blink') ?? 0) + 0.04));
      return;
    }
    if (this.clock >= this.nextBlinkAt && this.blinkStartedAt < 0) {
      this.blinkStartedAt = this.clock;
    }
    if (this.blinkStartedAt >= 0) {
      const t = (this.clock - this.blinkStartedAt) / 0.18;
      em.setValue('blink', t < 1 ? Math.sin(t * Math.PI) : 0);
      if (t >= 1) {
        this.blinkStartedAt = -1;
        this.nextBlinkAt = this.clock + 2.5 + Math.random() * 3.5;
      }
    } else {
      const v = em.getValue('blink') ?? 0;
      if (v > 0) em.setValue('blink', Math.max(0, v - 0.05));
    }
  }

  /** Put the lowest body point on the floor and center the body over the mat. */
  private applyGrounding(dt: number): void {
    const scene = this.vrm.scene;
    let minY = Infinity;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let maxY = -Infinity;
    let count = 0;

    for (const [bone, radius] of Object.entries(CONTACT_RADII) as [VRMHumanBoneName, number][]) {
      const node = this.vrm.humanoid.getRawBoneNode(bone);
      if (!node) continue;
      node.getWorldPosition(this.tmpV);
      const r = radius * this.heightScale;
      minY = Math.min(minY, this.tmpV.y - r);
      minX = Math.min(minX, this.tmpV.x);
      maxX = Math.max(maxX, this.tmpV.x);
      minZ = Math.min(minZ, this.tmpV.z);
      maxZ = Math.max(maxZ, this.tmpV.z);
      maxY = Math.max(maxY, this.tmpV.y + r);
      count++;
    }
    if (!count) return;

    // Positions were measured with the current offset applied; work out the offset that would
    // put the body on the floor and in the middle of the mat.
    const goalY = scene.position.y - minY;
    const goalX = scene.position.x - (minX + maxX) / 2;
    const goalZ = scene.position.z - (minZ + maxZ) / 2;

    if (!this.grounded) {
      this.groundOffset.set(goalX, goalY, goalZ);
      this.grounded = true;
    } else {
      const k = 1 - Math.exp(-dt * 6);
      this.groundOffset.x += (goalX - this.groundOffset.x) * k;
      this.groundOffset.y += (goalY - this.groundOffset.y) * k;
      this.groundOffset.z += (goalZ - this.groundOffset.z) * k;
    }
    scene.position.copy(this.groundOffset);

    // Joints sit inside the body; pad for hands, feet, hair and the head's crown.
    const span = Math.max(maxX - minX, maxZ - minZ) + 0.4 * this.heightScale;
    const top = maxY - minY + 0.12 * this.heightScale;
    const k = 1 - Math.exp(-dt * 3);
    this.focus.x += (0 - this.focus.x) * k;
    this.focus.z += (0 - this.focus.z) * k;
    this.focus.y += (Math.max(0.2, top * 0.45) - this.focus.y) * k;
    this.extent += (span - this.extent) * k;
    this.height += (top - this.height) * k;
  }

  private captureCurrent(): QuaternionPose {
    const out = {} as QuaternionPose;
    for (const name of ALL_BONES) {
      const node = this.vrm.humanoid.getNormalizedBoneNode(name as VRMHumanBoneName);
      out[name] = node ? node.quaternion.clone() : new Quaternion();
    }
    return out;
  }

  /**
   * Pose data is authored for a character facing +Z (VRM 1.0).
   * VRM 0.x characters face -Z in their own space, which is a 180 degree turn about Y:
   * in XYZ Euler terms that negates x and z.
   */
  private toModelSpace(bones: BoneRotations): QuaternionPose {
    const out = {} as QuaternionPose;
    for (const name of ALL_BONES) {
      const rot: EulerDeg = bones[name as BoneName] ?? [0, 0, 0];
      const r: EulerDeg = this.isVrm0 ? [-rot[0], rot[1], -rot[2]] : rot;
      out[name] = eulerDegToQuaternion(r);
    }
    return out;
  }
}
