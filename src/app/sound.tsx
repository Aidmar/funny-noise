import { useAudioPlayer } from 'expo-audio';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { CategoryPill } from '@/components/CategoryPill';
import { EmojiPicker } from '@/components/EmojiPicker';
import { Field } from '@/components/Field';
import { discardPending, randomEmoji } from '@/lib/audio-import';
import { forgetSound, formatDuration } from '@/lib/player';
import { soundUri } from '@/lib/storage';
import { sortedCategories, useBoard } from '@/lib/store';
import { GENERAL_ID } from '@/lib/types';
import { accentHex, colors, radius, space, type, withAlpha } from '@/theme/tokens';

/**
 * One form for both "name this clip I just added" and "edit this pad".
 * They ask for exactly the same four things, so they share a screen.
 */
export default function SoundFormScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    id?: string;
    fileName?: string;
    name?: string;
    durationMs?: string;
    categoryId?: string;
  }>();

  const board = useBoard((s) => s.board);
  const addSound = useBoard((s) => s.addSound);
  const updateSound = useBoard((s) => s.updateSound);
  const removeSound = useBoard((s) => s.removeSound);

  const existing = params.id ? board.sounds.find((s) => s.id === params.id) : undefined;
  const isEdit = Boolean(existing);

  const fileName = existing?.fileName ?? params.fileName ?? '';
  const durationMs = existing?.durationMs ?? Number(params.durationMs ?? 0);

  const categories = useMemo(() => sortedCategories(board), [board]);

  const [name, setName] = useState(existing?.name ?? params.name ?? 'New sound');
  const [emoji, setEmoji] = useState(() => existing?.emoji ?? randomEmoji());
  const [categoryId, setCategoryId] = useState(
    existing?.categoryId ?? params.categoryId ?? GENERAL_ID,
  );

  const savedRef = useRef(false);
  const preview = useAudioPlayer(fileName ? { uri: soundUri(fileName) } : null);

  // Leaving without saving a freshly imported clip should not leave the file
  // orphaned in storage.
  useEffect(
    () => () => {
      if (!savedRef.current && !isEdit && fileName) discardPending(fileName);
    },
    [fileName, isEdit],
  );

  const accent = accentHex(categories.find((c) => c.id === categoryId)?.accent ?? 'amber');

  function save() {
    const trimmed = name.trim() || 'Untitled';
    if (isEdit && existing) {
      updateSound(existing.id, { name: trimmed, emoji, categoryId });
    } else {
      addSound({ name: trimmed, emoji, categoryId, fileName, durationMs });
    }
    savedRef.current = true;
    router.back();
  }

  function remove() {
    if (!existing) return;
    savedRef.current = true;
    forgetSound(existing.id);
    removeSound(existing.id);
    router.back();
  }

  return (
    <View style={styles.root}>
      <LinearGradient colors={[colors.bgTop, colors.bgBottom]} style={StyleSheet.absoluteFill} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.huge },
        ]}
        keyboardShouldPersistTaps="handled">
        <View style={styles.headerRow}>
          <Text style={styles.title}>{isEdit ? 'Edit sound' : 'New sound'}</Text>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Cancel">
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Preview sound"
          onPress={() => {
            preview.seekTo(0);
            preview.play();
          }}
          style={[styles.preview, { borderColor: withAlpha(accent, 0.35) }]}>
          <View style={[styles.previewIcon, { backgroundColor: withAlpha(accent, 0.16) }]}>
            <Text style={styles.previewEmoji}>{emoji}</Text>
          </View>
          <View style={styles.previewMeta}>
            <Text style={styles.previewLabel}>Tap to preview</Text>
            <Text style={[styles.previewDuration, { color: accent }]}>
              {formatDuration(durationMs)}
            </Text>
          </View>
        </Pressable>

        <Field label="Name" value={name} onChangeText={setName} placeholder="Laughing 1" />

        <EmojiPicker value={emoji} hex={accent} onChange={setEmoji} />

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Category</Text>
          <View style={styles.categoryWrap}>
            {categories.map((category) => (
              <CategoryPill
                key={category.id}
                label={category.name}
                hex={accentHex(category.accent)}
                active={category.id === categoryId}
                onPress={() => setCategoryId(category.id)}
              />
            ))}
          </View>
        </View>

        <View style={styles.actions}>
          <Button label={isEdit ? 'Save changes' : 'Add to board'} variant="accent" accentHex={accent} onPress={save} />
          {isEdit ? <Button label="Delete sound" variant="danger" onPress={remove} /> : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgTop },
  content: {
    paddingHorizontal: space.xl,
    gap: space.xl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { ...type.screenTitle, color: colors.text },
  cancel: { ...type.label, color: colors.textMuted },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: space.lg,
  },
  previewIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewEmoji: { fontSize: 28 },
  previewMeta: { gap: 4 },
  previewLabel: { ...type.body, color: colors.text },
  previewDuration: { ...type.caption },
  section: { gap: space.md },
  sectionLabel: {
    ...type.label,
    color: colors.textMuted,
    textTransform: 'uppercase',
    fontSize: 11,
    letterSpacing: 1,
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  actions: { gap: space.md, marginTop: space.sm },
});
