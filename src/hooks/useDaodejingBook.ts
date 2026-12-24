import { useCallback, useEffect, useState } from "react";
import LZString from "lz-string";
import { supabase } from "../lib/supabase";
import { parseHatcher, type HatcherBook } from "../lib/hatcher";
import { readPdfItems } from "../lib/pdfItems";
import { useReconcileTriggers } from "./useReconcileTriggers";

// The user's private copy of Hatcher's Laozi. Supabase
// (`user_daodejing_book`) is the source of truth, localStorage an offline
// read-cache tied to the account it came from.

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

export type ImportState = "idle" | "working" | "not_the_book" | "failed";

export function useDaodejingBook(userId: string | null) {
  const [stored, setStored] = useState<Stored | null>(() => loadLocal(userId));
  const [state, setState] = useState<ImportState>("idle");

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

  const importPdf = useCallback(
    async (file: File) => {
      if (!userId) return;
      setState("working");
      try {
        const book = parseHatcher(await readPdfItems(file));
        if (!book) {
          setState("not_the_book");
          return;
        }
        const { data, error } = await supabase
          .from(TABLE)
          .upsert(
            { user_id: userId, book, updated_at: new Date().toISOString() },
            { onConflict: "user_id" },
          )
          .select("updated_at")
          .single();
        if (error) throw error;
        const next = { userId, updatedAt: data.updated_at as string, book };
        saveLocal(next);
        setStored(next);
        setState("idle");
      } catch (err) {
        console.warn("Laozi PDF import failed:", err);
        setState("failed");
      }
    },
    [userId],
  );

  const removeBook = useCallback(async () => {
    if (!userId) return;
    const { error } = await supabase.from(TABLE).delete().eq("user_id", userId);
    if (error) {
      console.warn(`${TABLE} delete failed:`, error);
      return;
    }
    saveLocal(null);
    setStored(null);
  }, [userId]);

  return { book: stored?.book ?? null, state, importPdf, removeBook };
}
