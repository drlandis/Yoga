import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { grove, groveNight, type ThemeColors } from './tokens';

interface Theme {
  colors: ThemeColors;
  night: boolean;
}

const ThemeContext = createContext<Theme>({ colors: grove, night: false });

/** Grove by day, Grove Night by night, following the phone's setting. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const value = useMemo<Theme>(
    () => ({ colors: scheme === 'dark' ? groveNight : grove, night: scheme === 'dark' }),
    [scheme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
