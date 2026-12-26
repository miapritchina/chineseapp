import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { supabase } from "../lib/supabase";
import type { Word } from "../lib/types";
import { loadStoredWords, storeWords } from "../lib/wordStore";

interface Row {
  word: string;
  pinyin: string;
  searchable_pinyin: string;
  definitions: string[] | null;
  hsk: number | null;
  rank: number | null;
  trad: string | null;
}

const toWord = (row: Row): Word => ({
  word: row.word,
  pinyin: row.pinyin,
  searchablePinyin: row.searchable_pinyin,
  definitions: row.definitions ?? [],
  hsk: row.hsk,
  rank: row.rank,
  trad: row.trad ?? undefined,
  simp: row.word,
  chars: [...row.word],
});

const COLUMNS = "word, pinyin, searchable_pinyin, definitions, hsk, rank, trad";
const SEARCH_CACHE_LIMIT = 50;
// The words go into the request's address, which has a length limit.
const FETCH_SIZE = 150;
const STORE_DELAY_MS = 1500;

// Dictionary rows met in this session. The rows of `savedWords` are also
// kept on the device, so they show at once on start and without a network.
export function useDictionary(savedWords: Set<string>) {
  const [stored] = useState(loadStoredWords);
  const [cache, setCache] = useState(stored.words);
  const [error, setError] = useState<string | null>(null);
  const cacheRef = useRef(cache);
  // Asked for already: fetched, or known not to be in the dictionary.
  const settledRef = useRef(new Set(stored.fresh ? stored.words.keys() : []));
  const inflightRef = useRef(new Map<string, Promise<void>>());
  const searchCacheRef = useRef(new Map<string, Word[]>());

  const ingest = useCallback((words: Word[]) => {
    if (words.length === 0) return;
    const next = new Map(cacheRef.current);
    for (const w of words) {
      next.set(w.word, w);
      settledRef.current.add(w.word);
    }
    cacheRef.current = next;
    setCache(next);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const rows = [...savedWords].flatMap((w) => cache.get(w) ?? []);
      if (rows.length > 0) storeWords(rows);
    }, STORE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [cache, savedWords]);

  const search = useCallback(
    async (q: string): Promise<Word[]> => {
      const trimmed = q.trim();
      if (!trimmed) return [];
      const recent = searchCacheRef.current;
      const cached = recent.get(trimmed);
      if (cached) {
        recent.delete(trimmed);
        recent.set(trimmed, cached);
        return cached;
      }

      const { data, error: err } = await supabase.rpc("search_words", { q: trimmed });
      if (err) {
        console.warn("search_words failed:", err);
        setError("Couldn’t reach the dictionary. Check your connection.");
        return [];
      }
      setError(null);
      const words = ((data ?? []) as Row[]).map(toWord);
      // The exact word leads, whatever else the search ranked above it.
      const results = [
        ...words.filter((w) => w.word === trimmed),
        ...words.filter((w) => w.word !== trimmed),
      ];
      ingest(results);
      recent.set(trimmed, results);
      if (recent.size > SEARCH_CACHE_LIMIT) recent.delete(recent.keys().next().value!);
      return results;
    },
    [ingest],
  );

  // Fetches whatever of `keys` isn't here yet. Its identity never changes.
  const ensureCached = useCallback(
    async (keys: string[]): Promise<void> => {
      const inflight = inflightRef.current;
      const wanted = [...new Set(keys)].filter((k) => k && !settledRef.current.has(k));
      const missing = wanted.filter((k) => !inflight.has(k));
      for (let i = 0; i < missing.length; i += FETCH_SIZE) {
        const batch = missing.slice(i, i + FETCH_SIZE);
        const request = (async () => {
          const { data, error: err } = await supabase
            .from("words")
            .select(COLUMNS)
            .in("word", batch);
          for (const k of batch) inflight.delete(k);
          if (err) {
            console.warn("dictionary rows failed to load:", err);
            return;
          }
          for (const k of batch) settledRef.current.add(k);
          ingest((data as Row[]).map(toWord));
        })();
        for (const k of batch) inflight.set(k, request);
      }
      await Promise.all(new Set(wanted.map((k) => inflight.get(k))));
    },
    [ingest],
  );

  // A new function whenever words arrive, so what depends on it updates;
  // any of them reads the newest rows.
  const findWord = useCallback(
    (key: string): Word | null => cacheRef.current.get(key) ?? null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cache],
  );

  // One object per change: it is a context value.
  return useMemo(
    () => ({ error, search, ensureCached, findWord }),
    [error, search, ensureCached, findWord],
  );
}
