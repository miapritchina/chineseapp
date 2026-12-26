import { useCallback, useMemo } from "react";
import { track } from "../lib/analytics";
import { logCloudError, selectAll, writeAll } from "../lib/cloudRows";
import { loadTimestampMap } from "../lib/localCache";
import { supabase } from "../lib/supabase";
import { useCloudMap, type CloudMapConfig, type CloudMapCopy } from "./useCloudMap";

// Two tiers (ADR-0011). Rows written before v99 may still carry `wrote_at`
// (reads as learned) or `review_at` (reads as saved).
export type Status = "saved" | "learned";

export interface SavedEntry {
  word: string;
  savedAt: number;
}

interface Save {
  savedAt: number;
  status: Status;
}

const TABLE = "user_saves";
const KEY = "chinese.saves.v3";
const LEGACY_KEYS = ["chinese.saved", "chinese.learned", "chinese.wrote", "chinese.review"];
const REMOVE_SIZE = 100;

type Stored = [word: string, savedAt: number, status: Status];

function toMap(rows: unknown): Map<string, Save> {
  const out = new Map<string, Save>();
  for (const row of rows as Stored[]) {
    const [word, savedAt, status] = row;
    if (typeof word !== "string" || typeof savedAt !== "number") continue;
    out.set(word, { savedAt, status: status === "learned" ? "learned" : "saved" });
  }
  return out;
}

const toStored = (m: Map<string, Save>): Stored[] =>
  [...m].map(([word, s]) => [word, s.savedAt, s.status]);

function loadLegacy(): Map<string, Save> {
  const [saved, learned, wrote] = LEGACY_KEYS.map(loadTimestampMap);
  return new Map(
    [...saved].map(([word, savedAt]) => [
      word,
      { savedAt, status: learned.has(word) || wrote.has(word) ? "learned" : "saved" },
    ]),
  );
}

function load(): CloudMapCopy<Save> {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const { items, base } = JSON.parse(raw) as { items: unknown; base: unknown };
      return { items: toMap(items), base: base ? toMap(base) : null };
    }
  } catch {
    /* unreadable: start from the cloud */
  }
  return { items: loadLegacy(), base: null };
}

function persist({ items, base }: CloudMapCopy<Save>) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ items: toStored(items), base: base && toStored(base) }),
    );
    for (const k of LEGACY_KEYS) localStorage.removeItem(k);
  } catch {
    /* private mode / quota */
  }
}

interface Row {
  word: string;
  saved_at: string;
  learned_at: string | null;
  wrote_at: string | null;
}

async function fetchAll(userId: string): Promise<Map<string, Save> | null> {
  const rows = await selectAll<Row>(TABLE, (from, to) =>
    supabase
      .from(TABLE)
      .select("word, saved_at, learned_at, wrote_at")
      .eq("user_id", userId)
      .order("word")
      .range(from, to),
  );
  return (
    rows &&
    new Map(
      rows.map((r) => [
        r.word,
        {
          savedAt: new Date(r.saved_at).getTime(),
          status: r.learned_at || r.wrote_at ? "learned" : "saved",
        },
      ]),
    )
  );
}

const upsert = (userId: string, entries: [string, Save][]) => {
  const now = new Date().toISOString();
  return writeAll(
    TABLE,
    entries.map(([word, s]) => ({
      user_id: userId,
      word,
      saved_at: new Date(s.savedAt).toISOString(),
      learned_at: s.status === "learned" ? now : null,
      wrote_at: null,
      review_at: null,
    })),
    (batch) => supabase.from(TABLE).upsert(batch, { onConflict: "user_id,word" }),
  );
};

async function remove(userId: string, words: string[]): Promise<boolean> {
  for (let i = 0; i < words.length; i += REMOVE_SIZE) {
    const { error } = await supabase
      .from(TABLE)
      .delete()
      .eq("user_id", userId)
      .in("word", words.slice(i, i + REMOVE_SIZE));
    if (error) {
      logCloudError(`${TABLE} delete`, error);
      return false;
    }
  }
  return true;
}

const CONFIG: CloudMapConfig<Save> = {
  load,
  persist,
  fetchAll,
  upsert,
  remove,
  same: (a, b) => a.status === b.status,
  pick: (local, remote) => (local.status === "learned" ? local : remote),
};

export function useSaved({ userId }: { userId: string | null }) {
  const { items, current, change } = useCloudMap(userId, CONFIG);

  const saved = useMemo(() => new Set(items.keys()), [items]);
  const learned = useMemo(
    () => new Set([...items].filter(([, s]) => s.status === "learned").map(([word]) => word)),
    [items],
  );
  const savedList = useMemo<SavedEntry[]>(
    () =>
      [...items]
        .map(([word, { savedAt }]) => ({ word, savedAt }))
        .sort((a, b) => b.savedAt - a.savedAt),
    [items],
  );

  const getStatus = useCallback((key: string) => items.get(key)?.status ?? null, [items]);

  // null removes the word.
  const setStatus = useCallback(
    (key: string, status: Status | null) => {
      track("word_status", { word: key, status: status ?? "removed" });
      if (status === null) void change([], [key]);
      else {
        const savedAt = current().get(key)?.savedAt ?? Date.now();
        void change([[key, { savedAt, status }]]);
      }
    },
    [change, current],
  );

  const importSaved = useCallback(
    async (words: string[]): Promise<{ added: number; total: number }> => {
      const have = current();
      const savedAt = Date.now();
      const fresh = [...new Set(words)].filter((w) => !have.has(w));
      await change(fresh.map((w) => [w, { savedAt, status: "saved" }]));
      return { added: fresh.length, total: words.length };
    },
    [change, current],
  );

  const clearAll = useCallback(async (): Promise<{ cleared: number }> => {
    const words = [...current().keys()];
    await change([], words);
    // Words this device hasn't seen yet go too.
    if (userId) {
      const { error } = await supabase.from(TABLE).delete().eq("user_id", userId);
      logCloudError(`${TABLE} clear`, error);
    }
    return { cleared: words.length };
  }, [change, current, userId]);

  // One object per change: it is a context value.
  return useMemo(
    () => ({ saved, savedList, learned, getStatus, setStatus, importSaved, clearAll }),
    [saved, savedList, learned, getStatus, setStatus, importSaved, clearAll],
  );
}
