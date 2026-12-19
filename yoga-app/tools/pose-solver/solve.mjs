/**
 * Pose solver: an authoring aid that turns "where should each limb point" into bone rotations.
 *
 * Describe the torso with plain rotations, then give world directions for limbs.
 * World axes: +Y up, +Z the way the character faces at rest, +X the character's left.
 *
 *   node tools/pose-solver/solve.mjs            prints solved bones for every spec below
 *   node tools/pose-solver/solve.mjs --write    also writes them into src/data/poses.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';

const here = path.dirname(fileURLToPath(import.meta.url));
const posesPath = path.join(here, '../../src/data/poses.json');

const PARENT = {
  hips: null,
  spine: 'hips',
  chest: 'spine',
  upperChest: 'chest',
  neck: 'upperChest',
  head: 'neck',
  leftShoulder: 'upperChest',
  rightShoulder: 'upperChest',
  leftUpperArm: 'leftShoulder',
  rightUpperArm: 'rightShoulder',
  leftLowerArm: 'leftUpperArm',
  rightLowerArm: 'rightUpperArm',
  leftHand: 'leftLowerArm',
  rightHand: 'rightLowerArm',
  leftUpperLeg: 'hips',
  rightUpperLeg: 'hips',
  leftLowerLeg: 'leftUpperLeg',
  rightLowerLeg: 'rightUpperLeg',
  leftFoot: 'leftLowerLeg',
  rightFoot: 'rightLowerLeg',
};

/** In the VRM rest pose the foot (ankle to toes) points forward and about 25 degrees down. */
const REST_FOOT_DOWN = 25;

const q = ([x, y, z]) =>
  new Quaternion().setFromEuler(new Euler(MathUtils.degToRad(x), MathUtils.degToRad(y), MathUtils.degToRad(z), 'XYZ'));
const toEuler = (quat) => {
  const e = new Euler().setFromQuaternion(quat, 'XYZ');
  return [e.x, e.y, e.z].map((v) => Math.round(MathUtils.radToDeg(v)) || 0);
};
const v = (a) => new Vector3(...a).normalize();

function worldRot(bones, name) {
  const chain = [];
  for (let n = name; n; n = PARENT[n]) chain.unshift(n);
  const out = new Quaternion();
  for (const n of chain) out.multiply(q(bones[n] ?? [0, 0, 0]));
  return out;
}

function frameQuat(X, Y, Z) {
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(X, Y, Z));
}

/** Leg: thigh and shin world directions, optional toe direction. */
function solveLeg(bones, side, { thigh, shin, toes }) {
  const up = `${side}UpperLeg`;
  const parentInv = worldRot(bones, 'hips').invert();
  const t = v(thigh).applyQuaternion(parentInv);
  const s = v(shin ?? thigh).applyQuaternion(parentInv);
  const Y = t.clone().negate();
  let bend = s.clone().sub(t.clone().multiplyScalar(s.dot(t)));
  if (bend.lengthSq() < 1e-6) {
    // Straight knee: keep the kneecap facing the way the hips face.
    bend = new Vector3(0, 0, -1).sub(t.clone().multiplyScalar(-t.z));
  }
  const Z = bend.normalize().negate();
  const X = new Vector3().crossVectors(Y, Z).normalize();
  bones[up] = toEuler(frameQuat(X, Y, Z));
  bones[`${side}LowerLeg`] = [Math.round(MathUtils.radToDeg(t.angleTo(s))), 0, 0];
  if (toes) {
    const shinInv = worldRot(bones, `${side}LowerLeg`).invert();
    const f = v(toes).applyQuaternion(shinInv);
    bones[`${side}Foot`] = [Math.round(MathUtils.radToDeg(Math.atan2(-f.y, f.z)) - REST_FOOT_DOWN), 0, 0];
  }
}

/** Arm: upper arm and forearm world directions; palm direction used when the elbow is straight. */
function solveArm(bones, side, { upper, fore, palm, fingers }) {
  const sign = side === 'left' ? 1 : -1;
  const parentInv = worldRot(bones, `${side}Shoulder`).invert();
  const u = v(upper).applyQuaternion(parentInv);
  const f = v(fore ?? upper).applyQuaternion(parentInv);
  const X = u.clone().multiplyScalar(sign);
  let Y;
  let Z;
  const bendRaw = f.clone().sub(u.clone().multiplyScalar(f.dot(u)));
  if (bendRaw.lengthSq() > 0.01) {
    Z = bendRaw.normalize();
    Y = new Vector3().crossVectors(Z, X).normalize();
  } else {
    const p = v(palm ?? [0, -1, 0]).applyQuaternion(parentInv);
    Y = p.clone().negate().sub(X.clone().multiplyScalar(-p.dot(X))).normalize();
    Z = new Vector3().crossVectors(X, Y).normalize();
  }
  bones[`${side}UpperArm`] = toEuler(frameQuat(X, Y, Z));
  const elbow = Math.round(MathUtils.radToDeg(u.angleTo(f)));
  bones[`${side}LowerArm`] = [0, -sign * elbow, 0];
  if (fingers) {
    const handInv = worldRot(bones, `${side}LowerArm`).invert();
    const h = v(fingers).applyQuaternion(handInv);
    // Rotate the hand about its own Z (wrist flex and extension) toward the finger direction.
    const angle = Math.atan2(h.y, h.x * sign);
    const twist = palm ? 0 : 0;
    bones[`${side}Hand`] = [twist, 0, Math.round(sign * MathUtils.radToDeg(angle))];
  }
}

const deg = (d) => [Math.sin(MathUtils.degToRad(d)), Math.cos(MathUtils.degToRad(d))];

/** Each spec: torso rotations plus limb directions. Sided poses describe the right side. */
const KNEELING_SHIN = [0, -0.03, -1]; // flat on the mat behind the knee
const KNEELING_TOES = [0, -0.12, -1]; // tops of the feet on the mat, soles up

const SPECS = {
  'childs-pose': () => {
    const b = { hips: [100, 0, 0], chest: [5, 0, 0], upperChest: [5, 0, 0] };
    // Knees forward and a little apart, shins and feet flat behind, hips back toward the heels.
    solveLeg(b, 'left', { thigh: [0.14, -0.42, 0.9], shin: KNEELING_SHIN, toes: KNEELING_TOES });
    solveLeg(b, 'right', { thigh: [-0.14, -0.42, 0.9], shin: KNEELING_SHIN, toes: KNEELING_TOES });
    b.leftUpperArm = [-12, -90, 85];
    b.rightUpperArm = [-12, 90, -85];
    return b;
  },
  'cat-cow': () => {
    // Tabletop: knees under the hips, hands under the shoulders, arms straight.
    // The torso tips up a little toward the head because arms are longer than thighs.
    const tilt = TABLETOP_TILT;
    const cow = { hips: [90 - tilt, 0, 0], spine: [-12, 0, 0], chest: [-12, 0, 0], upperChest: [-8, 0, 0], neck: [-12, 0, 0], head: [-15, 0, 0] };
    solveLeg(cow, 'left', { thigh: [0.05, -1, 0], shin: KNEELING_SHIN, toes: KNEELING_TOES });
    solveLeg(cow, 'right', { thigh: [-0.05, -1, 0], shin: KNEELING_SHIN, toes: KNEELING_TOES });
    const arms = (b) => {
      solveArm(b, 'left', { upper: [0.04, -1, 0], palm: [0, 0, -1], fingers: [0, 0, 1] });
      solveArm(b, 'right', { upper: [-0.04, -1, 0], palm: [0, 0, -1], fingers: [0, 0, 1] });
    };
    arms(cow);
    // Cat: the spine rounds up and the head drops; arms re-solved so the hands stay put.
    const cat = { ...cow, spine: [15, 0, 0], chest: [15, 0, 0], upperChest: [10, 0, 0], neck: [15, 0, 0], head: [20, 0, 0] };
    arms(cat);
    const cycle = {};
    for (const k of ['spine', 'chest', 'upperChest', 'neck', 'head', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand']) cycle[k] = cat[k];
    return { bones: cow, cycle };
  },
  'low-lunge': () => {
    const b = { spine: [-5, 0, 0], chest: [-5, 0, 0], upperChest: [-3, 0, 0] };
    // Front (right) thigh a little above level, shin angled with the knee past the ankle.
    solveLeg(b, 'right', { thigh: [-0.06, 0.12, 1], shin: [0, -1, -0.42], toes: [0, 0, 1] });
    // Back knee down, thigh reaching back, shin and top of the foot on the floor.
    solveLeg(b, 'left', { thigh: [0.05, -1, -0.38], shin: [0, -0.02, -1], toes: [0, -0.15, -1] });
    solveArm(b, 'left', { upper: [0.18, 1, -0.05], palm: [-1, 0, 0] });
    solveArm(b, 'right', { upper: [-0.18, 1, -0.05], palm: [1, 0, 0] });
    return b;
  },
  pigeon: () => {
    // Upright torso, hips low. Front (right) shin across the mat, back (left) leg long behind.
    const b = { hips: [8, 0, 0], spine: [-4, 0, 0], chest: [-4, 0, 0] };
    solveLeg(b, 'right', { thigh: [-0.45, -0.25, 1], shin: [1, -0.05, -0.25], toes: [1, -0.2, 0] });
    solveLeg(b, 'left', { thigh: [0.06, -0.3, -1], shin: [0, -0.02, -1], toes: [0, -0.3, -1] });
    solveArm(b, 'left', { upper: [0.25, -1, 0.25], palm: [0, -1, 0], fingers: [0, 0, 1] });
    solveArm(b, 'right', { upper: [-0.25, -1, 0.25], palm: [0, -1, 0], fingers: [0, 0, 1] });
    return b;
  },
  bridge: () => {
    // Lying on the back, shoulders and head down, hips lifted so the torso slopes about 30 degrees.
    // Knees over the ankles, feet flat near the hips, arms long on the mat toward the heels.
    const b = { hips: [-120, 0, 0], spine: [0, 0, 0], chest: [4, 0, 0], upperChest: [10, 0, 0], neck: [14, 0, 0], head: [4, 0, 0] };
    solveLeg(b, 'left', { thigh: [0.05, 0.42, 1], shin: [0, -1, -0.2], toes: [0, -0.05, 1] });
    solveLeg(b, 'right', { thigh: [-0.05, 0.42, 1], shin: [0, -1, -0.2], toes: [0, -0.05, 1] });
    solveArm(b, 'left', { upper: [0.16, -0.1, 1], palm: [0, -1, 0] });
    solveArm(b, 'right', { upper: [-0.16, -0.1, 1], palm: [0, -1, 0] });
    return b;
  },
  'downward-dog': () => {
    const b = { hips: [144, 0, 0] };
    const [s, c] = deg(60);
    solveLeg(b, 'left', { thigh: [0.04, -s, -c], toes: [0, -0.2, 1] });
    solveLeg(b, 'right', { thigh: [-0.04, -s, -c], toes: [0, -0.2, 1] });
    solveArm(b, 'left', { upper: [0.1, -0.84, 0.54], palm: [0, -0.54, -0.84], fingers: [0.1, -0.08, 1] });
    solveArm(b, 'right', { upper: [-0.1, -0.84, 0.54], palm: [0, -0.54, -0.84], fingers: [-0.1, -0.08, 1] });
    return b;
  },
  cobra: () => {
    const b = { hips: [90, 0, 0], spine: [-9, 0, 0], chest: [-11, 0, 0], upperChest: [-10, 0, 0], neck: [-8, 0, 0], head: [-16, 0, 0] };
    solveLeg(b, 'left', { thigh: [0.03, -0.2, -1], shin: [0.02, -0.05, -1], toes: [0, -0.3, -1] });
    solveLeg(b, 'right', { thigh: [-0.03, -0.2, -1], shin: [-0.02, -0.05, -1], toes: [0, -0.3, -1] });
    // Elbows bent and hugging in, forearms near vertical, hands under the shoulders.
    solveArm(b, 'left', { upper: [0.18, -0.12, -1], fore: [0, -0.72, 0.7], fingers: [0.1, -0.1, 1] });
    solveArm(b, 'right', { upper: [-0.18, -0.12, -1], fore: [0, -0.72, 0.7], fingers: [-0.1, -0.1, 1] });
    return b;
  },
};

const TABLETOP_TILT = Number(process.env.TABLETOP_TILT ?? 8);
const solved = Object.fromEntries(
  Object.entries(SPECS).map(([id, fn]) => {
    const r = fn();
    return [id, r.bones ? r : { bones: r }];
  }),
);
console.log(JSON.stringify(solved, null, 1));

if (process.argv.includes('--write')) {
  const poses = JSON.parse(fs.readFileSync(posesPath, 'utf8'));
  for (const pose of poses) {
    const r = solved[pose.id];
    if (!r) continue;
    pose.bones = r.bones;
    if (r.cycle) pose.cycle = { ...pose.cycle, bones: r.cycle };
  }
  fs.writeFileSync(posesPath, JSON.stringify(poses, null, 2) + '\n');
  console.log('wrote', posesPath);
}
