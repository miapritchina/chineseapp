import { useEffect, useMemo, useState } from "react";
import type { SavedEntry } from "../hooks/useSaved";
import { Entity } from "./Entity";
import { EmptyState } from "./ui/EmptyState";
import { fitSize } from "../lib/hanzi";
import { normalizePinyin } from "../lib/pinyin";
import { useCharsCtx, useDictCtx, useSavedCtx } from "../state/contexts";

interface Props {
  onOpenWord: (word: string) => void;
  onOpenChar: (char: string) => void;
  // Per-word FSRS stability (min of the two recognition cards) — fuels
  // the "Weakest" sort. Absent in Storybook fixtures.
  weakness?: Map<string, number>;
  sortMode: SortMode;
}

export type SortMode = "recent" | "weakest" | "pinyin" | "strokes" | "hsk" | "common";
const SORT_KEY = "chinese.savedSort";
export const SORT_LABELS: [SortMode, string][] = [
  ["recent", "Recent"],
  ["weakest", "Weakest"],
  ["pinyin", "Pinyin"],
  ["strokes", "Strokes"],
  ["hsk", "HSK"],
  ["common", "Common"],
];

export function loadSortMode(): SortMode {
  try {
    const v = localStorage.getItem(SORT_KEY);
    return SORT_LABELS.find(([mode]) => mode === v)?.[0] ?? "recent";
  } catch {
    return "recent";
  }
}

export function saveSortMode(mode: SortMode) {
  try {
    localStorage.setItem(SORT_KEY, mode);
  } catch {
    /* ignore */
  }
}

export function SavedShelf({ onOpenWord, onOpenChar, weakness, sortMode }: Props) {
  const { savedList, learned, wrote } = useSavedCtx();
  const { findWord } = useDictCtx();
  const { chars } = useCharsCtx();

  // Stroke-count cache. HanziWriter ships per-char stroke data over CDN —
  // fetch lazily when the user picks the "Strokes" sort, then re-render.
  const [strokeCounts, setStrokeCounts] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    if (sortMode !== "strokes") return;
    const HW = (
      window as unknown as {
        HanziWriter?: { loadCharacterData: (c: string) => Promise<{ strokes?: string[] } | null> };
      }
    ).HanziWriter;
    if (!HW) return;
    const needed = new Set<string>();
    for (const e of savedList) {
      for (const c of e.word) if (!strokeCounts.has(c)) needed.add(c);
    }
    if (needed.size === 0) return;
    let cancelled = false;
    (async () => {
      const results = await Promise.all(
        [...needed].map(async (c) => {
          try {
            const d = await HW.loadCharacterData(c);
            return [c, d?.strokes?.length ?? 0] as const;
          } catch {
            return [c, 0] as const;
          }
        }),
      );
      if (cancelled) return;
      setStrokeCounts((prev) => {
        const next = new Map(prev);
        for (const [c, n] of results) next.set(c, n);
        return next;
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [sortMode, savedList, strokeCounts]);

  // Pre-compute sort keys once per render; the inner comparator does
  // O(1) Map lookups instead of recomputing pinyin / hsk / rank / strokes
  // per pairwise comparison. Called from useMemo'd sortFor below.
  const sortKeys = useMemo(() => {
    const m = new Map<string, { pinyin: string; strokes: number; hsk: number; rank: number }>();
    for (const e of savedList) {
      const w = findWord(e.word);
      let pinyin = "";
      if (w) {
        pinyin = w.searchablePinyin || normalizePinyin(w.pinyin);
      } else {
        for (const ch of e.word) {
          const cd = chars[ch];
          if (cd?.pinyin) pinyin += normalizePinyin(cd.pinyin);
        }
      }
      let strokes = 0;
      let allKnown = true;
      for (const c of e.word) {
        const n = strokeCounts.get(c);
        if (n === undefined) {
          allKnown = false;
          break;
        }
        strokes += n;
      }
      m.set(e.word, {
        pinyin,
        strokes: allKnown ? strokes : Number.POSITIVE_INFINITY,
        hsk: w?.hsk ?? Number.POSITIVE_INFINITY,
        rank: w?.rank ?? Number.POSITIVE_INFINITY,
      });
    }
    return m;
  }, [savedList, findWord, chars, strokeCounts]);

  function sortList(list: SavedEntry[]): SavedEntry[] {
    if (sortMode === "recent") return list; // already newest-first from useSaved
    const arr = [...list];
    arr.sort((a, b) => {
      const ka = sortKeys.get(a.word);
      const kb = sortKeys.get(b.word);
      if (!ka || !kb) return 0;
      let cmp = 0;
      if (sortMode === "weakest") cmp = (weakness?.get(a.word) ?? 0) - (weakness?.get(b.word) ?? 0);
      else if (sortMode === "pinyin") cmp = (ka.pinyin || "￿").localeCompare(kb.pinyin || "￿");
      else if (sortMode === "strokes") cmp = ka.strokes - kb.strokes;
      else if (sortMode === "hsk") cmp = ka.hsk - kb.hsk;
      else if (sortMode === "common") cmp = ka.rank - kb.rank;
      if (cmp !== 0) return cmp;
      return b.savedAt - a.savedAt; // stable tiebreak
    });
    return arr;
  }

  // Two status buckets (v99, ADR-0011). Legacy wrote items fold into
  // learned; legacy review items fold into saved.
  const learnedList: SavedEntry[] = [];
  const savedOnlyList: SavedEntry[] = [];
  for (const e of savedList) {
    if (wrote.has(e.word) || learned.has(e.word)) learnedList.push(e);
    else savedOnlyList.push(e);
  }

  const grid = (list: SavedEntry[]) => (
    <div className="grid words-grid">
      {sortList(list).map(({ word: key }) => {
        const known = !!findWord(key) || !!chars[key];
        return (
          <Entity
            key={key}
            itemKey={key}
            size={fitSize(key, 76)}
            meaning
            className={known ? undefined : "is-pending"}
            columns={[...key].length}
            onTap={findWord(key) || !chars[key] ? onOpenWord : onOpenChar}
          />
        );
      })}
    </div>
  );

  if (savedList.length === 0) {
    return <EmptyState title="No saved words yet." hint="Search for a word, then tap its star." />;
  }

  // Grouping by status only makes sense in the newest-first order; the
  // other orders run across it.
  if (sortMode !== "recent" || learnedList.length === 0) return grid(savedList);
  return (
    <>
      {grid(savedOnlyList)}
      <h2 className="h home-section">Learned</h2>
      {grid(learnedList)}
    </>
  );
}
