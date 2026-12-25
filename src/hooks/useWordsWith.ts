import { useEffect, useMemo, useState } from "react";
import { useDictCtx, useSavedCtx } from "../state/contexts";

// Words containing `char`, the user's own first, then the dictionary's
// most common. Offline, only the user's own.
export function useWordsWith(char: string, except: string): string[] {
  const { search } = useDictCtx();
  const { savedList } = useSavedCtx();
  const [found, setFound] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    setFound([]);
    void search(char).then((rows) => {
      if (cancelled) return;
      setFound(
        [...rows]
          .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || 0)
          .map((w) => w.word),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [char, search]);

  return useMemo(() => {
    const all = [...savedList.map((s) => s.word), ...found];
    return [...new Set(all)].filter((w) => w !== except && w.length > 1 && w.includes(char));
  }, [savedList, found, char, except]);
}
