import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { type } from '../theme/tokens';

type Variant = keyof typeof type;
type Tone = 'ink' | 'muted' | 'primary' | 'secondary' | 'spark' | 'danger' | 'onPrimary' | 'onSpark';

export interface UiTextProps extends TextProps {
  variant?: Variant;
  tone?: Tone;
  align?: TextStyle['textAlign'];
}

/** Text in the Grove & Tide type scale. Eyebrows and labels are uppercased by the style. */
export function Text({ variant = 'body', tone = 'ink', align, style, ...rest }: UiTextProps) {
  const { colors } = useTheme();
  const color = {
    ink: colors.ink,
    muted: colors.inkMuted,
    primary: colors.primary,
    secondary: colors.secondary,
    spark: colors.spark,
    danger: colors.danger,
    onPrimary: colors.onPrimary,
    onSpark: colors.onSpark,
  }[tone];
  return <RNText {...rest} style={[type[variant], { color, textAlign: align }, style]} />;
}
