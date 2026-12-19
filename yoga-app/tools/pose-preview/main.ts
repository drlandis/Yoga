/**
 * Pose preview: renders the same PoseAnimator the app uses, in a desktop browser.
 * Use it to author and tune pose bone rotations quickly.
 *
 *   npm run pose-preview          then open http://localhost:8123/tools/pose-preview/
 *
 * Query parameters: ?pose=<poseId>&side=left&model=placeholder-sample-a&cam=side&still=1
 * bare=1 renders the body alone on a transparent background (used for illustration silhouettes).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { PoseAnimator } from '../../src/engine/PoseAnimator';
import { CAMERA_FOV, cameraGoal } from '../../src/engine/camera';
import posesJson from '../../src/data/poses.json';
import type { CameraPreset, Pose, Side } from '../../src/data/types';

const poses = posesJson as Pose[];
const params = new URLSearchParams(location.search);
const modelName = params.get('model') ?? 'placeholder-sample-a';
const still = params.get('still') === '1';
const bare = params.get('bare') === '1';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: bare });
if (bare) renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
if (!bare) scene.background = new THREE.Color('#f6f0e1');
const camera = new THREE.PerspectiveCamera(CAMERA_FOV, innerWidth / innerHeight, 0.05, 50);
scene.add(new THREE.AmbientLight('#ffffff', 1.2));
const sun = new THREE.DirectionalLight('#fff6e6', 2.2);
sun.position.set(2, 4, 3);
scene.add(sun);

const mat = new THREE.Mesh(
  new THREE.PlaneGeometry(0.66, 1.9),
  new THREE.MeshStandardMaterial({ color: '#2f5d3a', roughness: 0.9 }),
);
mat.rotation.x = -Math.PI / 2;
mat.position.y = 0.002;
if (!bare) scene.add(mat);
const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshStandardMaterial({ color: '#ebe1c8' }));
floor.rotation.x = -Math.PI / 2;
if (!bare) scene.add(floor);

const ui = document.getElementById('ui')!;
let animator: PoseAnimator | null = null;
let preset: CameraPreset = 'front';

function choose(pose: Pose, side: Side) {
  if (!animator) return;
  animator.setPose(pose, side, still);
  preset = (params.get('cam') as CameraPreset) ?? pose.camera;
  ui.dataset.pose = pose.id;
}

for (const pose of poses) {
  const b = document.createElement('button');
  b.textContent = pose.name;
  b.onclick = () => choose(pose, 'right');
  ui.appendChild(b);
}

const loader = new GLTFLoader();
loader.register((parser) => new VRMLoaderPlugin(parser));
loader.load(`../../assets/models/${modelName}.vrm`, (gltf) => {
  const vrm = gltf.userData.vrm as VRM;
  if (params.get('utils') === '1') {
    // The same clean-up the app runs after loading (src/three/loadVrm.ts).
    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    VRMUtils.combineSkeletons(gltf.scene);
  }
  VRMUtils.rotateVRM0(vrm);
  const hide = new Set((params.get('hide') ?? '').split(',').filter(Boolean));
  vrm.scene.traverse((o) => {
    o.frustumCulled = false;
    if (hide.has(o.name)) o.visible = false;
  });
  scene.add(vrm.scene);
  const names: string[] = [];
  vrm.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) names.push(o.name + '<' + (o.parent?.name ?? '')); });
  console.log('joints meshes ' + names.join(', '));
  animator = new PoseAnimator(vrm);
  const pose = poses.find((p) => p.id === params.get('pose')) ?? poses[0];
  choose(pose, (params.get('side') as Side) ?? 'right');
  if (still) {
    // Settle springs, grounding and camera before the screenshot.
    for (let i = 0; i < 240; i++) animator.update(1 / 60);
    const dump: Record<string, string> = {};
    for (const b of ['hips', 'head', 'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes', 'rightLowerLeg', 'rightFoot', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'leftMiddleDistal', 'rightHand'] as const) {
      const n = vrm.humanoid.getRawBoneNode(b);
      if (n) dump[b] = n.getWorldPosition(new THREE.Vector3()).toArray().map((v) => v.toFixed(2)).join(' ');
    }
    console.log('joints ' + JSON.stringify(dump));
    camera.position.copy(cameraGoal(preset, animator, camera.aspect));
    const dir = params.get('dir');
    if (dir) {
      const [x, y, z] = dir.split(',').map(Number);
      camera.position.set(x, y, z).normalize().multiplyScalar(4).add(animator.focus);
    }
    camera.lookAt(animator.focus);
    renderer.render(scene, camera);
    document.body.dataset.ready = '1';
  }
});

const clock = new THREE.Clock();
const goal = new THREE.Vector3();
function frame() {
  requestAnimationFrame(frame);
  if (!animator || still) return;
  const dt = clock.getDelta();
  animator.update(dt);
  cameraGoal(preset, animator, camera.aspect, goal);
  camera.position.lerp(goal, 1 - Math.exp(-dt * 2.2));
  camera.lookAt(animator.focus);
  renderer.render(scene, camera);
  document.body.dataset.ready = '1';
}
frame();
