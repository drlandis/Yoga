import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import type { CameraPreset } from '../data/types';

/** Direction from the body's center toward the camera. +X is the character's left side. */
const PRESET_DIRECTIONS: Record<CameraPreset, [number, number, number]> = {
  front: [0.12, 0.12, 1],
  threeQuarter: [0.75, 0.32, 0.8],
  side: [1, 0.22, 0.28],
  high: [0.85, 1.05, 0.55],
};

export const CAMERA_FOV = 32;

export interface Framing {
  focus: Vector3;
  /** Horizontal span of the body in meters. */
  extent: number;
  /** Height of the body's top above the floor in meters. */
  height: number;
}

/** Where the camera wants to be for a preset so the whole body fits the view, portrait or landscape. */
export function cameraGoal(preset: CameraPreset, framing: Framing, aspect: number, out = new Vector3()): Vector3 {
  const [x, y, z] = PRESET_DIRECTIONS[preset];
  const vTan = Math.tan(MathUtils.degToRad(CAMERA_FOV / 2));
  const hTan = vTan * Math.max(aspect, 0.3);
  const fitWidth = framing.extent / 2 / hTan;
  const fitHeight = framing.height / 2 / vTan;
  const distance = Math.max(fitWidth, fitHeight, 1.6) * 1.12 + 0.35;
  return out.set(x, y, z).normalize().multiplyScalar(distance).add(framing.focus);
}

/** Eases the camera toward its goal and keeps it looking at the body. */
export function stepCamera(
  camera: PerspectiveCamera,
  preset: CameraPreset,
  framing: Framing,
  dt: number,
  goalScratch: Vector3,
): void {
  cameraGoal(preset, framing, camera.aspect, goalScratch);
  const k = 1 - Math.exp(-Math.min(dt, 0.1) * 2.2);
  camera.position.lerp(goalScratch, k);
  camera.lookAt(framing.focus);
}
