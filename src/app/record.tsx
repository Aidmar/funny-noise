import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { adoptAudioFile } from '@/lib/audio-import';
import { formatDuration } from '@/lib/player';
import { accentHex, colors, radius, space, springs, type, withAlpha } from '@/theme/tokens';

const ACCENT = accentHex('coral');
/** Metering is reported in dBFS; anything under this is treated as silence. */
const FLOOR_DB = -50;

export default function RecordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { categoryId } = useLocalSearchParams<{ categoryId?: string }>();

  // Metering drives the ring around the button, so it has to be on.
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const state = useAudioRecorderState(recorder, 80);

  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const preparedRef = useRef(false);

  const level = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const result = await requestRecordingPermissionsAsync();
        if (cancelled) return;
        setPermission(result.granted ? 'granted' : 'denied');
        if (!result.granted) return;

        // Recording and playback want different session settings; this screen
        // owns the recording one and hands it back on the way out.
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });

        // Prepare up front rather than on the first tap: the status poll below
        // queries the recorder continuously, and an unprepared recorder is not
        // something it should ever have to cope with.
        await recorder.prepareToRecordAsync();
        preparedRef.current = true;
      } catch (error) {
        if (!cancelled) setFailure(String((error as Error)?.message ?? error));
      }
    })();

    return () => {
      cancelled = true;
      void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    };
  }, [recorder]);

  useEffect(() => {
    const db = state.metering ?? FLOOR_DB;
    const normalized = Math.max(0, Math.min(1, (db - FLOOR_DB) / -FLOOR_DB));
    level.value = withTiming(state.isRecording ? normalized : 0, { duration: 90 });
    pulse.value = withSpring(state.isRecording ? 1 : 0, springs.enter);
  }, [level, pulse, state.isRecording, state.metering]);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * 0.08 + level.value * 0.28 }],
    opacity: 0.18 + level.value * 0.5,
  }));

  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(1 - pulse.value * 0.08, springs.press) }],
    borderRadius: withTiming(pulse.value > 0.5 ? radius.md : 60, { duration: 180 }),
  }));

  async function start() {
    if (permission !== 'granted' || saving) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      // Re-preparing after a previous take is required; the first prepare
      // happened on mount.
      if (!preparedRef.current) await recorder.prepareToRecordAsync();
      preparedRef.current = false;
      recorder.record();
      setFailure(null);
    } catch (error) {
      setFailure(String((error as Error)?.message ?? error));
    }
  }

  async function stopAndSave() {
    if (saving) return;
    setSaving(true);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await recorder.stop();

      const uri = recorder.uri;
      if (!uri) throw new Error('The recorder produced no file.');

      // Hand recording rights back before the next screen previews the clip.
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const pending = await adoptAudioFile(uri, 'Recording.m4a', 'audio/mp4');

      router.replace({
        pathname: '/sound',
        params: {
          fileName: pending.fileName,
          name: 'My recording',
          durationMs: String(pending.durationMs || state.durationMillis),
          categoryId: categoryId ?? '',
        },
      });
    } catch (error) {
      // Stay on this screen and say what happened, rather than bouncing the
      // user back to the board with no explanation.
      setSaving(false);
      setFailure(String((error as Error)?.message ?? error));
    }
  }

  const recording = state.isRecording;

  return (
    <View style={styles.root}>
      <LinearGradient colors={[colors.bgTop, colors.bgBottom]} style={StyleSheet.absoluteFill} />

      <View style={[styles.header, { paddingTop: insets.top + space.xl }]}>
        <Text style={styles.title}>Record</Text>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Cancel">
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
      </View>

      <View style={styles.stage}>
        <Text style={styles.timer}>
          {recording || state.durationMillis > 0
            ? formatDuration(state.durationMillis)
            : permission === 'denied'
              ? 'Mic blocked'
              : 'Ready'}
        </Text>

        <View style={styles.buttonWrap}>
          <Animated.View style={[styles.ring, ringStyle]} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={recording ? 'Stop recording' : 'Start recording'}
            disabled={permission !== 'granted' || saving}
            onPress={() => (recording ? void stopAndSave() : void start())}>
            <Animated.View style={[styles.button, buttonStyle]} />
          </Pressable>
        </View>

        <Text style={[styles.hint, failure ? styles.hintError : null]}>
          {failure
            ? failure
            : permission === 'denied'
              ? 'Allow microphone access in Android settings to record.'
              : recording
                ? 'Tap again to stop and keep it'
                : 'Tap the button and make some noise'}
        </Text>
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.xl }]}>
        {saving ? <Button label="Saving…" variant="surface" busy onPress={() => {}} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgTop },
  header: {
    paddingHorizontal: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { ...type.screenTitle, color: colors.text },
  cancel: { ...type.label, color: colors.textMuted },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.huge,
  },
  timer: {
    fontFamily: type.screenTitle.fontFamily,
    fontSize: 46,
    letterSpacing: -1,
    color: colors.text,
  },
  buttonWrap: {
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: 176,
    height: 176,
    borderRadius: 88,
    backgroundColor: ACCENT,
  },
  button: {
    width: 120,
    height: 120,
    backgroundColor: ACCENT,
    borderWidth: 6,
    borderColor: withAlpha(ACCENT, 0.35),
  },
  hint: {
    ...type.body,
    color: colors.textMuted,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 22,
  },
  hintError: {
    color: colors.danger,
    fontSize: 13,
  },
  footer: {
    paddingHorizontal: space.xl,
  },
});
