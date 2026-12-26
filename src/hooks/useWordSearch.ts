import { useEffect, useState } from "react";
import { track } from "../lib/analytics";
import type { Word } from "../lib/types";
import { useDictCtx } from "../state/contexts";
import { useUIStore } from "../state/uiStore";

const DEBOUNCE_MS = 200;

// What the search field asks for, a moment after the last keystroke. The
// Components half filters its own grid, so only Words asks the dictionary.
export function useWordSearch() {
  const { search } = useDictCtx();
  const query = useUIStore((s) => s.query);
  const half = useUIStore((s) => s.half);
  const settled = useUIStore((s) => s.debouncedQuery);
  const setSettled = useUIStore((s) => s.setDebouncedQuery);
  const [found, setFound] = useState<{ query: string; words: Word[] } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(query), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query, setSettled]);

  const asked = settled.trim();
  useEffect(() => {
    if (asked)
      track("search", { query: asked, mode: half === "components" ? "byComponent" : "all" });
  }, [asked, half]);

  const wanted = half === "words" ? asked : "";
  useEffect(() => {
    if (!wanted) {
      setFound(null);
      return;
    }
    let cancelled = false;
    void search(wanted).then((words) => {
      if (!cancelled) setFound({ query: wanted, words });
    });
    return () => {
      cancelled = true;
    };
  }, [wanted, search]);

  return {
    query: settled,
    results: found?.words ?? [],
    searching: wanted !== "" && found?.query !== wanted,
  };
}
