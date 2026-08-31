import * as Haptics from 'expo-haptics';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EMOJI_CHOICES } from '@/lib/audio-import';
import { colors, radius, space, type, withAlpha } from '@/theme/tokens';

type Props = {
  value: string;
  hex: string;
  onChange: (emoji: string) => void;
};

export function EmojiPicker({ value, hex, onChange }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Icon</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}>
        {EMOJI_CHOICES.map((emoji) => {
          const active = emoji === value;
          return (
            <Pressable
              key={emoji}
              accessibilityRole="button"
              accessibilityLabel={emoji}
              accessibilityState={{ selected: active }}
              onPress={() => {
                Haptics.selectionAsync();
                onChange(emoji);
              }}
              style={[
                styles.cell,
                {
                  backgroundColor: active ? withAlpha(hex, 0.18) : colors.surface,
                  borderColor: active ? withAlpha(hex, 0.6) : colors.border,
                },
              ]}>
              <Text style={styles.glyph}>{emoji}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: space.sm,
  },
  label: {
    ...type.label,
    color: colors.textMuted,
    textTransform: 'uppercase',
    fontSize: 11,
    letterSpacing: 1,
  },
  row: {
    gap: space.sm,
    paddingRight: space.xl,
  },
  cell: {
    width: 50,
    height: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: {
    fontSize: 24,
  },
});
