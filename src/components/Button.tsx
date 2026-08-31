import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { colors, radius, space, springs, type, withAlpha } from '@/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type ButtonVariant = 'accent' | 'surface' | 'ghost' | 'danger';

type Props = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** Required for `accent`; ignored otherwise. */
  accentHex?: string;
  icon?: React.ReactNode;
  busy?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

function palette(variant: ButtonVariant, accent?: string) {
  switch (variant) {
    case 'accent':
      return { bg: withAlpha(accent ?? colors.text, 0.16), fg: accent ?? colors.text, border: withAlpha(accent ?? colors.text, 0.4) };
    case 'surface':
      return { bg: colors.surfaceRaised, fg: colors.text, border: colors.border };
    case 'danger':
      return { bg: withAlpha(colors.danger, 0.14), fg: colors.danger, border: withAlpha(colors.danger, 0.35) };
    case 'ghost':
    default:
      return { bg: 'transparent', fg: colors.textMuted, border: 'transparent' };
  }
}

export function Button({
  label,
  onPress,
  variant = 'surface',
  accentHex,
  icon,
  busy = false,
  disabled = false,
  style,
}: Props) {
  const pressed = useSharedValue(0);
  const { bg, fg, border } = palette(variant, accentHex);
  const inert = disabled || busy;

  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(1 - pressed.value * 0.03, springs.press) }],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={inert}
      onPressIn={() => {
        pressed.value = 1;
        Haptics.selectionAsync();
      }}
      onPressOut={() => {
        pressed.value = 0;
      }}
      onPress={onPress}
      style={[
        styles.base,
        { backgroundColor: bg, borderColor: border, opacity: inert ? 0.5 : 1 },
        animated,
        style,
      ]}>
      {busy ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <View style={styles.content}>
          {icon}
          <Text style={[styles.label, { color: fg }]}>{label}</Text>
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  label: {
    ...type.button,
  },
});
