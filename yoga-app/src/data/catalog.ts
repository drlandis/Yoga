import posesJson from './poses.json';
import flowsJson from './flows.json';
import instructorsJson from './instructors.json';
import voicesJson from './voices.json';
import type { Flow, Instructor, Pose, Voice } from './types';

/** Read-only built-in content shipped with the app. */
export const POSES = posesJson as Pose[];
export const BUILTIN_FLOWS = flowsJson as Flow[];
export const INSTRUCTORS = instructorsJson as Instructor[];
export const VOICES = voicesJson as Voice[];

const poseById = new Map(POSES.map((p) => [p.id, p]));

export function getPose(id: string): Pose | undefined {
  return poseById.get(id);
}

export function getInstructor(id: string | undefined): Instructor {
  return INSTRUCTORS.find((i) => i.id === id) ?? INSTRUCTORS[0];
}

export function flowSeconds(flow: Flow): number {
  return flow.steps.reduce((sum, s) => sum + s.holdSeconds, 0);
}

export function formatMinutes(seconds: number): string {
  const m = Math.max(1, Math.round(seconds / 60));
  return `${m} min`;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}:${String(r).padStart(2, '0')}` : `${r}`;
}

export const BODY_AREA_LABELS: Record<string, string> = {
  'lower-back': 'Lower back',
  psoas: 'Psoas',
  hips: 'Hips',
  hamstrings: 'Hamstrings',
  spine: 'Spine',
  glutes: 'Glutes',
  shoulders: 'Shoulders',
  chest: 'Chest',
  quads: 'Quads',
  calves: 'Calves',
  core: 'Core',
  'whole-body': 'Whole body',
};
