import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { primeAudio } from '@/lib/player';
import { useBoard } from '@/lib/store';
import { colors, radius, space, type } from '@/theme/tokens';
import { useAppFonts } from '@/theme/fonts';

SplashScreen.preventAutoHideAsync();

/**
 * Shown instead of a hard crash when a screen throws.
 *
 * On a sideloaded release build there are no dev tools and no red box — a crash
 * just closes the app, which tells you nothing. Printing the message on screen
 * is the only way to find out what actually went wrong.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[crashStyles.root, { paddingTop: insets.top + space.huge }]}>
      <Text style={crashStyles.title}>Something broke</Text>
      <Text style={crashStyles.body}>
        Your sounds are safe — they live on disk, not in the app. Tap Try again, and send
        this message along if it keeps happening.
      </Text>
      <ScrollView style={crashStyles.box} contentContainerStyle={{ padding: space.lg }}>
        <Text selectable style={crashStyles.mono}>
          {String(error?.message ?? error)}
          {error?.stack ? `\n\n${error.stack}` : ''}
        </Text>
      </ScrollView>
      <Pressable onPress={retry} style={crashStyles.button}>
        <Text style={crashStyles.buttonLabel}>Try again</Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  const fontsLoaded = useAppFonts();
  const ready = useBoard((s) => s.ready);
  const init = useBoard((s) => s.init);

  useEffect(() => {
    init();
    // Configure the audio session up front so the very first pad tap is not the
    // thing that pays for it.
    void primeAudio();
  }, [init]);

  useEffect(() => {
    // Hiding the splash is gated on the store AND the fonts, so if either stalls
    // the app would sit on the splash forever. The timeout is the backstop.
    if (fontsLoaded && ready) {
      void SplashScreen.hideAsync();
      return;
    }
    const bail = setTimeout(() => void SplashScreen.hideAsync(), 4000);
    return () => clearTimeout(bail);
  }, [fontsLoaded, ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bgTop }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bgTop },
            animation: 'slide_from_right',
          }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="sound" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="record" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="categories" options={{ animation: 'slide_from_bottom' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const crashStyles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bgTop,
    paddingHorizontal: space.xl,
    paddingBottom: space.huge,
    gap: space.lg,
  },
  title: { ...type.screenTitle, color: colors.text },
  body: { ...type.body, color: colors.textMuted, lineHeight: 22 },
  box: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mono: { color: colors.danger, fontSize: 12, lineHeight: 18 },
  button: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: { ...type.button, color: colors.bgTop },
});
