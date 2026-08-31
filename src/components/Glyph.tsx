import { StyleSheet, View } from 'react-native';

/**
 * The two header icons, drawn from plain views.
 *
 * The app previously used the unicode characters `⌕` and `≡` — but Android's
 * system font has no glyph for `⌕`, so it rendered as an empty box. Rather than
 * add a megabyte of icon font for two shapes, they're built from borders.
 */
export function SearchGlyph({ color, size = 17 }: { color: string; size?: number }) {
  const ring = size * 0.68;
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          width: ring,
          height: ring,
          borderRadius: ring / 2,
          borderWidth: 1.6,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          right: 0,
          bottom: 1,
          width: size * 0.42,
          height: 1.6,
          borderRadius: 1,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

export function ListGlyph({ color, size = 16 }: { color: string; size?: number }) {
  return (
    <View style={{ width: size, gap: 3.5 }}>
      {[1, 0.72, 1].map((scale, i) => (
        <View
          key={i}
          style={[styles.bar, { width: size * scale, backgroundColor: color }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 1.8,
    borderRadius: 1,
  },
});
