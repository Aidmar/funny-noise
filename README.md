# Funny Noise

A personal Android soundboard. Import or record short audio clips, organise them into
your own categories, tap a pad to fire the sound, and share it straight into any chat app.

Everything lives on the device — no backend, no account, no store listing. The app
contains no network code at all.

---

## The problem

Group chats run on reaction sounds — a laugh track, a rimshot, an airhorn, a clip from a
film everyone quotes. Getting one *into* a conversation is the annoying part: dig through
a file manager, remember which cryptic filename is the right clip, hope you can preview it
before sending the wrong one.

Funny Noise makes that a three-tap loop:

1. **Tap a pad** — the sound plays instantly, so you confirm it's the right one by ear.
2. **The Now Playing bar** slides up with the clip loaded and a **Share** button.
3. **Tap Share** — the Android share sheet opens with the audio attached. Pick a chat.

Long-press any pad for the same Share action plus Edit and Delete, for when you already
know which sound you want and don't need to hear it first.

---

## Screenshots

<!-- Drop images into docs/screenshots/ and they'll appear here. -->

| Board | Now Playing |
| --- | --- |
| ![The board](docs/screenshots/board.png) | ![Now playing bar](docs/screenshots/now-playing.png) |

| Recording | Sound editor |
| --- | --- |
| ![Recording screen](docs/screenshots/record.png) | ![Editing a sound](docs/screenshots/edit.png) |

---

## Features

- **Import from the phone** — multi-select any audio files; they're *copied* into the app's
  private storage, so deleting the original later never breaks a pad
- **Record in-app** — hold to record, with a live amplitude ring reacting to your voice
- **Custom categories** — create, rename, recolour and reorder them; each owns an accent
  colour that every pad in it inherits, so the board is scannable at a glance
- **Deleting a category never deletes sounds** — they fall back to General
- **Instant playback** — decoders are pre-warmed and cached, so a tap fires with no delay
- **Share anywhere** — hands the clip to Android's share sheet (WhatsApp, Telegram, Gmail…)
- **Emoji + colour per pad**, search, and per-category filtering
- **Fully offline** and private by construction

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | [Expo](https://expo.dev) SDK 57, React Native 0.86, React 19.2 |
| Language | TypeScript 6 (strict) |
| Navigation | `expo-router` (file-based, typed routes) |
| Audio | `expo-audio` — playback and recording |
| Storage | `expo-file-system` (File/Directory API) |
| State | `zustand` |
| Animation | `react-native-reanimated` 4 + `react-native-worklets` |
| Lists | `@shopify/flash-list` |
| Type/feel | `@expo-google-fonts` (Bricolage Grotesque + Inter), `expo-haptics` |

Target platform is **Android**. The codebase is cross-platform React Native and the
iOS-specific paths are intact, but only Android has been built and tested.

---

## Architecture notes

A few decisions that shaped the codebase:

**Design tokens are the single source of truth.** [`src/theme/tokens.ts`](src/theme/tokens.ts)
holds every colour, spacing step, radius, type style and spring config. No hex code or magic
padding value appears anywhere else — the app looks coherent because nothing opts out.
Retheming it is a single-file edit.

**Every board mutation goes through the store.** [`src/lib/store.ts`](src/lib/store.ts)
funnels all writes through a `commit()` helper so persistence can never be forgotten.

**Saves are atomic and non-throwing.** The board is written to a temp file and moved into
place, so a crash mid-write can't leave corrupt JSON. `saveBoard` deliberately swallows
errors: a failed save loses one edit, but a save that *throws* during startup would leave
the app stuck on the splash screen permanently — a much worse failure.

**Sounds are copied, never referenced.** Imports land in `sounds/<uuid>.<ext>` inside the
app's document directory, and the board stores only the *relative* filename — absolute
paths break when the OS relocates the sandbox between app versions.

**Playback progress is a shared value, not state.** Position updates ~16×/second. Routing
that through React would re-render every visible pad on every tick, so it lives in a
Reanimated shared value and the progress sweep animates entirely on the UI thread.

**Animation worklets only read plain captured values.** Reanimated worklets run on a
separate runtime that cannot call back into ordinary JavaScript. Colours are resolved in
the render body before the worklet sees them; `withAlpha` carries a `'worklet'` directive
as a safety net.

**On the share flow:** an earlier version used a WhatsApp-specific intent to jump straight
to its chat picker. It proved unreliable on the target device, so it was removed rather
than left in as a button that silently does nothing. The system share sheet costs one extra
tap and works everywhere. (Android exposes no API to post into a specific chat — no app can
do that.)

---

## Project structure

```
src/
  app/          expo-router screens: index (board), sound, record, categories
  components/   presentational only — they take data and callbacks
  lib/          types, storage, store, playback engine, import, share
  theme/        design tokens and font loading
plugins/        local Expo config plugins (release signing, single-ABI builds)
scripts/        make-icons.js (draws the icon set), build-apk.js (release build)
```

`android/` is **generated** by `expo prebuild` and is intentionally not committed.

---

## Getting started

**Requirements:** Node 20+, and for native builds the Android SDK plus a JDK 17+
(Android Studio's bundled JBR works).

```bash
git clone https://github.com/<your-username>/funny-noise.git
cd funny-noise
npm install
```

### Run on a device

This app needs native modules (audio, recording, file access), so it does **not** run in
Expo Go. Build and install a dev client onto a connected device:

```bash
npm run android
```

### Other scripts

```bash
npm run typecheck    # tsc --noEmit
npm run lint         # expo lint
npm run icons        # regenerate the app icon set from the design tokens
npm run prebuild     # regenerate android/ from app.json + config plugins
```

### Building a release APK

Release signing is optional and entirely local. Create a keystore, then a
`signing.config.js` in the project root (it is gitignored):

```js
module.exports = {
  storeFile: 'C:/absolute/path/to/your-keystore.jks',
  storePassword: '...',
  keyAlias: '...',
  keyPassword: '...',
};
```

`app.config.js` detects that file and attaches the signing plugin; without it the project
still builds and runs, just unsigned for release. Then:

```bash
npm run apk
```

The APK lands in `android/app/build/outputs/apk/release/`.

> Keep the keystore outside the repository and back it up. It is the only key that can ship
> updates to an already-installed copy of the app.

---

## Licence

MIT — see [LICENSE](LICENSE).
