import type { AccentId } from '@/theme/tokens';

export type Sound = {
  id: string;
  name: string;
  /** Single emoji shown on the pad. */
  emoji: string;
  categoryId: string;
  /** File name inside the app's `sounds/` directory — never an absolute path, so
   *  the board survives the OS moving the sandbox between app versions. */
  fileName: string;
  durationMs: number;
  createdAt: number;
};

export type Category = {
  id: string;
  name: string;
  accent: AccentId;
  order: number;
};

export type Board = {
  version: 1;
  categories: Category[];
  sounds: Sound[];
};

/** The category every orphaned sound falls back to. Cannot be deleted. */
export const GENERAL_ID = 'general';

export function emptyBoard(): Board {
  return {
    version: 1,
    categories: [
      { id: GENERAL_ID, name: 'General', accent: 'amber', order: 0 },
      { id: 'movies', name: 'Movies', accent: 'magenta', order: 1 },
    ],
    sounds: [],
  };
}
