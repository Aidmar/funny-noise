import * as Sharing from 'expo-sharing';

import { soundUri } from './storage';
import type { Sound } from './types';

/**
 * Handing a sound to another app.
 *
 * This opens Android's system share sheet with the clip attached. WhatsApp
 * appears there like any other target, along with Telegram, Gmail, Files and so
 * on — one extra tap versus a WhatsApp-specific intent, but it works everywhere
 * and never leaves the user staring at a button that does nothing.
 *
 * (An earlier version used react-native-share to jump straight into WhatsApp's
 * chat picker. It didn't work reliably on this device, so it was removed rather
 * than left in as a dead button.)
 */

function mimeFor(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  switch (ext) {
    case 'mp3':
      return 'audio/mpeg';
    case 'm4a':
    case 'mp4':
    case 'aac':
      return 'audio/mp4';
    case 'ogg':
    case 'opus':
      return 'audio/ogg';
    case 'wav':
      return 'audio/wav';
    case 'amr':
      return 'audio/amr';
    case '3gp':
      return 'audio/3gpp';
    default:
      return 'audio/*';
  }
}

/** Returns false when the platform has no share sheet at all. */
export async function shareAnywhere(sound: Sound): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(soundUri(sound.fileName), {
    mimeType: mimeFor(sound.fileName),
    dialogTitle: `Share "${sound.name}"`,
    UTI: 'public.audio',
  });
  return true;
}
