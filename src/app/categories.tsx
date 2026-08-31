import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Sheet } from '@/components/Sheet';
import { countInCategory, sortedCategories, useBoard } from '@/lib/store';
import { GENERAL_ID, type Category } from '@/lib/types';
import { ACCENTS, accentHex, colors, radius, space, type, withAlpha } from '@/theme/tokens';

export default function CategoriesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const board = useBoard((s) => s.board);
  const addCategory = useBoard((s) => s.addCategory);
  const updateCategory = useBoard((s) => s.updateCategory);
  const removeCategory = useBoard((s) => s.removeCategory);
  const moveCategory = useBoard((s) => s.moveCategory);

  const categories = useMemo(() => sortedCategories(board), [board]);

  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState<Category | null>(null);
  const [editName, setEditName] = useState('');

  function openEditor(category: Category) {
    setEditing(category);
    setEditName(category.name);
  }

  function commitEdit() {
    if (!editing) return;
    const name = editName.trim();
    if (name) updateCategory(editing.id, { name });
    setEditing(null);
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
          <Text style={styles.title}>Categories</Text>
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Done">
            <Text style={styles.done}>Done</Text>
          </Pressable>
        </View>

        <View style={styles.list}>
          {categories.map((category, index) => {
            const hex = accentHex(category.accent);
            const count = countInCategory(board, category.id);
            return (
              <Animated.View
                key={category.id}
                layout={LinearTransition.springify().damping(22).stiffness(260)}
                style={[styles.row, { borderColor: withAlpha(hex, 0.28) }]}>
                <View style={[styles.swatch, { backgroundColor: hex }]} />

                <Pressable style={styles.rowMeta} onPress={() => openEditor(category)}>
                  <Text style={styles.rowName}>{category.name}</Text>
                  <Text style={styles.rowCount}>
                    {count} {count === 1 ? 'sound' : 'sounds'}
                  </Text>
                </Pressable>

                <Reorder
                  disabledUp={index === 0}
                  disabledDown={index === categories.length - 1}
                  onUp={() => moveCategory(category.id, -1)}
                  onDown={() => moveCategory(category.id, 1)}
                />
              </Animated.View>
            );
          })}
        </View>

        <View style={styles.addBlock}>
          <Field
            label="New category"
            value={newName}
            onChangeText={setNewName}
            placeholder="Movies, Gaming, Reactions…"
            maxLength={24}
            onSubmitEditing={() => {
              if (!newName.trim()) return;
              addCategory(newName);
              setNewName('');
            }}
          />
          <Button
            label="Add category"
            variant="surface"
            disabled={!newName.trim()}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              addCategory(newName);
              setNewName('');
            }}
          />
        </View>

        <Text style={styles.footnote}>
          Deleting a category keeps its sounds — they move back to General.
        </Text>
      </ScrollView>

      <Sheet visible={Boolean(editing)} onClose={() => setEditing(null)} title="Edit category">
        <Field label="Name" value={editName} onChangeText={setEditName} maxLength={24} autoFocus />

        <Text style={styles.pickerLabel}>Colour</Text>
        <View style={styles.swatchRow}>
          {ACCENTS.map((accent) => {
            const active = editing?.accent === accent.id;
            return (
              <Pressable
                key={accent.id}
                accessibilityRole="button"
                accessibilityLabel={accent.id}
                onPress={() => {
                  if (!editing) return;
                  Haptics.selectionAsync();
                  updateCategory(editing.id, { accent: accent.id });
                  setEditing({ ...editing, accent: accent.id });
                }}
                style={[
                  styles.swatchButton,
                  {
                    backgroundColor: withAlpha(accent.hex, active ? 0.3 : 0.12),
                    borderColor: active ? accent.hex : 'transparent',
                  },
                ]}>
                <View style={[styles.swatchDot, { backgroundColor: accent.hex }]} />
              </Pressable>
            );
          })}
        </View>

        <Button label="Save" variant="accent" accentHex={accentHex(editing?.accent ?? 'amber')} onPress={commitEdit} />
        {editing && editing.id !== GENERAL_ID ? (
          <Button
            label="Delete category"
            variant="danger"
            onPress={() => {
              removeCategory(editing.id);
              setEditing(null);
            }}
          />
        ) : null}
      </Sheet>
    </View>
  );
}

function Reorder({
  disabledUp,
  disabledDown,
  onUp,
  onDown,
}: {
  disabledUp: boolean;
  disabledDown: boolean;
  onUp: () => void;
  onDown: () => void;
}) {
  return (
    <View style={styles.reorder}>
      <Pressable
        accessibilityLabel="Move up"
        disabled={disabledUp}
        onPress={() => {
          Haptics.selectionAsync();
          onUp();
        }}
        hitSlop={6}
        style={styles.arrow}>
        <Text style={[styles.arrowGlyph, disabledUp && styles.arrowDisabled]}>▲</Text>
      </Pressable>
      <Pressable
        accessibilityLabel="Move down"
        disabled={disabledDown}
        onPress={() => {
          Haptics.selectionAsync();
          onDown();
        }}
        hitSlop={6}
        style={styles.arrow}>
        <Text style={[styles.arrowGlyph, disabledDown && styles.arrowDisabled]}>▼</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgTop },
  content: { paddingHorizontal: space.xl, gap: space.xl },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { ...type.screenTitle, color: colors.text },
  done: { ...type.label, color: colors.textMuted },
  list: { gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  swatch: { width: 10, height: 34, borderRadius: 5 },
  rowMeta: { flex: 1, gap: 2 },
  rowName: { ...type.padName, color: colors.text },
  rowCount: { ...type.caption, color: colors.textFaint },
  reorder: { gap: 2 },
  arrow: { paddingHorizontal: space.sm, paddingVertical: 2 },
  arrowGlyph: { color: colors.textMuted, fontSize: 11 },
  arrowDisabled: { color: colors.textFaint, opacity: 0.35 },
  addBlock: { gap: space.md },
  footnote: {
    ...type.caption,
    color: colors.textFaint,
    lineHeight: 18,
  },
  pickerLabel: {
    ...type.label,
    color: colors.textMuted,
    textTransform: 'uppercase',
    fontSize: 11,
    letterSpacing: 1,
  },
  swatchRow: { flexDirection: 'row', gap: space.sm },
  swatchButton: {
    flex: 1,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchDot: { width: 16, height: 16, borderRadius: 8 },
});
