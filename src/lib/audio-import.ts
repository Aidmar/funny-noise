import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

import { probeDurationMs } from './player';
import { soundsDirectory } from './storage';

/** A clip that lives in `sounds/` but doesn't have a pad yet. */
export type PendingSound = {
  fileName: string;
  suggestedName: string;
  durationMs: number;
};

const AUDIO_EXTENSIONS = ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'opus', 'amr', '3gp', 'mp4', 'flac'];

function extensionFrom(name: string | undefined, mimeType: string | undefined): string {
  const fromName = name?.split('.').pop()?.toLowerCase();
  if (fromName && AUDIO_EXTENSIONS.includes(fromName)) return fromName;

  switch (mimeType) {
    case 'audio/mpeg':
      return 'mp3';
    case 'audio/mp4':
    case 'audio/m4a':
      return 'm4a';
    case 'audio/ogg':
      return 'ogg';
    case 'audio/wav':
    case 'audio/x-wav':
      return 'wav';
    case 'audio/aac':
      return 'aac';
    default:
      return 'mp3';
  }
}

/** Turn `WhatsApp-Audio-2024_01_02.mp3` into something you'd actually name a pad. */
export function prettyName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '');
  const cleaned = base
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'New sound';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).slice(0, 39);
}

/**
 * Copy a clip into the app's own storage and report what we know about it.
 *
 * The copy is the whole point: the picker hands back a temporary or external
 * uri, and if the user later deletes the original from their phone the pad has
 * to keep working.
 */
export async function adoptAudioFile(
  uri: string,
  originalName?: string,
  mimeType?: string,
): Promise<PendingSound> {
  const ext = extensionFrom(originalName, mimeType);
  const fileName = `${Crypto.randomUUID()}.${ext}`;
  const destination = new File(soundsDirectory(), fileName);

  await new File(uri).copy(destination);

  const durationMs = await probeDurationMs(destination.uri);
  return {
    fileName,
    suggestedName: prettyName(originalName ?? 'New sound'),
    durationMs,
  };
}

/** Open Android's file picker filtered to audio. Uses SAF, so no permission prompt. */
export async function pickAudioFiles(): Promise<PendingSound[]> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'audio/*',
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (result.canceled) return [];

  const adopted: PendingSound[] = [];
  for (const asset of result.assets) {
    try {
      adopted.push(await adoptAudioFile(asset.uri, asset.name, asset.mimeType ?? undefined));
    } catch {
      // Skip the one bad file rather than losing the whole selection.
    }
  }
  return adopted;
}

/** Remove a clip that was adopted but never turned into a pad (user cancelled). */
export function discardPending(fileName: string): void {
  try {
    const file = new File(soundsDirectory(), fileName);
    if (file.exists) file.delete();
  } catch {
    // pruneOrphanFiles() will get it on next launch.
  }
}

/** Emoji offered in the picker — biased toward the noises people actually board. */
export const EMOJI_CHOICES = [
  '😂', '🤣', '😭', '💀', '👏', '🔥', '🎉', '🥁',
  '📢', '🚨', '💣', '🎺', '🐐', '🤡', '👻', '🫠',
  '😱', '🙃', '😴', '🤨', '🧠', '⚡', '🎬', '🎤',
  '🐸', '🐔', '🦆', '🐶', '🍿', '💅', '🏆', '❌',
];

export function randomEmoji(): string {
  return EMOJI_CHOICES[Math.floor(Math.random() * EMOJI_CHOICES.length)];
}
