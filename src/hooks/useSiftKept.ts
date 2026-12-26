import { useCallback, useState } from "react";
import { siftDayKey } from "../lib/sift";

const KEY = "chinese.siftKept";

function load(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw?.day === siftDayKey() && Array.isArray(raw.items)) return new Set(raw.items);
  } catch {
    /* ignore */
  }
  return new Set();
}

// Words swiped left in Sift today: Sift leaves them alone until tomorrow,
// every other drill still has them. A per-day helper, so device only.
export function useSiftKept() {
  const [kept, setKept] = useState(load);
  const keep = useCallback((word: string) => {
    const items = [...load(), word];
    try {
      localStorage.setItem(KEY, JSON.stringify({ day: siftDayKey(), items }));
    } catch {
      /* ignore */
    }
    setKept((prev) => new Set(prev).add(word));
  }, []);
  return { kept, keep };
}
