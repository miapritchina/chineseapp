import { useCallback, useRef, useState } from "react";
import { mergeWithCloud } from "../lib/cloudMerge";
import { supabase } from "../lib/supabase";
import { useReconcileTriggers } from "./useReconcileTriggers";

export interface CloudMapCopy<V> {
  items: Map<string, V>;
  // What the cloud held at the last sync; null before the first one.
  base: Map<string, V> | null;
}

export interface CloudMapConfig<V> {
  load: () => CloudMapCopy<V>;
  persist: (copy: CloudMapCopy<V>) => void;
  // null = could not be read completely.
  fetchAll: (userId: string) => Promise<Map<string, V> | null>;
  upsert: (userId: string, entries: [string, V][]) => Promise<boolean>;
  remove: (userId: string, keys: string[]) => Promise<boolean>;
  same: (a: V, b: V) => boolean;
  pick: (local: V, remote: V) => V;
}

// A keyed collection owned by one user: Supabase is the truth, the device
// keeps a copy that works offline (ADR-0001, ADR-0025). A write that fails
// stays different from `base`, so the next sync sends it again. `config`
// must be a constant.
export function useCloudMap<V>(userId: string | null, config: CloudMapConfig<V>) {
  const [initial] = useState(() => config.load());
  const [items, setItems] = useState(initial.items);
  const copyRef = useRef(initial);
  const pendingRef = useRef(new Map<string, number>());
  const writtenRef = useRef(new Set<string>());
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const syncingRef = useRef(false);

  const commit = useCallback(
    (copy: CloudMapCopy<V>) => {
      copyRef.current = copy;
      config.persist(copy);
      setItems(copy.items);
    },
    [config],
  );

  // Sends the given rows as they were when changed, one write after another.
  const push = useCallback(
    (upserts: [string, V][], removals: string[]) => {
      if (!userId) return Promise.resolve();
      const keys = [...upserts.map(([k]) => k), ...removals];
      if (keys.length === 0) return Promise.resolve();
      const pending = pendingRef.current;
      for (const k of keys) {
        pending.set(k, (pending.get(k) ?? 0) + 1);
        writtenRef.current.add(k);
      }
      const run = async () => {
        let saved = false;
        let removed = false;
        try {
          saved = upserts.length === 0 || (await config.upsert(userId, upserts));
          removed = removals.length === 0 || (await config.remove(userId, removals));
        } finally {
          for (const k of keys) {
            const left = pending.get(k)! - 1;
            if (left > 0) pending.set(k, left);
            else pending.delete(k);
          }
        }
        const { items: now, base } = copyRef.current;
        if (!base) return;
        const next = new Map(base);
        if (saved) for (const [k, v] of upserts) next.set(k, v);
        if (removed) for (const k of removals) next.delete(k);
        copyRef.current = { items: now, base: next };
        config.persist(copyRef.current);
      };
      const done = queueRef.current.then(run).catch((err) => {
        console.warn("cloud write failed:", err);
      });
      queueRef.current = done;
      return done;
    },
    [userId, config],
  );

  const reconcile = useCallback(async () => {
    if (!userId || syncingRef.current) return;
    syncingRef.current = true;
    writtenRef.current = new Set(pendingRef.current.keys());
    try {
      const remote = await config.fetchAll(userId);
      if (!remote) return;
      const { items: local, base } = copyRef.current;
      // Without a valid session the rules answer with no rows, not an error.
      if (remote.size === 0 && base?.size) {
        const { data } = await supabase.auth.getSession();
        if (data.session?.user.id !== userId) return;
      }
      const skip = writtenRef.current;
      const { merged, upload, remove } = mergeWithCloud({
        local,
        remote,
        base,
        same: config.same,
        pick: config.pick,
        skip,
      });
      const nextBase = new Map(remote);
      for (const k of skip) {
        const b = base?.get(k);
        if (b === undefined) nextBase.delete(k);
        else nextBase.set(k, b);
      }
      commit({ items: merged, base: nextBase });
      void push(
        upload.map((k) => [k, merged.get(k)!]),
        remove,
      );
    } finally {
      syncingRef.current = false;
    }
  }, [userId, config, commit, push]);

  useReconcileTriggers(userId, reconcile);

  const change = useCallback(
    (upserts: [string, V][], removals: string[] = []) => {
      const copy = copyRef.current;
      const next = new Map(copy.items);
      for (const [k, v] of upserts) next.set(k, v);
      for (const k of removals) next.delete(k);
      commit({ ...copy, items: next });
      return push(upserts, removals);
    },
    [commit, push],
  );

  // The items as of now, also between two renders.
  const current = useCallback(() => copyRef.current.items, []);

  return { items, current, change };
}
