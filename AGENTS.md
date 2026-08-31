# Funny Noise — working notes

Personal Android soundboard, Expo SDK 57 / React Native 0.86 / TypeScript. Read
`README.md` first for what the app does and how to build it.

Expo has changed a lot: check https://docs.expo.dev/versions/v57.0.0/ before reaching
for an API from memory. In particular this project uses the **new** `expo-file-system`
`File`/`Directory`/`Paths` classes and `expo-audio` (not `expo-av`).

## Rules that matter here

**Design tokens are the single source of truth.** `src/theme/tokens.ts` holds every
colour, spacing step, radius, type style and spring. A hex code, magic padding number
or inline spring config anywhere else is a bug — the whole app looks coherent only
because nothing opts out.

**Green is reserved.** `colors.whatsapp` is used for the Send action and nothing else.
Never decorative.

**Every board mutation goes through the store.** `src/lib/store.ts` funnels all writes
through `commit()` so persistence can't be forgotten. Don't write `board.json` directly.

**Sounds are copied, never referenced.** Imports land in `sounds/<uuid>.<ext>` inside
the app's document directory, and the board stores the *relative* file name. Absolute
paths break when the OS moves the sandbox.

**Deleting a category never deletes sounds** — they fall back to `GENERAL_ID`.

**`android/` is generated.** Never hand-edit it; it is thrown away by
`npm run prebuild`. Native changes belong in `app.json` plugins or a local config
plugin under `plugins/`.

## Layout

- `src/app/` — expo-router screens: `index` (board), `sound` (add + edit share one
  form), `record`, `categories`
- `src/components/` — presentational only; they take data and callbacks
- `src/lib/` — types, storage, store, player, share, import
- `plugins/with-release-signing.js` — re-applies the release keystore on prebuild
- `scripts/` — `make-icons.js` (draws the icon set), `build-apk.js` (release build)

## Verifying changes

`npm run typecheck` catches most of it. Beyond that, this app can only really be tested
on a physical phone — WhatsApp, haptics and the microphone don't exist on an emulator.
The WhatsApp send path in `src/lib/share.ts` has three fallbacks precisely because it
behaves differently across devices; if you touch it, test it on hardware.
