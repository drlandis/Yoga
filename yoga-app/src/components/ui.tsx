import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { border, plateShadow, radius, space } from '../theme/tokens';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Page on `surface`, inside the safe area, optionally scrolling. */
export function Screen({ children, scroll = true, padded = true }: { children: ReactNode; scroll?: boolean; padded?: boolean }) {
  const { colors } = useTheme();
  const inner = padded ? { paddingHorizontal: space[6], paddingBottom: space[12] } : undefined;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView contentContainerStyle={inner} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

/** Square card on `surface-raised` with the plate shadow. `featured` adds the gilt double rule. */
export function Plate({
  children,
  featured,
  onPress,
  style,
  accessibilityLabel,
}: {
  children: ReactNode;
  featured?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const { colors, night } = useTheme();
  const base: ViewStyle = {
    backgroundColor: colors.surfaceRaised,
    padding: space[6],
    borderRadius: radius.none,
    ...(featured
      ? { borderWidth: border.double, borderStyle: 'solid', borderColor: colors.metal }
      : { borderWidth: border.hair, borderColor: colors.hairline }),
    ...plateShadow(night),
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [base, pressed && { opacity: 0.85, transform: [{ scale: 0.995 }] }, style]}
    >
      {children}
      {featured && <Rivets color={colors.metal} />}
    </Pressable>
  );
}

/** Small metal dots at a featured plate's corners (steampunk rivets). */
function Rivets({ color }: { color: string }) {
  const dot: ViewStyle = { position: 'absolute', width: space[2], height: space[2], borderRadius: radius.arch, backgroundColor: color };
  return (
    <>
      <View style={[dot, { top: space[2], left: space[2] }]} />
      <View style={[dot, { top: space[2], right: space[2] }]} />
      <View style={[dot, { bottom: space[2], left: space[2] }]} />
      <View style={[dot, { bottom: space[2], right: space[2] }]} />
    </>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'spark' | 'ghost' | 'danger';

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const fill = {
    primary: [colors.primary, colors.onPrimary, colors.primary],
    secondary: ['transparent', colors.secondary, colors.borderStrong],
    spark: [colors.spark, colors.onSpark, colors.spark],
    ghost: ['transparent', colors.primary, 'transparent'],
    danger: ['transparent', colors.danger, colors.danger],
  }[variant];
  const bg = disabled ? colors.surfaceSunken : fill[0];
  const fg = disabled ? colors.inkMuted : fill[1];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: disabled ? colors.hairline : fill[2] },
        pressed && { backgroundColor: variant === 'primary' ? colors.primaryStrong : bg, opacity: 0.9 },
        style,
      ]}
    >
      {icon && <Icon name={icon} size={20} color={fg} />}
      <Text variant="label" style={{ color: fg }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Square icon-only button for compact controls. */
export function IconButton({
  icon,
  onPress,
  label,
  size = 44,
  tone = 'ink',
  disabled,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  size?: number;
  tone?: 'ink' | 'primary' | 'danger' | 'muted';
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const color = disabled ? colors.hairline : { ink: colors.ink, primary: colors.primary, danger: colors.danger, muted: colors.inkMuted }[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        { width: size, height: size, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
        pressed && { backgroundColor: colors.surfaceSunken },
      ]}
    >
      <Icon name={icon} size={Math.round(size * 0.55)} color={color} />
    </Pressable>
  );
}

export function Badge({ label, tone = 'primary' }: { label: string; tone?: 'primary' | 'secondary' | 'metal' | 'spark' }) {
  const { colors } = useTheme();
  const color = { primary: colors.primary, secondary: colors.secondary, metal: colors.secondary, spark: colors.spark }[tone];
  return (
    <View style={[styles.badge, { borderColor: tone === 'metal' ? colors.metal : color }]}>
      <Text variant="caption" style={{ color, fontSize: 12 }}>
        {label}
      </Text>
    </View>
  );
}

/** Hairline rule, or the Deco double rule in metal with a center diamond. */
export function Divider({ ornate, spacing = space[6] }: { ornate?: boolean; spacing?: number }) {
  const { colors } = useTheme();
  if (!ornate) {
    return <View style={{ height: border.hair, backgroundColor: colors.hairline, marginVertical: spacing }} />;
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: spacing }}>
      <View style={{ flex: 1, height: 4, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.metal }} />
      <View style={{ width: 8, height: 8, marginHorizontal: space[3], backgroundColor: colors.metal, transform: [{ rotate: '45deg' }] }} />
      <View style={{ flex: 1, height: 4, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.metal }} />
    </View>
  );
}

/** Minus, value, plus. */
export function Stepper({
  value,
  onChange,
  step = 5,
  min = 0,
  max = 600,
  format = (v: number) => `${v}`,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  format?: (v: number) => string;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stepper, { backgroundColor: colors.surfaceSunken, borderColor: colors.borderStrong }]}>
      <IconButton icon="minus" size={36} label={`Less ${label}`} disabled={value <= min} onPress={() => onChange(Math.max(min, value - step))} />
      <Text variant="bodySm" style={{ minWidth: 52, textAlign: 'center' }} accessibilityLabel={`${label} ${format(value)}`}>
        {format(value)}
      </Text>
      <IconButton icon="plus" size={36} label={`More ${label}`} disabled={value >= max} onPress={() => onChange(Math.min(max, value + step))} />
    </View>
  );
}

export function Eyebrow({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'primary' | 'secondary' }) {
  return (
    <Text variant="eyebrow" tone={tone} style={{ marginBottom: space[1] }}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: space[6],
    paddingVertical: space[3],
    borderRadius: radius.sm,
    borderWidth: border.plate,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
  },
  badge: {
    borderWidth: border.hair,
    borderRadius: radius.sm,
    paddingHorizontal: space[2],
    paddingVertical: 2,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: border.hair,
    borderRadius: radius.sm,
  },
});
