import { useEffect, useState } from "react";
import type { DaoText } from "../lib/daodejing";

// Loads ./daodejing.json the first time the page opens, not on app start.

// The service worker answers with its cached copy first, which after a
// deploy is the previous build's. Bump DATA_VERSION when the shape changes.
const DATA_VERSION = 2;

let cached: DaoText | null = null;

export function useDaodejing(): { data: DaoText | null; error: string | null } {
  const [data, setData] = useState<DaoText | null>(cached);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cached) return;
    let cancelled = false;
    void (async () => {
      try {
        const r = await fetch(`./daodejing.json?v=${DATA_VERSION}`, { cache: "no-cache" });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        cached = (await r.json()) as DaoText;
        if (!cancelled) setData(cached);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { data, error };
}
