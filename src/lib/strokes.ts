import type HanziWriter from "hanzi-writer";

// hanzi-writer draws and checks strokes. Loaded when first needed; the
// strokes themselves come per character from jsdelivr, kept by the service
// worker.

let loading: Promise<typeof HanziWriter> | null = null;

export function loadHanziWriter(): Promise<typeof HanziWriter> {
  if (!loading) {
    loading = import("hanzi-writer").then((m) => m.default);
    loading.catch(() => {
      loading = null;
    });
  }
  return loading;
}

// How many strokes a character has; null when that can't be found out now.
// Also leaves the character's strokes in the cache for the drawing.
export async function strokeCount(char: string): Promise<number | null> {
  try {
    const data = await (await loadHanziWriter()).loadCharacterData(char);
    return data?.strokes.length ?? null;
  } catch {
    return null;
  }
}
