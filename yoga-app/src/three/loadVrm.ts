// Importing the native entry installs react-three-fiber's React Native polyfills
// (texture and file loading through expo-asset and expo-file-system). Keep this import first.
import '@react-three/fiber/native';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import type { Mesh, Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { MODEL_ASSETS } from '../data/modelAssets';
import type { Instructor } from '../data/types';

const cache = new Map<string, Promise<VRM>>();

async function readModelBytes(moduleId: number): Promise<ArrayBuffer> {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  if (Platform.OS === 'web') {
    const res = await fetch(asset.uri);
    return res.arrayBuffer();
  }
  return new File(asset.localUri ?? asset.uri).arrayBuffer();
}

async function load(instructor: Instructor): Promise<VRM> {
  if (!instructor.modelKey) throw new Error(`${instructor.name} has no 3D model`);
  const moduleId = MODEL_ASSETS[instructor.modelKey];
  if (moduleId === undefined) throw new Error(`No bundled model for "${instructor.modelKey}"`);

  const bytes = await readModelBytes(moduleId);
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const gltf = await loader.parseAsync(bytes, '');
  const vrm = gltf.userData.vrm as VRM | undefined;
  if (!vrm) throw new Error('The model file is not a VRM character');

  // Lighter to draw on a phone, and older VRoid exports (VRM 0.x) turned to face the camera.
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);
  VRMUtils.rotateVRM0(vrm);

  const hidden = new Set(instructor.hiddenMeshes ?? []);
  vrm.scene.traverse((obj: Object3D) => {
    // Posed limbs move far from the rest-pose bounds, so never cull them.
    obj.frustumCulled = false;
    if (hidden.has(obj.name)) obj.visible = false;
    if ((obj as Mesh).isMesh && hidden.has(obj.parent?.name ?? '')) obj.visible = false;
  });
  return vrm;
}

/** Loads (once) and caches the instructor's character. */
export function loadInstructorVrm(instructor: Instructor): Promise<VRM> {
  let p = cache.get(instructor.id);
  if (!p) {
    p = load(instructor);
    cache.set(instructor.id, p);
    p.catch(() => cache.delete(instructor.id));
  }
  return p;
}
