import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Divider, Eyebrow, IconButton, Plate, Screen } from '../../components/ui';
import { Text } from '../../components/Text';
import { flowSeconds, formatClock, formatMinutes, getInstructor, getPose } from '../../data/catalog';
import { useAppStore } from '../../store/AppStore';
import { useTheme } from '../../theme/ThemeProvider';
import { space } from '../../theme/tokens';

export default function FlowDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getFlow, settings, ready } = useAppStore();
  const { colors } = useTheme();
  const flow = getFlow(id);
  const instructor = getInstructor(settings.instructorId);

  if (!flow) {
    return (
      <Screen>
        <Text variant="body" style={{ marginTop: space[12] }}>
          {ready ? 'This flow is no longer here.' : ''}
        </Text>
        <Button label="Back" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space[2] }}>
        <IconButton icon="back" label="Back" onPress={() => router.back()} />
        <IconButton icon="edit" label="Edit flow" tone="primary" onPress={() => router.push(`/edit/${flow.id}`)} />
      </View>

      <View style={{ marginTop: space[4] }}>
        <Eyebrow tone="secondary">
          {flow.steps.length} poses · {formatMinutes(flowSeconds(flow))} · with {instructor.name}
        </Eyebrow>
        <Text variant="title">{flow.name}</Text>
        <Text variant="lead" tone="muted" style={{ marginTop: space[2] }}>
          {flow.description}
        </Text>
      </View>

      <Button
        label="Begin practice"
        icon="play"
        variant="spark"
        disabled={!flow.steps.length}
        onPress={() => router.push(`/play/${flow.id}`)}
        style={{ marginTop: space[8] }}
      />

      <Divider ornate spacing={space[8]} />

      <Plate>
        {flow.steps.map((step, i) => {
          const pose = getPose(step.poseId);
          return (
            <View
              key={step.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: space[3],
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: colors.hairline,
              }}
            >
              <Text variant="label" tone="muted" style={{ width: 32 }}>
                {i + 1}
              </Text>
              <View style={{ flex: 1 }}>
                <Text variant="body">
                  {pose?.name ?? step.poseId}
                  {pose?.sided ? `, ${step.side ?? 'right'} side` : ''}
                </Text>
                <Text variant="bodySm" tone="muted" style={{ fontStyle: 'italic' }}>
                  {pose?.sanskritName}
                </Text>
              </View>
              <Text variant="bodySm" tone="secondary">
                {formatClock(step.holdSeconds)}
                {step.holdSeconds < 60 ? ' s' : ''}
              </Text>
            </View>
          );
        })}
      </Plate>
    </Screen>
  );
}
