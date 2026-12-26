import type { Word } from "./types";

// Dictionary rows of the saved words, kept on the device. Public data, not
// user data: safe to lose, refreshed once a week.

const KEY = "chinese.words.v1";
const MAX_AGE_MS = 7 * 86400000;

type Stored = Omit<Word, "simp" | "chars">;

export function loadStoredWords(now = Date.now()): { words: Map<string, Word>; fresh: boolean } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const { at, rows } = JSON.parse(raw) as { at: number; rows: Stored[] };
      const words = new Map(
        rows.map((r): [string, Word] => [r.word, { ...r, simp: r.word, chars: [...r.word] }]),
      );
      return { words, fresh: now - at < MAX_AGE_MS };
    }
  } catch {
    /* unreadable: fetch again */
  }
  return { words: new Map(), fresh: false };
}

export function storeWords(words: Word[], now = Date.now()) {
  const rows: Stored[] = words.map(({ simp: _simp, chars: _chars, ...rest }) => rest);
  try {
    // The age is the oldest row's, so nothing stays past a week.
    const { at } = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { at?: number };
    const keep = at !== undefined && now - at < MAX_AGE_MS;
    localStorage.setItem(KEY, JSON.stringify({ at: keep ? at : now, rows }));
  } catch {
    /* private mode / quota */
  }
}
