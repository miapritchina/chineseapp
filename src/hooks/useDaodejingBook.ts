import { useCallback, useEffect, useState } from "react";
import LZString from "lz-string";
import { supabase } from "../lib/supabase";
import type { HatcherBook } from "../lib/daodejing";
import { useReconcileTriggers } from "./useReconcileTriggers";

// The user's private copy of Hatcher's Laozi, put in `user_daodejing_book`
// by the one-off "Import Laozi" workflow. Read-only here; localStorage is
// an offline read-cache tied to the account it came from.

const TABLE = "user_daodejing_book";
const KEY = "chinese.daodejingBook.v1";

interface Stored {
  userId: string;
  updatedAt: string;
  book: HatcherBook;
}

function loadLocal(userId: string | null): Stored | null {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(KEY);
    const stored = raw ? (JSON.parse(LZString.decompressFromUTF16(raw)) as Stored) : null;
    return stored?.userId === userId ? stored : null;
  } catch {
    return null;
  }
}

function saveLocal(stored: Stored | null) {
  try {
    if (stored) localStorage.setItem(KEY, LZString.compressToUTF16(JSON.stringify(stored)));
    else localStorage.removeItem(KEY);
  } catch {
    /* quota / private mode */
  }
}

export function useDaodejingBook(userId: string | null) {
  const [stored, setStored] = useState<Stored | null>(() => loadLocal(userId));

  useEffect(() => setStored(loadLocal(userId)), [userId]);

  const reconcile = useCallback(async () => {
    if (!userId) return;
    const head = await supabase
      .from(TABLE)
      .select("updated_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (head.error) {
      console.warn(`${TABLE} load failed:`, head.error);
      return;
    }
    if (!head.data) {
      saveLocal(null);
      setStored(null);
      return;
    }
    if (loadLocal(userId)?.updatedAt === head.data.updated_at) return;
    const full = await supabase
      .from(TABLE)
      .select("book, updated_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (full.error || !full.data) return;
    const next = {
      userId,
      updatedAt: full.data.updated_at as string,
      book: full.data.book as HatcherBook,
    };
    saveLocal(next);
    setStored(next);
  }, [userId]);

  useReconcileTriggers(userId, reconcile);

  return stored?.book ?? null;
}
