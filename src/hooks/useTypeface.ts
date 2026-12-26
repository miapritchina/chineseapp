import { useEffect, useState } from "react";
import {
  ensureAllFontFaces,
  ensureFontFace,
  fontById,
  loadFontId,
  nextFontId,
  saveFontId,
} from "../lib/fonts";

const RANDOM_KEY = "chinese.randomFontDrills";

function loadRandom(): boolean {
  try {
    return localStorage.getItem(RANDOM_KEY) === "1";
  } catch {
    return false;
  }
}

// The typeface of the characters, and whether drills vary it (v133).
// Display settings, so device only.
export function useTypeface() {
  const [id, setId] = useState(loadFontId);
  const [random, setRandom] = useState(loadRandom);
  const font = fontById(id);

  useEffect(() => {
    ensureFontFace(font, import.meta.env.BASE_URL);
    document.documentElement.style.setProperty("--font-hanzi", font.stack);
  }, [font]);

  useEffect(() => {
    // A card only uses a face that is already loaded.
    if (random) ensureAllFontFaces(import.meta.env.BASE_URL);
    try {
      localStorage.setItem(RANDOM_KEY, random ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [random]);

  return {
    label: font.label,
    random,
    toggleRandom: () => setRandom((v) => !v),
    cycle: () => {
      const next = nextFontId(id);
      setId(next);
      saveFontId(next);
    },
  };
}
