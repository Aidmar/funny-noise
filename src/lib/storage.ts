import { Directory, File, Paths } from 'expo-file-system';

import { emptyBoard, type Board } from './types';

const BOARD_NAME = 'board.json';
const TMP_NAME = 'board.tmp.json';
const SOUNDS_DIR = 'sounds';

/** `<app documents>/sounds` — where every imported or recorded clip lives. */
export function soundsDirectory(): Directory {
  const dir = new Directory(Paths.document, SOUNDS_DIR);
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  return dir;
}

/** Absolute `file://` uri for a sound, from the relative name stored on the board. */
export function soundUri(fileName: string): string {
  return new File(soundsDirectory(), fileName).uri;
}

export function soundFile(fileName: string): File {
  return new File(soundsDirectory(), fileName);
}

export function loadBoard(): Board {
  const file = new File(Paths.document, BOARD_NAME);
  if (!file.exists) return emptyBoard();
  try {
    const parsed = JSON.parse(file.textSync()) as Board;
    if (!parsed?.categories || !parsed?.sounds) return emptyBoard();
    return parsed;
  } catch {
    // A corrupt board is recoverable — the audio files are still on disk and the
    // user can re-add them. Losing the app to a crash loop is not recoverable.
    return emptyBoard();
  }
}

/**
 * Write via a temp file so a crash mid-save can never leave a half-written
 * board.json behind.
 *
 * Never throws. A failed save is bad — the user loses that one edit — but a
 * save that throws on startup would leave the app stuck on the splash screen
 * forever, which is far worse and unrecoverable without reinstalling.
 * Returns whether the write landed.
 */
export function saveBoard(board: Board): boolean {
  const tmp = new File(Paths.document, TMP_NAME);
  const target = new File(Paths.document, BOARD_NAME);

  try {
    if (tmp.exists) tmp.delete();
    tmp.create();
    tmp.write(JSON.stringify(board));

    if (target.exists) target.delete();
    tmp.moveSync(target);
    return true;
  } catch {
    try {
      if (tmp.exists) tmp.delete();
    } catch {
      // Nothing more to do; the next save will retry.
    }
    return false;
  }
}

/** Remove a clip from disk. Missing files are not an error — the board is truth. */
export function deleteSoundFile(fileName: string): void {
  try {
    const file = soundFile(fileName);
    if (file.exists) file.delete();
  } catch {
    // Ignore: the pad is going away regardless.
  }
}

/** Any audio in `sounds/` no longer referenced by the board — e.g. an import that
 *  crashed before its pad was saved. Called once on startup. */
export function pruneOrphanFiles(board: Board): void {
  try {
    const known = new Set(board.sounds.map((s) => s.fileName));
    for (const entry of soundsDirectory().list()) {
      if (entry instanceof File && !known.has(entry.name)) entry.delete();
    }
  } catch {
    // Housekeeping only — never block startup on it.
  }
}
