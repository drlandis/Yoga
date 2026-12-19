import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Canvas, useFrame } from '@react-three/fiber/native';
import { ArchFrame } from '../components/ArchFrame';
import { Vector3, type PerspectiveCamera } from 'three';
import type { VRM } from '@pixiv/three-vrm';
import type { Instructor, Pose, Side } from '../data/types';
import { PoseAnimator } from '../engine/PoseAnimator';
import { CAMERA_FOV, cameraGoal, stepCamera } from '../engine/camera';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../components/Text';
import { space } from '../theme/tokens';
import { loadInstructorVrm } from './loadVrm';

interface Props {
  instructor: Instructor;
  pose: Pose;
  side?: Side;
  style?: StyleProp<ViewStyle>;
}

/** The instructor on a mat, inside an arch-topped frame. */
export function InstructorStage({ instructor, pose, side, style }: Props) {
  const { colors } = useTheme();
  const [vrm, setVrm] = useState<VRM | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const veil = useRef(new Animated.Value(0)).current;

  /** Fades the stage out, runs swap (the new pose, placed at once), then fades back in. */
  const fadeThrough = useCallback(
    (swap: () => void) => {
      const useNativeDriver = Platform.OS !== 'web';
      Animated.timing(veil, { toValue: 1, duration: 300, useNativeDriver }).start(() => {
        swap();
        Animated.timing(veil, { toValue: 0, duration: 450, delay: 80, useNativeDriver }).start();
      });
    },
    [veil],
  );

  useEffect(() => {
    let alive = true;
    setVrm(null);
    setError(null);
    loadInstructorVrm(instructor)
      .then((v) => alive && setVrm(v))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, [instructor]);

  return (
    <View
      style={[styles.stage, style]}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      <Canvas
        style={StyleSheet.absoluteFill}
        camera={{ fov: CAMERA_FOV, near: 0.05, far: 60, position: [0, 1.2, 4] }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={[colors.surfaceSunken]} />
        <ambientLight intensity={1.2} />
        <directionalLight position={[2, 4, 3]} intensity={2.2} color="#fff6e6" />
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[6, 48]} />
          <meshStandardMaterial color={colors.stageFloor} roughness={1} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
          <planeGeometry args={[0.66, 1.9]} />
          <meshStandardMaterial color={colors.stageMat} roughness={0.9} />
        </mesh>
        {vrm && <Character vrm={vrm} pose={pose} side={side} fadeThrough={fadeThrough} />}
      </Canvas>

      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.surfaceSunken, opacity: veil }]}
      />

      {size.w > 0 && <ArchFrame width={size.w} height={size.h} fill={colors.surface} stroke={colors.metal} />}

      {!vrm && (
        <View style={styles.overlay} pointerEvents="none">
          {error ? (
            <Text variant="bodySm" tone="danger" align="center">
              Could not load the instructor. {error}
            </Text>
          ) : (
            <>
              <ActivityIndicator color={colors.primary} />
              <Text variant="caption" tone="muted" style={{ marginTop: space[2] }}>
                Inviting {instructor.name} onto the mat
              </Text>
            </>
          )}
        </View>
      )}
    </View>
  );
}

/** Body turns larger than this (degrees at the hips) fade through instead of blending. */
const FADE_THROUGH_DEGREES = 115;

interface CharacterProps {
  vrm: VRM;
  pose: Pose;
  side?: Side;
  fadeThrough: (swap: () => void) => void;
}

function Character({ vrm, pose, side, fadeThrough }: CharacterProps) {
  const animator = useMemo(() => new PoseAnimator(vrm), [vrm]);
  const first = useRef(true);
  const snapCamera = useRef(true);
  const goal = useMemo(() => new Vector3(), []);
  const latest = useRef({ pose, side });
  const fading = useRef(false);
  /** Camera preset of the pose the character is actually in (not one waiting behind a fade). */
  const shown = useRef(pose.camera);

  useEffect(() => {
    latest.current = { pose, side };
    if (first.current) {
      first.current = false;
      animator.setPose(pose, side, true);
      shown.current = pose.camera;
      return;
    }
    if (fading.current) return; // The fade in progress places the latest pose.
    if (animator.reorientDegrees(pose, side) > FADE_THROUGH_DEGREES) {
      fading.current = true;
      fadeThrough(() => {
        animator.setPose(latest.current.pose, latest.current.side, true);
        shown.current = latest.current.pose.camera;
        snapCamera.current = true;
        fading.current = false;
      });
    } else {
      animator.setPose(pose, side);
      shown.current = pose.camera;
    }
  }, [animator, pose, side, fadeThrough]);

  useFrame((state, delta) => {
    animator.update(delta);
    const camera = state.camera as PerspectiveCamera;
    if (snapCamera.current) {
      camera.position.copy(cameraGoal(shown.current, animator, camera.aspect, goal));
      camera.lookAt(animator.focus);
      snapCamera.current = false;
    } else {
      stepCamera(camera, shown.current, animator, delta, goal);
    }
  });

  return <primitive object={vrm.scene} />;
}

const styles = StyleSheet.create({
  stage: { overflow: 'hidden' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: space[6] },
});
