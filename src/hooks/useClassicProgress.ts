import { useCallback, useEffect, useRef, useState } from "react";
import { logCloudError } from "../lib/cloudRows";
import { supabase } from "../lib/supabase";
import { useReconcileTriggers } from "./useReconcileTriggers";

// Furthest-read couplet on the 三字经 page. Cloud-first per ADR-0001:
// Supabase row is authoritative, localStorage is the offline cache.
// "Furthest" merge rule — max(local, remote) — so re-reading earlier
// sections never loses the bookmark.

const KEY = "chinese.classicProgress";

function loadLocal(): number {
  try {
    const v = parseInt(localStorage.getItem(KEY) ?? "", 10);
    return Number.isFinite(v) && v >= 0 ? v : 0;
  } catch {
    return 0;
  }
}

export function useClassicProgress(userId: string | null) {
  const [index, setIndex] = useState<number>(() => loadLocal());
  const indexRef = useRef(index);
  indexRef.current = index;
  // The write that waits for the scrolling to pause.
  const waiting = useRef<{ timer: number; send: () => void } | null>(null);

  const persist = useCallback(
    (next: number) => {
      try {
        localStorage.setItem(KEY, String(next));
      } catch {
        /* ignore */
      }
      if (!userId) return;
      if (waiting.current) window.clearTimeout(waiting.current.timer);
      const send = () => {
        waiting.current = null;
        void supabase
          .from("user_classic_progress")
          .upsert(
            { user_id: userId, couplet_index: next, updated_at: new Date().toISOString() },
            { onConflict: "user_id" },
          )
          .then(({ error }) => logCloudError("classic progress write", error));
      };
      waiting.current = { timer: window.setTimeout(send, 2000), send };
    },
    [userId],
  );

  // Advance-only setter (furthest read wins).
  const advanceTo = useCallback(
    (next: number) => {
      if (next <= indexRef.current) return;
      setIndex(next);
      persist(next);
    },
    [persist],
  );

  const reconcile = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase
      .from("user_classic_progress")
      .select("couplet_index")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) {
      logCloudError("classic progress load", error);
      return;
    }
    const remote = data?.couplet_index ?? 0;
    if (remote > indexRef.current) {
      setIndex(remote);
      try {
        localStorage.setItem(KEY, String(remote));
      } catch {
        /* ignore */
      }
    } else if (remote < indexRef.current) {
      persist(indexRef.current);
    }
  }, [userId, persist]);

  useReconcileTriggers(userId, reconcile);

  // Closing the page sends what is still waiting.
  useEffect(
    () => () => {
      if (!waiting.current) return;
      window.clearTimeout(waiting.current.timer);
      waiting.current.send();
    },
    [],
  );

  return { index, advanceTo };
}
