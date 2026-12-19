/**
 * Core data model.
 *
 * Designed to port cleanly to Supabase (hosted Postgres) later:
 * - Every record has a string `id` (UUID-shaped for user data, readable slugs for built-ins).
 * - Nested structures that are always read together (bone rotations, cues, flow steps)
 *   are plain JSON so they map to Postgres `jsonb` columns or a child table without reshaping.
 * - Timestamps are ISO 8601 strings, which map to `timestamptz`.
 * See docs/data-model.md for the planned table layout.
 */

/** Humanoid bone names, matching the VRM 1.0 humanoid specification (and three-vrm's VRMHumanBoneName). */
export type BoneName =
  | 'hips'
  | 'spine'
  | 'chest'
  | 'upperChest'
  | 'neck'
  | 'head'
  | 'leftShoulder'
  | 'leftUpperArm'
  | 'leftLowerArm'
  | 'leftHand'
  | 'rightShoulder'
  | 'rightUpperArm'
  | 'rightLowerArm'
  | 'rightHand'
  | 'leftUpperLeg'
  | 'leftLowerLeg'
  | 'leftFoot'
  | 'leftToes'
  | 'rightUpperLeg'
  | 'rightLowerLeg'
  | 'rightFoot'
  | 'rightToes';

/**
 * Euler rotation in degrees, applied in X, Y, Z order (three.js 'XYZ'),
 * relative to the VRM normalized rest pose (T-pose, character facing +Z, +X is the character's left).
 * Quick reference:
 * - spine/chest x+: fold forward, x-: backbend. y+: turn toward own left.
 * - upperLeg x-: lift thigh forward (hip flexion), x+: thigh back (extension).
 * - lowerLeg x+: bend knee. foot x+: point toes.
 * - leftUpperArm z-: lower arm to side, z+: raise overhead (mirror sign for right).
 */
export type EulerDeg = [number, number, number];

export type BoneRotations = Partial<Record<BoneName, EulerDeg>>;

export type PoseType = 'asana' | 'breath' | 'kriya' | 'meditation';

export type BodyArea =
  | 'lower-back'
  | 'psoas'
  | 'hips'
  | 'hamstrings'
  | 'spine'
  | 'glutes'
  | 'shoulders'
  | 'chest'
  | 'quads'
  | 'calves'
  | 'core'
  | 'whole-body';

export type Difficulty = 1 | 2 | 3;

export type CameraPreset = 'front' | 'threeQuarter' | 'side' | 'high';

export interface Pose {
  id: string;
  name: string;
  sanskritName: string;
  type: PoseType;
  difficulty: Difficulty;
  bodyAreas: BodyArea[];
  /** Short spoken or on-screen cues, shown in order while the pose is held. */
  cues: string[];
  /** Suggested hold when the pose is added to a flow. */
  defaultHoldSeconds: number;
  /** True when the pose has a left and right version. Bone data describes the right side. */
  sided: boolean;
  camera: CameraPreset;
  /** 'flat' straightens the fingers for poses with palms on the floor. Default 'relaxed'. */
  hands?: 'relaxed' | 'flat';
  eyesClosed?: boolean;
  bones: BoneRotations;
  /**
   * Optional movement inside the pose (for example cat-cow). During the hold the character
   * eases back and forth between `bones` and `bones` overridden by `cycle.bones`.
   */
  cycle?: {
    bones: BoneRotations;
    /** Seconds for one full there-and-back cycle, usually one breath. */
    seconds: number;
  };
}

export type Side = 'right' | 'left';

export interface FlowStep {
  id: string;
  poseId: string;
  holdSeconds: number;
  /** Optional breath count shown with the timer. */
  breathCount?: number;
  /** For sided poses. Defaults to 'right'. */
  side?: Side;
  /** Replaces the pose's own cues for this step only. */
  cueOverride?: string[];
}

export interface Flow {
  id: string;
  name: string;
  description: string;
  focusAreas: BodyArea[];
  steps: FlowStep[];
  /** 'builtin' ships with the app, 'user' is created or edited on device, 'ai' is generated later. */
  source: 'builtin' | 'user' | 'ai';
  createdAt: string;
  updatedAt: string;
}

export type InstructorGender = 'female' | 'male' | 'neutral';

export interface Instructor {
  id: string;
  name: string;
  gender: InstructorGender;
  /** Folder of pose illustrations: assets/illustrations/<set>/ now, a storage path once they live in Supabase Storage. */
  illustrationSet: string;
  /** What the instructor wears in every illustration (also part of the image prompt). */
  outfit?: string;
  /** Default voice for spoken cues (later phase). */
  voiceId?: string;
  /** Credit line required by an asset license, shown in the app. */
  credit?: string;
  licenseUrl?: string;
  /** Authoring only: the 3D model the placeholder silhouettes are drawn from. */
  silhouetteGuide?: { model: string; hide?: string[] };
  /** Legacy 3D stage (src/three): key into the VRM model asset map. */
  modelKey?: string;
  /** Legacy 3D stage: mesh names to hide. */
  hiddenMeshes?: string[];
}

export interface Voice {
  id: string;
  name: string;
  /** Text-to-speech provider. Only ElevenLabs is planned. */
  provider: 'elevenlabs';
  providerVoiceId: string;
  instructorId?: string;
}

export interface Session {
  id: string;
  flowId: string;
  /** Flow snapshot name, so history still reads well if the flow is renamed or deleted. */
  flowName: string;
  instructorId: string;
  startedAt: string;
  completedAt?: string;
  stepsCompleted: number;
  totalSteps: number;
  /** Seconds actually spent holding poses. */
  activeSeconds: number;
}
