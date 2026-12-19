import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { Divider, Eyebrow, IconButton, Plate, Screen } from '../components/ui';
import { Text } from '../components/Text';
import { INSTRUCTORS } from '../data/catalog';
import { space } from '../theme/tokens';

export default function About() {
  return (
    <Screen>
      <View style={{ marginTop: space[2] }}>
        <IconButton icon="back" label="Back" onPress={() => router.back()} />
      </View>
      <Eyebrow>About</Eyebrow>
      <Text variant="title">Credits</Text>
      <Text variant="body" style={{ marginTop: space[3] }}>
        A personal yoga practice app. The instructors shown now are placeholder characters until custom instructors are designed.
      </Text>

      <Divider ornate />

      <View style={{ gap: space[4] }}>
        {INSTRUCTORS.map((inst) => (
          <Plate key={inst.id}>
            <Text variant="heading">{inst.name}</Text>
            <Text variant="bodySm" tone="muted" style={{ marginTop: space[1] }}>
              {inst.credit ?? 'Sample model by pixiv Inc., from the VRM Consortium samples.'}
            </Text>
            {inst.licenseUrl && (
              <Text variant="caption" tone="primary" style={{ marginTop: space[2] }} onPress={() => Linking.openURL(inst.licenseUrl!)}>
                VRM Public License 1.0
              </Text>
            )}
          </Plate>
        ))}
      </View>

      <Text variant="bodySm" tone="muted" style={{ marginTop: space[8] }}>
        Built with Expo, React Native, three.js, three-vrm and react-three-fiber. Fonts: Cinzel, EB Garamond and Josefin Sans (SIL Open Font License).
      </Text>
    </Screen>
  );
}
