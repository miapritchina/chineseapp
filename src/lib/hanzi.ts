import type { CSSProperties } from "react";

// Width of the content column, in layout units (styles.css → --u).
export const COLUMN = 349;

// A character size in layout units, read by `.zh`.
export function zhSize(units: number): CSSProperties {
  return { ["--s"]: units } as CSSProperties;
}

// The largest size, up to `max`, at which the text fits on one line.
export function fitSize(text: string, max: number, width = COLUMN): number {
  return Math.min(max, Math.floor(width / Math.max(1, [...text].length)));
}

// The largest size at which the pieces, never broken, wrap into at most
// `lines` lines.
export function fitLines(pieces: string[], max: number, lines: number): number {
  const GAP = 6;
  const min = 44;
  for (let size = max; size > min; size -= 4) {
    let rows = 1;
    let x = 0;
    let fits = true;
    for (const piece of pieces) {
      const w = [...piece].reduce((n, c) => n + (/\p{P}/u.test(c) ? 0.5 : 1), 0) * size;
      if (w > COLUMN) fits = false;
      if (x > 0 && x + GAP + w > COLUMN) {
        rows++;
        x = w;
      } else x += (x > 0 ? GAP : 0) + w;
    }
    if (fits && rows <= lines) return size;
  }
  return min;
}

// Pinyin grows with the character it sits above.
export function pinyinSize(units: number): number {
  return Math.round(Math.min(34, Math.max(19, 14 + units * 0.11)));
}
