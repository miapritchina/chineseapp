import { useCallback, useState } from "react";
import { supabase } from "../lib/supabase";
import type { DaoMark } from "../lib/daodejing";
import { loadObjectMap, persistObjectMap } from "../lib/localCache";
import { useReconcileTriggers } from "./useReconcileTriggers";

// Finished lines on the 道德经 page. Supabase (`user_daodejing_lines`) is
// the source of truth, localStorage an offline read-cache (ADR-0001).
// Newer wins per line; unmarking is stored as done = false.

const TABLE = "user_daodejing_lines";
const KEY = "chinese.daodejingLines.v1";

function isMark(v: unknown): v is DaoMark {
  return !!v && typeof v === "object" && "done" in v && "updatedAt" in v;
}

const toRow = (userId: string, id: string, mark: DaoMark) => ({
  user_id: userId,
  line_id: id,
  done: mark.done,
  updated_at: new Date(mark.updatedAt).toISOString(),
});

export function useDaodejingMarks(userId: string | null) {
  const [marks, setMarks] = useState<Map<string, DaoMark>>(() => loadObjectMap(KEY, isMark));

  const reconcile = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase
      .from(TABLE)
      .select("line_id, done, updated_at")
      .eq("user_id", userId);
    if (error) {
      console.warn(`${TABLE} load failed:`, error);
      return;
    }
    const remote = new Map<string, DaoMark>();
    for (const r of data as Array<{ line_id: string; done: boolean; updated_at: string }>) {
      remote.set(r.line_id, { done: r.done, updatedAt: new Date(r.updated_at).getTime() });
    }
    const newerLocally = [...loadObjectMap(KEY, isMark)].filter(
      ([id, m]) => m.updatedAt > (remote.get(id)?.updatedAt ?? 0),
    );
    setMarks((prev) => {
      const merged = new Map(prev);
      for (const [id, r] of remote) {
        if (r.updatedAt >= (merged.get(id)?.updatedAt ?? 0)) merged.set(id, r);
      }
      persistObjectMap(KEY, merged);
      return merged;
    });
    if (newerLocally.length > 0) {
      const { error: upErr } = await supabase.from(TABLE).upsert(
        newerLocally.map(([id, m]) => toRow(userId, id, m)),
        { onConflict: "user_id,line_id" },
      );
      if (upErr) console.warn(`${TABLE} upload failed:`, upErr);
    }
  }, [userId]);

  useReconcileTriggers(userId, reconcile);

  const setDone = useCallback(
    (id: string, done: boolean) => {
      const mark = { done, updatedAt: Date.now() };
      setMarks((prev) => {
        const next = new Map(prev).set(id, mark);
        persistObjectMap(KEY, next);
        return next;
      });
      if (!userId) return;
      void supabase
        .from(TABLE)
        .upsert(toRow(userId, id, mark), { onConflict: "user_id,line_id" })
        .then(({ error }) => {
          if (error) console.warn(`${TABLE} upsert failed:`, error);
        });
    },
    [userId],
  );

  return { marks, setDone };
}
