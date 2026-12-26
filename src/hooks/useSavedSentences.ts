import { useCallback, useMemo } from "react";
import { logCloudError, selectAll, writeAll } from "../lib/cloudRows";
import { supabase } from "../lib/supabase";
import { useCloudMap, type CloudMapConfig, type CloudMapCopy } from "./useCloudMap";

// Sentences saved in the Sentence Studio, keyed by their characters: saving
// one again only makes it the newest.

const TABLE = "user_sentences";
const KEY = "e2.sentences";

export interface SavedSentence {
  // The words in order, as the composer draft keeps them.
  keys: string[];
  hanzi: string;
  pinyin: string;
  savedAt: number;
}

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

function toMap(rows: unknown): Map<string, SavedSentence> {
  const out = new Map<string, SavedSentence>();
  if (!Array.isArray(rows)) return out;
  for (const s of rows as Partial<SavedSentence>[]) {
    if (typeof s?.hanzi !== "string" || !Array.isArray(s.keys)) continue;
    out.set(s.hanzi, {
      hanzi: s.hanzi,
      keys: strings(s.keys),
      pinyin: s.pinyin ?? "",
      savedAt: s.savedAt ?? Date.now(),
    });
  }
  return out;
}

function load(): CloudMapCopy<SavedSentence> {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "null");
    // Before v175: a bare list, with no record of the last sync.
    if (Array.isArray(stored)) return { items: toMap(stored), base: null };
    if (stored) return { items: toMap(stored.items), base: stored.base && toMap(stored.base) };
  } catch {
    /* unreadable: start from the cloud */
  }
  return { items: new Map(), base: null };
}

function persist({ items, base }: CloudMapCopy<SavedSentence>) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ items: [...items.values()], base: base && [...base.values()] }),
    );
  } catch {
    /* quota / private mode */
  }
}

interface Row {
  hanzi: string;
  keys: unknown;
  pinyin: string | null;
  created_at: string;
}

const CONFIG: CloudMapConfig<SavedSentence> = {
  load,
  persist,
  fetchAll: async (userId) => {
    const rows = await selectAll<Row>(TABLE, (from, to) =>
      supabase
        .from(TABLE)
        .select("hanzi, keys, pinyin, created_at")
        .eq("user_id", userId)
        .order("hanzi")
        .range(from, to),
    );
    return (
      rows &&
      new Map(
        rows.map((r) => [
          r.hanzi,
          {
            hanzi: r.hanzi,
            keys: strings(r.keys),
            pinyin: r.pinyin ?? "",
            savedAt: new Date(r.created_at).getTime(),
          },
        ]),
      )
    );
  },
  upsert: (userId, entries) =>
    writeAll(
      TABLE,
      entries.map(([hanzi, s]) => ({
        user_id: userId,
        hanzi,
        keys: s.keys,
        pinyin: s.pinyin,
        created_at: new Date(s.savedAt).toISOString(),
      })),
      (batch) => supabase.from(TABLE).upsert(batch, { onConflict: "user_id,hanzi" }),
    ),
  remove: async (userId, keys) => {
    for (const hanzi of keys) {
      const { error } = await supabase
        .from(TABLE)
        .delete()
        .eq("user_id", userId)
        .eq("hanzi", hanzi);
      logCloudError(`${TABLE} delete`, error);
      if (error) return false;
    }
    return true;
  },
  same: (a, b) => a.savedAt === b.savedAt,
  pick: (local, remote) => (local.savedAt > remote.savedAt ? local : remote),
};

export function useSavedSentences({ userId }: { userId: string | null }) {
  const { items: byHanzi, change } = useCloudMap(userId, CONFIG);
  const items = useMemo(
    () => [...byHanzi.values()].sort((a, b) => b.savedAt - a.savedAt),
    [byHanzi],
  );

  const add = useCallback(
    (s: { keys: string[]; hanzi: string; pinyin: string }) => {
      if (s.keys.length === 0 || !s.hanzi) return;
      void change([[s.hanzi, { ...s, keys: [...s.keys], savedAt: Date.now() }]]);
    },
    [change],
  );
  const remove = useCallback((hanzi: string) => void change([], [hanzi]), [change]);

  return { items, add, remove };
}
