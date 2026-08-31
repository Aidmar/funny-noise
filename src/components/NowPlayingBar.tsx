import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  SlideInDown,
  SlideOutDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { formatDuration } from '@/lib/player';
import type { Sound } from '@/lib/types';
import { colors, radius, space, type, withAlpha } from '@/theme/tokens';

/** Seven bars that dance while audio is playing and flatten when it stops. */
function Waveform({ active, hex }: { active: boolean; hex: string }) {
  const drive = useSharedValue(0);

  useEffect(() => {
    if (active) {
      drive.value = withRepeat(
        withTiming(1, { duration: 520, easing: Easing.inOut(Easing.quad) }),
        -1,
        true,
      );
    } else {
      drive.value = withTiming(0, { duration: 200 });
    }
  }, [active, drive]);

  // Staggered phases so the bars don't pulse in unison.
  const phases = [0.35, 0.9, 0.55, 1, 0.7, 0.45, 0.8];

  return (
    <View style={styles.waveform}>
      {phases.map((phase, i) => (
        <Bar key={i} drive={drive} phase={phase} hex={hex} />
      ))}
    </View>
  );
}

function Bar({
  drive,
  phase,
  hex,
}: {
  drive: SharedValue<number>;
  phase: number;
  hex: string;
}) {
  const style = useAnimatedStyle(() => {
    const wobble = Math.abs(Math.sin(drive.value * Math.PI * phase + phase * 3));
    return {
      height: 4 + wobble * 18 * (0.4 + phase * 0.6),
      opacity: 0.45 + wobble * 0.55,
    };
  });
  return <Animated.View style={[styles.bar, { backgroundColor: hex }, style]} />;
}

type Props = {
  sound: Sound | null;
  hex: string;
  isPlaying: boolean;
  sharing: boolean;
  onShare: () => void;
  onReplay: () => void;
  onDismiss: () => void;
};

/**
 * The bar that makes the whole app work: after a pad fires, this slides up so
 * sharing the sound you just heard is one tap away.
 *
 * It stays put until dismissed — it is the thing you reach for after hearing a
 * sound, so it must not time out while you are still deciding.
 */
export function NowPlayingBar({
  sound,
  hex,
  isPlaying,
  sharing,
  onShare,
  onReplay,
  onDismiss,
}: Props) {
  if (!sound) return null;

  return (
    <Animated.View
      entering={SlideInDown.springify().damping(20).stiffness(240)}
      exiting={SlideOutDown.duration(200)}
      style={[styles.container, { borderColor: withAlpha(hex, 0.35) }]}>
      <Pressable
        onPress={onReplay}
        accessibilityRole="button"
        accessibilityLabel={`Replay ${sound.name}`}
        style={[styles.avatar, { backgroundColor: withAlpha(hex, 0.16) }]}>
        <Text style={styles.avatarEmoji}>{sound.emoji}</Text>
      </Pressable>

      <View style={styles.meta}>
        <Text numberOfLines={1} style={styles.name}>
          {sound.name}
        </Text>
        <View style={styles.metaRow}>
          <Waveform active={isPlaying} hex={hex} />
          <Text style={styles.duration}>{formatDuration(sound.durationMs)}</Text>
        </View>
      </View>

      <Pressable
        onPress={onShare}
        disabled={sharing}
        accessibilityRole="button"
        accessibilityLabel={`Share ${sound.name}`}
        style={({ pressed }) => [
          styles.share,
          {
            backgroundColor: withAlpha(hex, pressed ? 0.34 : 0.2),
            borderColor: withAlpha(hex, 0.6),
            opacity: sharing ? 0.6 : 1,
          },
        ]}>
        <Animated.Text entering={FadeIn} style={[styles.shareLabel, { color: hex }]}>
          {sharing ? 'Opening…' : 'Share'}
        </Animated.Text>
      </Pressable>

      <Pressable
        onPress={onDismiss}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        style={styles.close}>
        <Text style={styles.closeGlyph}>✕</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingLeft: space.md,
    paddingRight: space.sm,
    paddingVertical: space.md,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: {
    fontSize: 24,
  },
  meta: {
    flex: 1,
    gap: 6,
  },
  name: {
    ...type.padName,
    color: colors.text,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    height: 22,
  },
  waveform: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 22,
  },
  bar: {
    width: 3,
    borderRadius: 2,
  },
  duration: {
    ...type.caption,
    color: colors.textFaint,
  },
  share: {
    height: 44,
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareLabel: {
    ...type.button,
  },
  close: {
    width: 28,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: {
    color: colors.textFaint,
    fontSize: 14,
  },
});
