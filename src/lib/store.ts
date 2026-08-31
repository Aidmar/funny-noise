import * as Crypto from 'expo-crypto';
import { create } from 'zustand';

import { nextAccent, type AccentId } from '@/theme/tokens';

import { deleteSoundFile, loadBoard, pruneOrphanFiles, saveBoard } from './storage';
import { GENERAL_ID, emptyBoard, type Board, type Category, type Sound } from './types';

export const ALL = 'all';

type State = {
  board: Board;
  ready: boolean;
  /** Set when the board could not be read; surfaced in the UI, never fatal. */
  loadError?: string;
  /** Selected category filter, or `ALL`. */
  filter: string;
  query: string;
};

type Actions = {
  init: () => void;
  setFilter: (id: string) => void;
  setQuery: (q: string) => void;

  addSound: (input: Omit<Sound, 'id' | 'createdAt'>) => Sound;
  updateSound: (id: string, patch: Partial<Omit<Sound, 'id'>>) => void;
  removeSound: (id: string) => void;

  addCategory: (name: string) => Category;
  updateCategory: (id: string, patch: Partial<Omit<Category, 'id'>>) => void;
  removeCategory: (id: string) => void;
  moveCategory: (id: string, direction: -1 | 1) => void;
};

/** Every mutation funnels through here so persistence can never be forgotten. */
function commit(set: (partial: Partial<State>) => void, board: Board) {
  saveBoard(board);
  set({ board });
}

export const useBoard = create<State & Actions>((set, get) => ({
  board: { version: 1, categories: [], sounds: [] },
  ready: false,
  filter: ALL,
  query: '',

  init: () => {
    // `ready` must end up true on every path. If it doesn't, the splash screen
    // never hides and the app looks like it refuses to open.
    try {
      const board = loadBoard();
      pruneOrphanFiles(board);
      saveBoard(board);
      set({ board, ready: true });
    } catch (error) {
      set({
        board: emptyBoard(),
        ready: true,
        loadError: String((error as Error)?.message ?? error),
      });
    }
  },

  setFilter: (filter) => set({ filter }),
  setQuery: (query) => set({ query }),

  addSound: (input) => {
    const sound: Sound = { ...input, id: Crypto.randomUUID(), createdAt: Date.now() };
    const board = { ...get().board, sounds: [sound, ...get().board.sounds] };
    commit(set, board);
    return sound;
  },

  updateSound: (id, patch) => {
    const board = {
      ...get().board,
      sounds: get().board.sounds.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    };
    commit(set, board);
  },

  removeSound: (id) => {
    const target = get().board.sounds.find((s) => s.id === id);
    const board = { ...get().board, sounds: get().board.sounds.filter((s) => s.id !== id) };
    commit(set, board);
    if (target) deleteSoundFile(target.fileName);
  },

  addCategory: (name) => {
    const existing = get().board.categories;
    const category: Category = {
      id: Crypto.randomUUID(),
      name: name.trim(),
      accent: nextAccent(existing.map((c) => c.accent)) as AccentId,
      order: existing.length,
    };
    commit(set, { ...get().board, categories: [...existing, category] });
    return category;
  },

  updateCategory: (id, patch) => {
    const board = {
      ...get().board,
      categories: get().board.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    };
    commit(set, board);
  },

  removeCategory: (id) => {
    if (id === GENERAL_ID) return; // General is the fallback; it always exists.
    const { board, filter } = get();
    const next: Board = {
      ...board,
      categories: board.categories
        .filter((c) => c.id !== id)
        .map((c, i) => ({ ...c, order: i })),
      // Sounds outlive their category — they fall back to General rather than vanish.
      sounds: board.sounds.map((s) => (s.categoryId === id ? { ...s, categoryId: GENERAL_ID } : s)),
    };
    commit(set, next);
    if (filter === id) set({ filter: ALL });
  },

  moveCategory: (id, direction) => {
    const ordered = [...get().board.categories].sort((a, b) => a.order - b.order);
    const from = ordered.findIndex((c) => c.id === id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= ordered.length) return;
    [ordered[from], ordered[to]] = [ordered[to], ordered[from]];
    commit(set, {
      ...get().board,
      categories: ordered.map((c, i) => ({ ...c, order: i })),
    });
  },
}));

/* ---------------------------------- selectors --------------------------------- */

export function sortedCategories(board: Board): Category[] {
  return [...board.categories].sort((a, b) => a.order - b.order);
}

export function categoryById(board: Board, id: string): Category | undefined {
  return board.categories.find((c) => c.id === id);
}

export function accentForSound(board: Board, sound: Sound): string {
  return categoryById(board, sound.categoryId)?.accent ?? 'amber';
}

export function visibleSounds(board: Board, filter: string, query: string): Sound[] {
  const q = query.trim().toLowerCase();
  return board.sounds.filter((s) => {
    if (filter !== ALL && s.categoryId !== filter) return false;
    if (q && !s.name.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function countInCategory(board: Board, id: string): number {
  return board.sounds.filter((s) => s.categoryId === id).length;
}
