import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Badge, Button, Divider, Eyebrow, Plate, Screen } from '../components/ui';
import { Text } from '../components/Text';
import { BODY_AREA_LABELS, flowSeconds, formatMinutes, INSTRUCTORS } from '../data/catalog';
import { useAppStore } from '../store/AppStore';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, space } from '../theme/tokens';

export default function Home() {
  const { flows, settings, setInstructor, sessions } = useAppStore();
  const { colors } = useTheme();
  const lastSession = sessions[0];

  return (
    <Screen>
      <View style={{ paddingTop: space[8], alignItems: 'center' }}>
        <Eyebrow tone="secondary">Lower back, psoas and hips</Eyebrow>
        <Text variant="display" align="center">
          Practice
        </Text>
        <Text variant="lead" tone="muted" align="center" style={{ marginTop: space[2] }}>
          Unhurried shapes for a softer spine.
        </Text>
      </View>

      <Divider ornate spacing={space[8]} />

      <Eyebrow>Your instructor</Eyebrow>
      <View style={{ flexDirection: 'row', gap: space[3], marginTop: space[2] }}>
        {INSTRUCTORS.map((inst) => {
          const active = inst.id === settings.instructorId;
          return (
            <Pressable
              key={inst.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Instructor ${inst.name}`}
              onPress={() => setInstructor(inst.id)}
              style={{
                flex: 1,
                paddingTop: space[6],
                paddingBottom: space[3],
                alignItems: 'center',
                borderTopLeftRadius: radius.arch,
                borderTopRightRadius: radius.arch,
                borderWidth: active ? border.plate : border.hair,
                borderColor: active ? colors.primary : colors.hairline,
                backgroundColor: active ? colors.surfaceRaised : 'transparent',
              }}
            >
              <Text variant="heading" tone={active ? 'primary' : 'ink'}>
                {inst.name}
              </Text>
              <Text variant="caption" tone="muted">
                {active ? 'Selected' : inst.gender === 'female' ? 'Female' : inst.gender === 'male' ? 'Male' : 'Instructor'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: space[12], marginBottom: space[4] }}>
        <View>
          <Eyebrow>Flows</Eyebrow>
          <Text variant="title">Choose a Flow</Text>
        </View>
      </View>

      <View style={{ gap: space[4] }}>
        {flows.map((flow, i) => (
          <Plate
            key={flow.id}
            featured={i === 0}
            onPress={() => router.push(`/flow/${flow.id}`)}
            accessibilityLabel={`Open ${flow.name}`}
          >
            <Text variant="eyebrow" tone="secondary">
              {flow.steps.length} poses · {formatMinutes(flowSeconds(flow))}
            </Text>
            <Text variant="heading" style={{ marginTop: space[1] }}>
              {flow.name}
            </Text>
            <Text variant="bodySm" tone="muted" style={{ marginTop: space[1] }}>
              {flow.description}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[3] }}>
              {flow.focusAreas.map((a) => (
                <Badge key={a} label={BODY_AREA_LABELS[a] ?? a} />
              ))}
              {flow.source === 'user' && <Badge label="Yours" tone="secondary" />}
            </View>
          </Plate>
        ))}
      </View>

      <Button label="New flow" icon="plus" variant="secondary" onPress={() => router.push('/edit/new')} style={{ marginTop: space[6] }} />

      {lastSession && (
        <Text variant="caption" tone="muted" align="center" style={{ marginTop: space[8] }}>
          Last practice: {lastSession.flowName}, {new Date(lastSession.startedAt).toLocaleDateString()}
        </Text>
      )}

      <Pressable onPress={() => router.push('/about')} accessibilityRole="link" style={{ marginTop: space[6], alignSelf: 'center', padding: space[2] }}>
        <Text variant="caption" tone="primary">
          About and credits
        </Text>
      </Pressable>
    </Screen>
  );
}
