import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { formatDuration, playbackProgress } from '@/lib/player';
import type { Sound } from '@/lib/types';
import { accentHex, colors, radius, space, springs, type, withAlpha } from '@/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = {
  sound: Sound;
  accent: string;
  isPlaying: boolean;
  size: number;
  /** Column index, so the row gap sits between the pads and not at the edges. */
  column: number;
  onPress: (sound: Sound) => void;
  onLongPress: (sound: Sound) => void;
};

function PadBase({ sound, accent, isPlaying, size, column, onPress, onLongPress }: Props) {
  const hex = accentHex(accent);
  const pressed = useSharedValue(0);

  // Resolve both border colours here, on the JS thread. The worklets below run
  // on the UI thread and must only ever read plain captured values — calling a
  // helper from inside one crashes the app.
  const borderActive = hex;
  const borderIdle = withAlpha(hex, 0.2);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(1 - pressed.value * 0.022, springs.press) }],
  }));

  // The glow is a sibling layer rather than a shadow so it can animate on the UI
  // thread without triggering a shadow re-render on Android.
  const glowStyle = useAnimatedStyle(() => ({
    opacity: withTiming(isPlaying ? 0.55 : pressed.value * 0.35, { duration: 140 }),
  }));

  const borderStyle = useAnimatedStyle(() => ({
    borderColor: isPlaying ? borderActive : borderIdle,
  }));

  // Reads the shared value directly, so the sweep runs on the UI thread without
  // this component re-rendering once per frame.
  const progressStyle = useAnimatedStyle(() => ({
    width: `${(isPlaying ? playbackProgress.value : 0) * 100}%`,
    opacity: isPlaying ? 1 : 0,
  }));

  return (
    <View style={{ width: size, alignSelf: column === 0 ? 'flex-start' : 'flex-end' }}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glow,
          { backgroundColor: hex, borderRadius: radius.lg },
          glowStyle,
        ]}
      />
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={`Play ${sound.name}`}
        onPressIn={() => {
          pressed.value = 1;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }}
        onPressOut={() => {
          pressed.value = 0;
        }}
        onPress={() => onPress(sound)}
        onLongPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          onLongPress(sound);
        }}
        delayLongPress={280}
        style={[styles.pad, { height: size * 1.12 }, containerStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.border, borderStyle]} />
        <LinearGradient
          colors={[withAlpha(hex, 0.14), withAlpha(hex, 0.02)]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        <Text style={styles.emoji}>{sound.emoji}</Text>

        <View style={styles.footer}>
          <Text numberOfLines={2} style={styles.name}>
            {sound.name}
          </Text>
          <Text style={[styles.duration, { color: withAlpha(hex, 0.85) }]}>
            {formatDuration(sound.durationMs)}
          </Text>
        </View>

        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { backgroundColor: hex }, progressStyle]} />
        </View>
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute',
    top: 8,
    left: 10,
    right: 10,
    bottom: 0,
  },
  pad: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    padding: space.lg,
    justifyContent: 'space-between',
  },
  border: {
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  emoji: {
    fontSize: 34,
    lineHeight: 42,
  },
  footer: {
    gap: 2,
  },
  name: {
    ...type.padName,
    color: colors.text,
  },
  duration: {
    ...type.caption,
    fontSize: 11,
  },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
  },
  progressFill: {
    height: 3,
  },
});

export const Pad = memo(PadBase);
