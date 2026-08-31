import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { makeMutable } from 'react-native-reanimated';
import { create } from 'zustand';

import { soundUri } from './storage';
import type { Sound } from './types';

/**
 * Playback engine.
 *
 * Pads have to feel instantaneous, so players are kept alive in a small cache
 * instead of being constructed on every tap — the first tap on a sound pays the
 * decode cost, every tap after that is immediate. The cache is bounded so a
 * board with hundreds of sounds doesn't hold hundreds of decoders open.
 */

const CACHE_LIMIT = 12;
/** How often the native side reports position — drives the pad progress sweep. */
const UPDATE_INTERVAL_MS = 60;

type Entry = { player: AudioPlayer; lastUsed: number; unsubscribe: () => void };

const cache = new Map<string, Entry>();

type PlaybackState = {
  /** Sound currently producing audio, or null. */
  playingId: string | null;
  /** Last sound that played — the Now Playing bar keeps showing this after it ends. */
  lastPlayed: Sound | null;
};

export const usePlayback = create<PlaybackState>(() => ({
  playingId: null,
  lastPlayed: null,
}));

/**
 * Position through the current sound, 0–1.
 *
 * Deliberately a Reanimated shared value rather than store state: it changes
 * ~16 times a second, and routing that through React would re-render every
 * visible pad on every tick. As a shared value the progress sweep animates
 * entirely on the UI thread and React never hears about it.
 */
export const playbackProgress = makeMutable(0);

let audioModeReady = false;

/** Route through the media stream and keep playing when the ringer is silenced —
 *  a soundboard that goes quiet on vibrate is useless. */
export async function primeAudio(): Promise<void> {
  if (audioModeReady) return;
  audioModeReady = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'duckOthers',
      shouldRouteThroughEarpiece: false,
    });
  } catch {
    // Non-fatal: playback still works with the platform defaults.
  }
}

function evictStale() {
  if (cache.size <= CACHE_LIMIT) return;
  const entries = [...cache.entries()].sort((a, b) => a[1].lastUsed - b[1].lastUsed);
  const playingId = usePlayback.getState().playingId;
  for (const [id, entry] of entries) {
    if (cache.size <= CACHE_LIMIT) break;
    if (id === playingId) continue;
    entry.unsubscribe();
    entry.player.remove();
    cache.delete(id);
  }
}

function acquire(sound: Sound): AudioPlayer {
  const hit = cache.get(sound.id);
  if (hit) {
    hit.lastUsed = Date.now();
    return hit.player;
  }

  const player = createAudioPlayer({ uri: soundUri(sound.fileName) }, { updateInterval: UPDATE_INTERVAL_MS });

  const sub = player.addListener('playbackStatusUpdate', (status) => {
    // Status arrives for every cached player; only the active one drives the UI.
    if (usePlayback.getState().playingId !== sound.id) return;

    if (status.didJustFinish) {
      playbackProgress.value = 0;
      usePlayback.setState({ playingId: null });
      return;
    }
    const total = status.duration > 0 ? status.duration : sound.durationMs / 1000;
    playbackProgress.value = total > 0 ? Math.min(status.currentTime / total, 1) : 0;
  });

  cache.set(sound.id, { player, lastUsed: Date.now(), unsubscribe: () => sub.remove() });
  evictStale();
  return player;
}

/** Warm a sound's decoder without making noise, so its first tap is instant. */
export function preloadSound(sound: Sound): void {
  if (cache.has(sound.id)) return;
  try {
    acquire(sound);
  } catch {
    // A missing or unreadable file surfaces when the user actually taps it.
  }
}

export async function playSound(sound: Sound): Promise<void> {
  await primeAudio();

  // Retriggering is a restart, not a resume — tapping a pad twice should re-fire it.
  const current = usePlayback.getState().playingId;
  if (current && current !== sound.id) {
    const prev = cache.get(current);
    prev?.player.pause();
  }

  const player = acquire(sound);
  playbackProgress.value = 0;
  usePlayback.setState({ playingId: sound.id, lastPlayed: sound });
  try {
    await player.seekTo(0);
  } catch {
    // Seeking before the source is ready is harmless; play() still starts at 0.
  }
  player.play();
}

export function stopPlayback(): void {
  const { playingId } = usePlayback.getState();
  if (playingId) cache.get(playingId)?.player.pause();
  playbackProgress.value = 0;
  usePlayback.setState({ playingId: null });
}

/** Drop a sound's cached decoder — call when its file is deleted or replaced. */
export function forgetSound(soundId: string): void {
  const entry = cache.get(soundId);
  if (!entry) return;
  entry.unsubscribe();
  entry.player.remove();
  cache.delete(soundId);
  if (usePlayback.getState().playingId === soundId) {
    playbackProgress.value = 0;
    usePlayback.setState({ playingId: null });
  }
  if (usePlayback.getState().lastPlayed?.id === soundId) {
    usePlayback.setState({ lastPlayed: null });
  }
}

/** Read a clip's duration by loading it once. Used at import time. */
export async function probeDurationMs(uri: string): Promise<number> {
  const probe = createAudioPlayer({ uri }, { updateInterval: 1000 });
  try {
    // `duration` is populated asynchronously once the source is parsed.
    for (let i = 0; i < 40; i++) {
      if (probe.isLoaded && probe.duration > 0) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    return Math.max(0, Math.round(probe.duration * 1000));
  } catch {
    return 0;
  } finally {
    probe.remove();
  }
}

export function formatDuration(ms: number): string {
  if (!ms) return '--';
  const total = ms / 1000;
  if (total < 10) return `${total.toFixed(1)}s`;
  if (total < 60) return `${Math.round(total)}s`;
  const m = Math.floor(total / 60);
  const s = Math.round(total % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
