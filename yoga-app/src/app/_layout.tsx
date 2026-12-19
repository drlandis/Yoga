import '../polyfills';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Cinzel_500Medium, Cinzel_600SemiBold } from '@expo-google-fonts/cinzel';
import { EBGaramond_400Regular, EBGaramond_400Regular_Italic, EBGaramond_600SemiBold } from '@expo-google-fonts/eb-garamond';
import { JosefinSans_400Regular, JosefinSans_600SemiBold } from '@expo-google-fonts/josefin-sans';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';
import { AppStoreProvider } from '../store/AppStore';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Cinzel_500Medium,
    Cinzel_600SemiBold,
    EBGaramond_400Regular,
    EBGaramond_400Regular_Italic,
    EBGaramond_600SemiBold,
    JosefinSans_400Regular,
    JosefinSans_600SemiBold,
  });

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppStoreProvider>{fontsLoaded ? <Navigator /> : <Blank />}</AppStoreProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Blank() {
  const { colors } = useTheme();
  return <View style={{ flex: 1, backgroundColor: colors.surface }} />;
}

function Navigator() {
  const { colors, night } = useTheme();
  return (
    <>
      <StatusBar style={night ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface }, animation: 'fade' }}>
        <Stack.Screen name="play/[id]" options={{ gestureEnabled: false }} />
      </Stack>
    </>
  );
}
