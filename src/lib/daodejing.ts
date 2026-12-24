export interface DaoText {
  chapters: Array<{
    n: number;
    // zh is traditional, with punctuation. readings: character offset →
    // pinyin, where it differs from the usual one.
    lines: Array<{ zh: string; readings?: Record<string, string> }>;
  }>;
  pinyin: Record<string, string>;
  simplified: Record<string, string>;
  mathews: Record<string, string>; // Mathews dictionary number → character
}

// One user's private copy of Hatcher's Laozi (user_daodejing_book), written
// by scripts/import-laozi.mjs.
export interface HatcherBook {
  chapters: Array<{
    n: number;
    lines: Array<{
      tag: string;
      en: string;
      note?: string;
      words: Array<[mathews: string, pinyin: string, senses: string]>;
    }>;
  }>;
}

export interface DaoMark {
  done: boolean;
  updatedAt: number;
}

// What the page renders. English comes only from the imported book
// (ADR-0022); without it a line is its characters and their pinyin.
export interface DaoGlyph {
  char: string; // traditional
  simp: string;
  pinyin: string;
  after: string; // punctuation that follows it
  senses?: string;
}

export interface DaoViewLine {
  id: string;
  // The same line under the app's own line breaks, so marks made before
  // an import still count after it.
  ownId?: string;
  en?: string;
  note?: string;
  glyphs: DaoGlyph[];
}

export interface DaoViewChapter {
  n: number;
  lines: DaoViewLine[];
}

export type DaoMarks = ReadonlyMap<string, DaoMark>;

export function ownChapters(text: DaoText): DaoViewChapter[] {
  return text.chapters.map((ch) => ({
    n: ch.n,
    lines: ch.lines.map((line, index) => {
      const glyphs: DaoGlyph[] = [];
      [...line.zh].forEach((char, i) => {
        if (text.pinyin[char]) {
          glyphs.push({
            char,
            simp: text.simplified[char],
            pinyin: line.readings?.[i] ?? text.pinyin[char],
            after: "",
          });
        } else if (glyphs.length > 0) glyphs[glyphs.length - 1].after += char;
      });
      return { id: `${ch.n}.${index + 1}`, glyphs };
    }),
  }));
}

// For each item of `b`, the index of its partner in `a` under the longest
// common subsequence, or -1.
function matchIndexes(a: string[], b: string[]): number[] {
  const len = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      len[i][j] = a[i] === b[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
    }
  }
  const out = new Array<number>(b.length).fill(-1);
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) out[j++] = i++;
    else if (len[i + 1][j] >= len[i][j + 1]) i++;
    else j++;
  }
  return out;
}

// 80e prints Mathews 6536 (徒 tú) under the meanings of 徙 xǐ, the
// character every edition has there.
const MISPRINTS: Record<string, { char: string; pinyin: string }> = {
  "80.e.6536": { char: "徙", pinyin: "xǐ" },
};

export function bookChapters(text: DaoText, book: HatcherBook): DaoViewChapter[] {
  const own = ownChapters(text);
  return book.chapters.map((ch, c) => {
    const ownChars = own[c].lines.flatMap((l) => l.glyphs.map((g) => ({ char: g.char, id: l.id })));
    const matches = matchIndexes(
      ownChars.map((o) => o.char),
      ch.lines.flatMap((l) => l.words.map((w) => text.mathews[w[0]])),
    );
    let offset = 0;
    return {
      n: ch.n,
      lines: ch.lines.map((line) => {
        const match = matches.slice(offset, offset + line.words.length).find((m) => m >= 0);
        offset += line.words.length;
        return {
          id: `${ch.n}.${line.tag}`,
          ownId: match === undefined ? undefined : ownChars[match].id,
          en: line.en,
          note: line.note,
          glyphs: line.words.map(([number, printed, senses]) => {
            const { char, pinyin } = MISPRINTS[`${ch.n}.${line.tag}.${number}`] ?? {
              char: text.mathews[number],
              pinyin: printed,
            };
            return { char, simp: text.simplified[char], pinyin, after: "", senses };
          }),
        };
      }),
    };
  });
}

export const lineText = (line: DaoViewLine, traditional: boolean) =>
  line.glyphs.map((g) => (traditional ? g.char : g.simp) + g.after).join("");

export interface DaoOccurrence {
  chapter: number;
  line: DaoViewLine;
}

export function buildOccurrences(chapters: DaoViewChapter[]): Map<string, DaoOccurrence[]> {
  const map = new Map<string, DaoOccurrence[]>();
  for (const ch of chapters) {
    for (const line of ch.lines) {
      for (const char of new Set(line.glyphs.map((g) => g.char))) {
        const list = map.get(char);
        if (list) list.push({ chapter: ch.n, line });
        else map.set(char, [{ chapter: ch.n, line }]);
      }
    }
  }
  return map;
}

export function isDone(line: DaoViewLine, marks: DaoMarks): boolean {
  const mark = marks.get(line.id) ?? (line.ownId ? marks.get(line.ownId) : undefined);
  return !!mark?.done;
}

export const doneCount = (chapter: DaoViewChapter, marks: DaoMarks) =>
  chapter.lines.filter((l) => isDone(l, marks)).length;

// Where to open: the chapter of the latest finished line, or the next
// unfinished one after it when that chapter is complete.
export function resumeChapter(chapters: DaoViewChapter[], marks: DaoMarks): number {
  let latest = 0;
  let chapter = 1;
  for (const [id, mark] of marks) {
    if (mark.done && mark.updatedAt >= latest) {
      latest = mark.updatedAt;
      chapter = parseInt(id, 10);
    }
  }
  const unfinished = (ch: DaoViewChapter) => doneCount(ch, marks) < ch.lines.length;
  const next = chapters.find((ch) => ch.n >= chapter && unfinished(ch));
  return (next ?? chapters.find(unfinished))?.n ?? chapter;
}

const DIGITS = "一二三四五六七八九";

export function chapterNumeral(n: number): string {
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return `${tens > 1 ? DIGITS[tens - 1] : ""}${tens > 0 ? "十" : ""}${ones ? DIGITS[ones - 1] : ""}`;
}
