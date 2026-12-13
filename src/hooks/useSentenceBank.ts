import { useEffect, useState } from "react";
import { parseSentenceBank, type SentenceBank } from "../lib/sentences";

// Loads ./sentences.json (the Tatoeba sentence bank, ~3.6 MB) the first
// time a surface that needs it mounts — never on app start. Module-
// level cache so a second round or a second game reuses the parsed
// index; the service worker keeps the file for offline play.

let cached: SentenceBank | null = null;
let inflight: Promise<SentenceBank> | null = null;

function load(): Promise<SentenceBank> {
  if (cached) return Promise.resolve(cached);
  if (!inflight) {
    inflight = (async () => {
      const r = await fetch("./sentences.json");
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      cached = parseSentenceBank(await r.json());
      return cached;
    })();
    inflight.catch(() => {
      inflight = null;
    });
  }
  return inflight;
}

export function useSentenceBank(): { bank: SentenceBank | null; failed: boolean } {
  const [bank, setBank] = useState<SentenceBank | null>(cached);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (bank) return;
    let cancelled = false;
    load().then(
      (b) => {
        if (!cancelled) setBank(b);
      },
      (err) => {
        console.warn("sentence bank load failed:", err);
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { bank, failed };
}
