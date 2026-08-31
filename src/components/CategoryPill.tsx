import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { colors, radius, space, springs, type, withAlpha } from '@/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = {
  label: string;
  count?: number;
  hex: string;
  active: boolean;
  onPress: () => void;
};

export function CategoryPill({ label, count, hex, active, onPress }: Props) {
  const pressed = useSharedValue(0);

  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(1 - pressed.value * 0.05, springs.press) }],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPressIn={() => {
        pressed.value = 1;
        Haptics.selectionAsync();
      }}
      onPressOut={() => {
        pressed.value = 0;
      }}
      onPress={onPress}
      style={[
        styles.pill,
        {
          backgroundColor: active ? withAlpha(hex, 0.18) : colors.surface,
          borderColor: active ? withAlpha(hex, 0.55) : colors.border,
        },
        animated,
      ]}>
      <Text style={[styles.label, { color: active ? hex : colors.textMuted }]}>
        {label}
        {count !== undefined ? <Text style={styles.count}>{`  ${count}`}</Text> : null}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: 38,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...type.label,
  },
  count: {
    color: colors.textFaint,
  },
});
