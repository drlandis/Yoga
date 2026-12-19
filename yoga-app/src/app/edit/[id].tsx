import { useEffect, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Divider, Eyebrow, IconButton, Plate, Screen, Stepper } from '../../components/ui';
import { Text } from '../../components/Text';
import { BODY_AREA_LABELS, flowSeconds, formatClock, formatMinutes, getPose, POSES } from '../../data/catalog';
import type { Flow, FlowStep, Pose } from '../../data/types';
import { newId } from '../../store/repository';
import { useAppStore } from '../../store/AppStore';
import { useTheme } from '../../theme/ThemeProvider';
import { border, radius, space, type } from '../../theme/tokens';

function blankFlow(): Flow {
  const now = new Date().toISOString();
  return { id: newId(), name: 'My Flow', description: '', focusAreas: [], steps: [], source: 'user', createdAt: now, updatedAt: now };
}

/**
 * Confirm a destructive action. Phones get a native dialog. The web build may run in a sandbox
 * that blocks browser dialogs, so there the button asks for a second tap instead.
 */
function useConfirm() {
  const [armed, setArmed] = useState<string | null>(null);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(null), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  const ask = (title: string, message: string, onYes: () => void) => {
    if (Platform.OS !== 'web') {
      Alert.alert(title, message, [
        { text: 'Cancel', style: 'cancel' },
        { text: title, style: 'destructive', onPress: onYes },
      ]);
      return;
    }
    if (armed === title) {
      setArmed(null);
      onYes();
    } else {
      setArmed(title);
    }
  };
  const label = (title: string, normal: string) => (armed === title ? `Tap again to ${title.toLowerCase()}` : normal);
  return { ask, label };
}

export default function EditFlow() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useAppStore();
  const { colors } = useTheme();
  const existing = id === 'new' ? undefined : store.getFlow(id);
  const [draft, setDraft] = useState<Flow>(() => (existing ? JSON.parse(JSON.stringify(existing)) as Flow : blankFlow()));
  const [picking, setPicking] = useState(false);
  const builtin = store.isBuiltin(draft.id);
  const confirm = useConfirm();

  // Built-in flows load from storage after first render; follow them until the user edits.
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (existing && !touched) setDraft(JSON.parse(JSON.stringify(existing)) as Flow);
  }, [existing, touched]);

  const update = (fn: (f: Flow) => Flow) => {
    setTouched(true);
    setDraft((f) => fn(f));
  };
  const updateStep = (index: number, patch: Partial<FlowStep>) =>
    update((f) => ({ ...f, steps: f.steps.map((s, i) => (i === index ? { ...s, ...patch } : s)) }));
  const move = (index: number, delta: number) =>
    update((f) => {
      const steps = [...f.steps];
      const [s] = steps.splice(index, 1);
      steps.splice(index + delta, 0, s);
      return { ...f, steps };
    });
  const remove = (index: number) => update((f) => ({ ...f, steps: f.steps.filter((_, i) => i !== index) }));
  const add = (pose: Pose) => {
    update((f) => ({
      ...f,
      steps: [...f.steps, { id: newId(), poseId: pose.id, holdSeconds: pose.defaultHoldSeconds, ...(pose.sided ? { side: 'right' as const } : {}) }],
      focusAreas: Array.from(new Set([...f.focusAreas, ...pose.bodyAreas])).slice(0, 4),
    }));
    setPicking(false);
  };

  const save = async () => {
    await store.saveFlow({ ...draft, name: draft.name.trim() || 'My Flow' });
    router.back();
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space[2] }}>
        <IconButton icon="back" label="Back without saving" onPress={() => router.back()} />
        <Text variant="eyebrow" tone="muted">
          {existing ? 'Edit flow' : 'New flow'}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      <Eyebrow>Name</Eyebrow>
      <TextInput
        value={draft.name}
        onChangeText={(name) => update((f) => ({ ...f, name }))}
        accessibilityLabel="Flow name"
        style={[
          type.heading,
          {
            color: colors.ink,
            backgroundColor: colors.surfaceSunken,
            borderColor: colors.borderStrong,
            borderWidth: border.hair,
            borderRadius: radius.sm,
            paddingHorizontal: space[3],
            paddingVertical: space[2],
          },
        ]}
      />
      <Text variant="caption" tone="muted" style={{ marginTop: space[2] }}>
        {draft.steps.length} poses · {formatMinutes(flowSeconds(draft))}
      </Text>

      <Divider />

      <View style={{ gap: space[3] }}>
        {draft.steps.map((step, i) => {
          const pose = getPose(step.poseId);
          return (
            <Plate key={step.id} style={{ padding: space[4] }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text variant="label" tone="muted" style={{ width: 28 }}>
                  {i + 1}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text variant="body">{pose?.name ?? step.poseId}</Text>
                  <Text variant="bodySm" tone="muted" style={{ fontStyle: 'italic' }}>
                    {pose?.sanskritName}
                  </Text>
                </View>
                <IconButton icon="up" label="Move up" size={36} disabled={i === 0} onPress={() => move(i, -1)} />
                <IconButton icon="down" label="Move down" size={36} disabled={i === draft.steps.length - 1} onPress={() => move(i, 1)} />
                <IconButton icon="trash" label="Remove pose" size={36} tone="danger" onPress={() => remove(i)} />
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3], marginTop: space[3] }}>
                <View>
                  <Text variant="caption" tone="muted">
                    Hold
                  </Text>
                  <Stepper
                    label="hold time"
                    value={step.holdSeconds}
                    min={5}
                    max={600}
                    step={5}
                    format={(v) => (v < 60 ? `${v} s` : formatClock(v))}
                    onChange={(holdSeconds) => updateStep(i, { holdSeconds })}
                  />
                </View>
                <View>
                  <Text variant="caption" tone="muted">
                    Breaths
                  </Text>
                  <Stepper
                    label="breath count"
                    value={step.breathCount ?? 0}
                    min={0}
                    max={60}
                    step={1}
                    format={(v) => (v ? `${v}` : 'off')}
                    onChange={(n) => updateStep(i, { breathCount: n || undefined })}
                  />
                </View>
                {pose?.sided && (
                  <View>
                    <Text variant="caption" tone="muted">
                      Side
                    </Text>
                    <SideToggle value={step.side ?? 'right'} onChange={(side) => updateStep(i, { side })} />
                  </View>
                )}
              </View>
            </Plate>
          );
        })}
      </View>

      <Button label="Add pose" icon="plus" variant="secondary" onPress={() => setPicking(true)} style={{ marginTop: space[4] }} />

      <Divider ornate spacing={space[8]} />

      <Button label="Save flow" icon="check" variant="spark" onPress={save} disabled={!draft.steps.length} />

      {existing && builtin && store.isEdited(draft.id) && (
        <Button
          label={confirm.label('Reset', 'Reset to default')}
          icon="restart"
          variant="ghost"
          style={{ marginTop: space[3] }}
          onPress={() =>
            confirm.ask('Reset', 'Undo all your changes to this flow?', async () => {
              await store.removeFlow(draft.id);
              router.back();
            })
          }
        />
      )}
      {existing && !builtin && (
        <Button
          label={confirm.label('Delete', 'Delete flow')}
          icon="trash"
          variant="danger"
          style={{ marginTop: space[3] }}
          onPress={() =>
            confirm.ask('Delete', `Delete "${draft.name}"? This cannot be undone.`, async () => {
              await store.removeFlow(draft.id);
              router.dismissTo('/');
            })
          }
        />
      )}

      <PosePicker visible={picking} onClose={() => setPicking(false)} onPick={add} />
    </Screen>
  );
}

function SideToggle({ value, onChange }: { value: 'left' | 'right'; onChange: (v: 'left' | 'right') => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', borderWidth: border.hair, borderColor: colors.borderStrong, borderRadius: radius.sm }}>
      {(['left', 'right'] as const).map((s) => {
        const active = s === value;
        return (
          <Pressable
            key={s}
            onPress={() => onChange(s)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            style={{ paddingHorizontal: space[3], height: 36, justifyContent: 'center', backgroundColor: active ? colors.primary : colors.surfaceSunken }}
          >
            <Text variant="label" style={{ color: active ? colors.onPrimary : colors.ink, fontSize: 12 }}>
              {s}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function PosePicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (p: Pose) => void }) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space[4] }}>
          <Text variant="title">Add a Pose</Text>
          <IconButton icon="close" label="Close" onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={{ padding: space[4], gap: space[3], paddingBottom: space[12] }}>
          {POSES.map((pose) => (
            <Plate key={pose.id} onPress={() => onPick(pose)} accessibilityLabel={`Add ${pose.name}`} style={{ padding: space[4] }}>
              <Text variant="body">{pose.name}</Text>
              <Text variant="bodySm" tone="muted" style={{ fontStyle: 'italic' }}>
                {pose.sanskritName}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[2] }}>
                {pose.bodyAreas.slice(0, 3).map((a) => (
                  <Badge key={a} label={BODY_AREA_LABELS[a] ?? a} />
                ))}
                <Badge label={`Level ${pose.difficulty}`} tone="secondary" />
              </View>
            </Plate>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
