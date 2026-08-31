import { FlashList } from '@shopify/flash-list';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { CategoryPill } from '@/components/CategoryPill';
import { Field } from '@/components/Field';
import { NowPlayingBar } from '@/components/NowPlayingBar';
import { Pad } from '@/components/Pad';
import { ListGlyph, SearchGlyph } from '@/components/Glyph';
import { Sheet } from '@/components/Sheet';
import { Toast, useToast } from '@/components/Toast';
import { pickAudioFiles, prettyName, randomEmoji } from '@/lib/audio-import';
import { forgetSound, playSound, preloadSound, stopPlayback, usePlayback } from '@/lib/player';
import { shareAnywhere } from '@/lib/share';
import {
  ALL,
  accentForSound,
  categoryById,
  countInCategory,
  sortedCategories,
  useBoard,
  visibleSounds,
} from '@/lib/store';
import { GENERAL_ID, type Sound } from '@/lib/types';
import { accentHex, colors, grid, radius, space, springs, type } from '@/theme/tokens';

const SCREEN_PADDING = space.xl;

export default function BoardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { message, show } = useToast();

  const board = useBoard((s) => s.board);
  const filter = useBoard((s) => s.filter);
  const query = useBoard((s) => s.query);
  const setFilter = useBoard((s) => s.setFilter);
  const setQuery = useBoard((s) => s.setQuery);
  const addSound = useBoard((s) => s.addSound);
  const removeSound = useBoard((s) => s.removeSound);

  const playingId = usePlayback((s) => s.playingId);
  const lastPlayed = usePlayback((s) => s.lastPlayed);

  const [searchOpen, setSearchOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [menuFor, setMenuFor] = useState<Sound | null>(null);
  const [sharing, setSharing] = useState(false);
  const [barVisible, setBarVisible] = useState(false);

  const categories = useMemo(() => sortedCategories(board), [board]);
  const sounds = useMemo(() => visibleSounds(board, filter, query), [board, filter, query]);

  const padSize = (width - SCREEN_PADDING * 2 - grid.gap) / grid.columns;

  // Warm the decoders for the pads at the top of the board so the first tap
  // after opening the app is as instant as every tap after it. Bounded by the
  // player's own cache limit.
  useEffect(() => {
    sounds.slice(0, 8).forEach(preloadSound);
  }, [sounds]);

  /* --------------------------- now playing bar timing -------------------------- */

  // The bar is shown from handlePlay rather than from a `lastPlayed` effect:
  // replaying the same pad keeps the same object, so an effect keyed on it would
  // not re-fire and the bar would stay hidden. It has no timeout — it is what
  // you reach for after hearing a sound, so it waits until you dismiss it.

  const fabOffset = useSharedValue(0);
  useEffect(() => {
    fabOffset.value = barVisible ? -92 : 0;
  }, [barVisible, fabOffset]);
  const fabStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: withSpring(fabOffset.value, springs.enter) }],
  }));

  /* --------------------------------- actions ---------------------------------- */

  const handlePlay = useCallback((sound: Sound) => {
    setBarVisible(true);
    void playSound(sound);
  }, []);

  const handleShare = useCallback(
    async (sound: Sound) => {
      setSharing(true);
      try {
        const opened = await shareAnywhere(sound);
        if (!opened) show('Sharing is not available on this phone');
      } catch {
        show('Could not open the share sheet');
      } finally {
        setSharing(false);
      }
    },
    [show],
  );

  const defaultCategory = filter === ALL ? GENERAL_ID : filter;

  const handleImport = useCallback(async () => {
    setAddOpen(false);
    setImporting(true);
    try {
      const picked = await pickAudioFiles();
      if (picked.length === 0) return;

      if (picked.length === 1) {
        const [one] = picked;
        router.push({
          pathname: '/sound',
          params: {
            fileName: one.fileName,
            name: one.suggestedName,
            durationMs: String(one.durationMs),
            categoryId: defaultCategory,
          },
        });
        return;
      }

      // Multi-select is a bulk action — dropping the user into a form per file
      // would defeat the point. They get sensible defaults and can edit later.
      for (const item of picked) {
        addSound({
          name: item.suggestedName,
          emoji: randomEmoji(),
          categoryId: defaultCategory,
          fileName: item.fileName,
          durationMs: item.durationMs,
        });
      }
      show(`Added ${picked.length} sounds`);
    } catch {
      show('Could not read that file');
    } finally {
      setImporting(false);
    }
  }, [addSound, defaultCategory, router, show]);

  const handleDelete = useCallback(
    (sound: Sound) => {
      setMenuFor(null);
      forgetSound(sound.id);
      removeSound(sound.id);
      show(`Deleted "${sound.name}"`);
    },
    [removeSound, show],
  );

  /* ---------------------------------- render ---------------------------------- */

  const lastAccent = lastPlayed
    ? accentHex(accentForSound(board, lastPlayed))
    : accentHex('amber');

  const menuAccent = menuFor ? accentHex(accentForSound(board, menuFor)) : accentHex('amber');

  const renderPad = useCallback(
    ({ item, index }: { item: Sound; index: number }) => (
      <Pad
        sound={item}
        accent={accentForSound(board, item)}
        isPlaying={playingId === item.id}
        size={padSize}
        column={index % grid.columns}
        onPress={handlePlay}
        onLongPress={setMenuFor}
      />
    ),
    [board, handlePlay, padSize, playingId],
  );

  return (
    <View style={styles.root}>
      <LinearGradient colors={[colors.bgTop, colors.bgBottom]} style={StyleSheet.absoluteFill} />

      <View style={[styles.header, { paddingTop: insets.top + space.md }]}>
        <View style={styles.headerRow}>
          {/* Shrinks rather than truncates: the phone's font-size setting scales
              this up (1.15x on the test device), and "Funny Noise" has to survive
              that without becoming "Funny N…". */}
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
            style={styles.title}>
            Funny Noise
          </Text>
          <View style={styles.headerActions}>
            <IconButton
              label="Search"
              active={searchOpen}
              onPress={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setQuery('');
              }}>
              <SearchGlyph color={searchOpen ? colors.text : colors.textMuted} />
            </IconButton>
            <IconButton label="Categories" onPress={() => router.push('/categories')}>
              <ListGlyph color={colors.textMuted} />
            </IconButton>
          </View>
        </View>

        {searchOpen ? (
          <Animated.View entering={FadeIn.duration(140)} style={styles.search}>
            <Field value={query} onChangeText={setQuery} placeholder="Search sounds" autoFocus />
          </Animated.View>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.rail}>
          <CategoryPill
            label="All"
            count={board.sounds.length}
            hex={colors.text}
            active={filter === ALL}
            onPress={() => setFilter(ALL)}
          />
          {categories.map((category) => (
            <CategoryPill
              key={category.id}
              label={category.name}
              count={countInCategory(board, category.id)}
              hex={accentHex(category.accent)}
              active={filter === category.id}
              onPress={() => setFilter(category.id)}
            />
          ))}
        </ScrollView>
      </View>

      <FlashList
        data={sounds}
        keyExtractor={(item) => item.id}
        numColumns={grid.columns}
        renderItem={renderPad}
        contentContainerStyle={{
          paddingHorizontal: SCREEN_PADDING,
          paddingBottom: insets.bottom + 190,
        }}
        ItemSeparatorComponent={() => <View style={{ height: grid.gap }} />}
        ListEmptyComponent={<EmptyBoard filtered={filter !== ALL || query.length > 0} />}
        showsVerticalScrollIndicator={false}
      />

      {/* Now playing + send */}
      <View style={[styles.barSlot, { bottom: insets.bottom + space.lg }]} pointerEvents="box-none">
        {barVisible ? (
          <NowPlayingBar
            sound={lastPlayed}
            hex={lastAccent}
            isPlaying={Boolean(playingId)}
            sharing={sharing}
            onShare={() => lastPlayed && void handleShare(lastPlayed)}
            onReplay={() => lastPlayed && handlePlay(lastPlayed)}
            onDismiss={() => {
              stopPlayback();
              setBarVisible(false);
            }}
          />
        ) : null}
      </View>

      {/* Add */}
      <Animated.View style={[styles.fabSlot, { bottom: insets.bottom + space.lg }, fabStyle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add sound"
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setAddOpen(true);
          }}
          style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}>
          <Text style={styles.fabGlyph}>{importing ? '···' : '+'}</Text>
        </Pressable>
      </Animated.View>

      <Sheet visible={addOpen} onClose={() => setAddOpen(false)} title="Add a sound">
        <Button
          label="Import from phone"
          variant="surface"
          icon={<Text style={styles.sheetIcon}>📁</Text>}
          onPress={() => void handleImport()}
        />
        <Button
          label="Record something"
          variant="surface"
          icon={<Text style={styles.sheetIcon}>🎙️</Text>}
          onPress={() => {
            setAddOpen(false);
            router.push({ pathname: '/record', params: { categoryId: defaultCategory } });
          }}
        />
      </Sheet>

      <Sheet visible={Boolean(menuFor)} onClose={() => setMenuFor(null)} title={menuFor?.name}>
        <Button
          label="Share"
          variant="accent"
          accentHex={menuAccent}
          onPress={() => {
            const target = menuFor;
            setMenuFor(null);
            if (target) void handleShare(target);
          }}
        />
        <Button
          label="Edit"
          variant="surface"
          onPress={() => {
            const target = menuFor;
            setMenuFor(null);
            if (target) router.push({ pathname: '/sound', params: { id: target.id } });
          }}
        />
        <Button
          label="Delete"
          variant="danger"
          onPress={() => menuFor && handleDelete(menuFor)}
        />
      </Sheet>

      <Toast message={message} top={insets.top + space.md} />
    </View>
  );
}

function IconButton({
  label,
  onPress,
  active,
  children,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        {
          borderColor: active ? colors.borderStrong : colors.border,
          backgroundColor: active ? colors.surfaceRaised : colors.surface,
          opacity: pressed ? 0.6 : 1,
        },
      ]}>
      {children}
    </Pressable>
  );
}

function EmptyBoard({ filtered }: { filtered: boolean }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyPads}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={styles.emptyPad} />
        ))}
      </View>
      <Text style={styles.emptyTitle}>
        {filtered ? 'Nothing here' : 'Your board is empty'}
      </Text>
      <Text style={styles.emptyBody}>
        {filtered
          ? 'Try another category, or clear the search.'
          : 'Tap + to import a sound from your phone or record one.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bgTop,
  },
  header: {
    paddingHorizontal: SCREEN_PADDING,
    gap: space.lg,
    paddingBottom: space.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...type.screenTitle,
    color: colors.text,
    flexShrink: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: space.sm,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: {
    marginTop: -space.xs,
  },
  rail: {
    gap: space.sm,
    paddingRight: SCREEN_PADDING,
  },
  barSlot: {
    position: 'absolute',
    left: SCREEN_PADDING,
    right: SCREEN_PADDING,
  },
  fabSlot: {
    position: 'absolute',
    right: SCREEN_PADDING,
  },
  fab: {
    width: 62,
    height: 62,
    borderRadius: radius.lg,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabPressed: {
    opacity: 0.75,
  },
  fabGlyph: {
    color: colors.bgTop,
    fontSize: 30,
    lineHeight: 34,
    fontFamily: type.screenTitle.fontFamily,
  },
  sheetIcon: {
    fontSize: 18,
  },
  empty: {
    alignItems: 'center',
    paddingTop: space.huge,
    gap: space.md,
  },
  emptyPads: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 148,
    gap: space.md,
    marginBottom: space.lg,
  },
  emptyPad: {
    width: 66,
    height: 66,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  emptyTitle: {
    ...type.sectionTitle,
    color: colors.text,
  },
  emptyBody: {
    ...type.body,
    color: colors.textMuted,
    textAlign: 'center',
    maxWidth: 260,
    lineHeight: 22,
  },
});
