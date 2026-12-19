import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { Button, Divider, IconButton } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { Text } from '../../components/Text';
import { formatClock, getInstructor, getPose, POSES } from '../../data/catalog';
import type { Flow, Pose } from '../../data/types';
import { initialPlayerState, playerReducer } from '../../player/playerReducer';
import { newId } from '../../store/repository';
import { useAppStore } from '../../store/AppStore';
import { PoseIllustration } from '../../components/PoseIllustration';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, space } from '../../theme/tokens';

const CUE_SECONDS = 7;

export default function PlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getFlow } = useAppStore();
  const flow = getFlow(id);
  if (!flow || !flow.steps.length) {
    return (
      <SafeAreaView style={{ flex: 1, padding: space[6] }}>
        <Text variant="body">There is nothing to play in this flow yet.</Text>
        <Button label="Back" variant="secondary" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }
  return <Player flow={flow} />;
}

function Player({ flow }: { flow: Flow }) {
  useKeepAwake();
  const { colors } = useTheme();
  const { settings, saveSession } = useAppStore();
  const instructor = getInstructor(settings.instructorId);
  const reducer = useMemo(() => playerReducer(flow), [flow]);
  const [state, dispatch] = useReducer(reducer, flow, initialPlayerState);
  const startedAt = useRef(new Date().toISOString());
  const sessionId = useRef(newId());

  // Wall-clock driven timer, so it stays accurate even if frames are dropped.
  useEffect(() => {
    let last = Date.now();
    const t = setInterval(() => {
      const now = Date.now();
      dispatch({ type: 'tick', seconds: (now - last) / 1000 });
      last = now;
    }, 200);
    return () => clearInterval(t);
  }, []);

  const step = flow.steps[state.stepIndex];
  const pose: Pose = getPose(step.poseId) ?? POSES[0];
  const done = state.phase === 'complete';

  // Gentle tap on every pose change.
  useEffect(() => {
    if (state.phase === 'holding') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, [state.stepIndex, state.phase]);

  // Record the session when the flow ends.
  useEffect(() => {
    if (!done) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    saveSession({
      id: sessionId.current,
      flowId: flow.id,
      flowName: flow.name,
      instructorId: instructor.id,
      startedAt: startedAt.current,
      completedAt: new Date().toISOString(),
      stepsCompleted: state.stepsCompleted,
      totalSteps: flow.steps.length,
      activeSeconds: Math.round(state.activeSeconds),
    }).catch(() => {});
    // Only once, when the flow completes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  // Cycle through the pose's cues while holding.
  const cues = step.cueOverride ?? pose.cues;
  const [cueIndex, setCueIndex] = useState(0);
  useEffect(() => setCueIndex(0), [state.stepIndex]);
  useEffect(() => {
    if (state.phase !== 'holding' || state.paused) return;
    const t = setInterval(() => setCueIndex((i) => (i + 1) % cues.length), CUE_SECONDS * 1000);
    return () => clearInterval(t);
  }, [state.phase, state.paused, state.stepIndex, cues.length]);

  const savasana = getPose('savasana') ?? pose;
  const stagePose = done ? savasana : pose;
  const sideLabel = pose.sided ? `${step.side ?? 'right'} side` : null;
  const progress = done ? 1 : (state.stepIndex + (state.phase === 'holding' ? 1 - state.remaining / step.holdSeconds : 0)) / flow.steps.length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <IconButton icon="close" label="End practice" onPress={() => router.back()} />
        <Text variant="eyebrow" tone="muted">
          {done ? 'Complete' : state.phase === 'lead-in' ? 'Get ready' : `Pose ${state.stepIndex + 1} of ${flow.steps.length}`}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      <PoseIllustration instructor={instructor} pose={stagePose} side={step.side} style={styles.stage} />

      <View style={[styles.track, { backgroundColor: colors.surfaceSunken }]}>
        <View style={{ width: `${Math.round(progress * 1000) / 10}%`, height: '100%', backgroundColor: colors.primary }} />
      </View>

      {done ? (
        <View style={styles.info}>
          <Text variant="title" align="center">
            Practice Complete
          </Text>
          <Text variant="lead" tone="muted" align="center" style={{ marginTop: space[2] }}>
            {Math.max(1, Math.round(state.activeSeconds / 60))} minutes on the mat. Rest here as long as you like.
          </Text>
          <View style={{ flexDirection: 'row', gap: space[3], marginTop: space[8], justifyContent: 'center' }}>
            <Button label="Again" icon="restart" variant="secondary" onPress={() => dispatch({ type: 'restart' })} />
            <Button label="Finish" icon="check" variant="spark" onPress={() => router.back()} />
          </View>
        </View>
      ) : (
        <View style={styles.info}>
          <Text variant="title" align="center" numberOfLines={1} adjustsFontSizeToFit>
            {pose.name}
          </Text>
          <Text variant="lead" tone="muted" align="center">
            {pose.sanskritName}
            {sideLabel ? `, ${sideLabel}` : ''}
          </Text>

          <Text variant="timer" tone="primary" align="center" accessibilityLabel={`${Math.ceil(state.remaining)} seconds`}>
            {formatClock(state.remaining)}
          </Text>
          {state.phase === 'holding' && step.breathCount ? (
            <Text variant="eyebrow" tone="secondary" align="center">
              {step.breathCount} breaths
            </Text>
          ) : null}

          <Divider spacing={space[3]} />
          <Text variant="body" align="center" style={{ minHeight: 56 }}>
            {state.phase === 'lead-in' ? `Coming up: ${pose.name}. ${cues[0]}` : cues[cueIndex % cues.length]}
          </Text>
        </View>
      )}

      {!done && (
        <View style={styles.controls}>
          <IconButton icon="prev" label="Previous pose" size={56} onPress={() => dispatch({ type: 'prev' })} disabled={state.phase === 'lead-in'} />
          <Pressable
            onPress={() => dispatch({ type: 'toggle-pause' })}
            accessibilityRole="button"
            accessibilityLabel={state.paused ? 'Resume' : 'Pause'}
            style={({ pressed }) => [styles.playButton, { backgroundColor: colors.spark, opacity: pressed ? 0.85 : 1 }]}
          >
            <Icon name={state.paused ? 'play' : 'pause'} size={32} color={colors.onSpark} />
          </Pressable>
          <IconButton icon="next" label="Next pose" size={56} onPress={() => dispatch({ type: 'next' })} />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space[4] },
  stage: { flex: 1, minHeight: 240, marginHorizontal: space[4] },
  track: { height: 4, marginHorizontal: space[4] },
  info: { paddingHorizontal: space[6], paddingTop: space[4] },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[8], paddingVertical: space[4] },
  playButton: { width: 72, height: 72, borderRadius: radius.arch, alignItems: 'center', justifyContent: 'center' },
});
