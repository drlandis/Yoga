import { Vector3, type PerspectiveCamera } from 'three';
import type { CameraPreset } from '../data/types';

/** Direction from the body's center toward the camera. +X is the character's left side. */
const PRESET_DIRECTIONS: Record<CameraPreset, [number, number, number]> = {
  front: [0.12, 0.12, 1],
  threeQuarter: [0.75, 0.32, 0.8],
  side: [1, 0.22, 0.28],
  high: [0.85, 1.05, 0.55],
};

export const CAMERA_FOV = 32;

/** Where the camera wants to be for a preset, framing a body of the given extent. */
export function cameraGoal(preset: CameraPreset, focus: Vector3, extent: number, aspect: number, out = new Vector3()): Vector3 {
  const [x, y, z] = PRESET_DIRECTIONS[preset];
  // Portrait screens are narrow, so wide (lying down) poses need the camera further back.
  const widthFactor = aspect < 1 ? 1 / Math.max(aspect, 0.45) : 1;
  const distance = 0.9 + Math.max(1.4, extent) * 1.05 * Math.min(widthFactor, 1.9);
  return out.set(x, y, z).normalize().multiplyScalar(distance).add(focus);
}

/** Eases the camera toward its goal and keeps it looking at the body. */
export function stepCamera(
  camera: PerspectiveCamera,
  preset: CameraPreset,
  focus: Vector3,
  extent: number,
  dt: number,
  goalScratch: Vector3,
): void {
  cameraGoal(preset, focus, extent, camera.aspect, goalScratch);
  const k = 1 - Math.exp(-Math.min(dt, 0.1) * 2.2);
  camera.position.lerp(goalScratch, k);
  camera.lookAt(focus);
}
