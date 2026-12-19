import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Instructor, Pose, Side } from '../data/types';
import { ILLUSTRATIONS, type PoseArt } from '../data/illustrations';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';
import { ArchFrame } from './ArchFrame';
import { Text } from './Text';

interface Props {
  instructor: Instructor;
  pose: Pose;
  side?: Side;
  style?: StyleProp<ViewStyle>;
}

interface Layer {
  key: string;
  art: PoseArt | undefined;
  /** Sided poses are drawn on the right side; the left side is the mirror image. */
  mirror: boolean;
  opacity: Animated.Value;
}

const CROSSFADE_MS = 900;
const BREATH_SECONDS = 5.5;
const useNativeDriver = Platform.OS !== 'web';

/** The instructor's illustration for a pose, inside the arch, breathing gently and crossfading between poses. */
export function PoseIllustration({ instructor, pose, side, style }: Props) {
  const { colors } = useTheme();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const mirror = pose.sided && side === 'left';
  const key = `${instructor.illustrationSet}/${pose.id}/${mirror ? 'l' : 'r'}`;
  const [layers, setLayers] = useState<Layer[]>(() => [
    { key, art: ILLUSTRATIONS[instructor.illustrationSet]?.[pose.id], mirror, opacity: new Animated.Value(1) },
  ]);
  const breath = useRef(new Animated.Value(0)).current;

  // Crossfade: the new pose fades in as the old one fades out, then the old layer is dropped.
  useEffect(() => {
    setLayers((current) => {
      if (current[current.length - 1]?.key === key) return current;
      const layer: Layer = { key, art: ILLUSTRATIONS[instructor.illustrationSet]?.[pose.id], mirror, opacity: new Animated.Value(0) };
      const previous = current[current.length - 1];
      const easing = Easing.inOut(Easing.quad);
      Animated.parallel([
        Animated.timing(layer.opacity, { toValue: 1, duration: CROSSFADE_MS, easing, useNativeDriver }),
        ...(previous ? [Animated.timing(previous.opacity, { toValue: 0, duration: CROSSFADE_MS * 0.8, easing, useNativeDriver })] : []),
      ]).start(({ finished }) => finished && setLayers((all) => all.slice(all.indexOf(layer))));
      return [...current.slice(-1), layer];
    });
  }, [key, instructor.illustrationSet, pose.id, mirror]);

  // Breathing: a slow, barely-there swell (about 5.5 seconds per breath).
  useEffect(() => {
    const half = (BREATH_SECONDS * 1000) / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver }),
        Animated.timing(breath, { toValue: 0, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breath]);

  const scale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.018] });
  const lift = breath.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });
  const top = layers[layers.length - 1];

  return (
    <View
      style={[styles.stage, { backgroundColor: colors.surfaceSunken }, style]}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      accessibilityRole="image"
      accessibilityLabel={`${instructor.name} in ${pose.name}${pose.sided && side ? `, ${side} side` : ''}`}
    >
      <Animated.View style={[styles.art, { transform: [{ translateY: lift }, { scale }] }]}>
        {layers.map((layer) =>
          layer.art ? (
            <Animated.Image
              key={layer.key}
              source={layer.art.source}
              resizeMode="contain"
              style={[
                styles.image,
                { opacity: layer.opacity, transform: [{ scaleX: layer.mirror ? -1 : 1 }] },
                layer.art.placeholder && { tintColor: colors.primary },
              ]}
            />
          ) : null,
        )}
      </Animated.View>

      {!top?.art && (
        <View style={styles.missing} pointerEvents="none">
          <Text variant="caption" tone="muted" align="center">
            No illustration yet for {pose.name}.
          </Text>
        </View>
      )}
      {top?.art?.placeholder && (
        <Text variant="caption" tone="muted" style={styles.note}>
          Sketch: final art coming
        </Text>
      )}

      {size.w > 0 && <ArchFrame width={size.w} height={size.h} fill={colors.surface} stroke={colors.metal} />}
    </View>
  );
}


const styles = StyleSheet.create({
  stage: { overflow: 'hidden' },
  art: { position: 'absolute', top: '14%', left: space[4], right: space[4], bottom: space[2] },
  image: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  missing: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: space[6] },
  note: { position: 'absolute', bottom: space[2], right: space[4] },
});
