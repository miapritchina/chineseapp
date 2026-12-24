export interface DaoLine {
  zh: string; // traditional, with punctuation
  en: string;
  // Character offset → pinyin, where it differs from the first gloss.
  readings?: Record<string, string>;
}

export interface DaoChapter {
  n: number;
  lines: DaoLine[];
  legge: string[];
}

export interface DaoGloss {
  s: string; // simplified form
  r: Array<[pinyin: string, senses: string]>;
}

export interface DaoText {
  chapters: DaoChapter[];
  glosses: Record<string, DaoGloss>;
}

export interface DaoMark {
  done: boolean;
  updatedAt: number;
}

export interface DaoGlyph {
  char: string; // traditional
  pinyin: string;
  after: string; // punctuation that follows it
}

export const lineId = (chapter: number, index: number) => `${chapter}.${index + 1}`;

export function lineGlyphs(line: DaoLine, glosses: DaoText["glosses"]): DaoGlyph[] {
  const out: DaoGlyph[] = [];
  [...line.zh].forEach((char, i) => {
    const gloss = glosses[char];
    if (gloss) out.push({ char, pinyin: line.readings?.[i] ?? gloss.r[0][0], after: "" });
    else if (out.length > 0) out[out.length - 1].after += char;
  });
  return out;
}

export function toSimplified(zh: string, glosses: DaoText["glosses"]): string {
  return [...zh].map((c) => glosses[c]?.s ?? c).join("");
}

export interface DaoOccurrence {
  chapter: number;
  index: number;
  zh: string;
}

export function buildOccurrences(text: DaoText): Map<string, DaoOccurrence[]> {
  const map = new Map<string, DaoOccurrence[]>();
  for (const ch of text.chapters) {
    ch.lines.forEach((line, index) => {
      for (const char of new Set(line.zh)) {
        if (!text.glosses[char]) continue;
        const list = map.get(char);
        const entry = { chapter: ch.n, index, zh: line.zh };
        if (list) list.push(entry);
        else map.set(char, [entry]);
      }
    });
  }
  return map;
}

export function doneCount(chapter: DaoChapter, marks: ReadonlyMap<string, DaoMark>): number {
  return chapter.lines.filter((_, i) => marks.get(lineId(chapter.n, i))?.done).length;
}

// Where to open: the chapter of the latest finished line, or the next
// unfinished one after it when that chapter is complete.
export function resumeChapter(text: DaoText, marks: ReadonlyMap<string, DaoMark>): number {
  let latest = 0;
  let chapter = 1;
  for (const [id, mark] of marks) {
    if (mark.done && mark.updatedAt >= latest) {
      latest = mark.updatedAt;
      chapter = parseInt(id, 10);
    }
  }
  const unfinished = (ch: DaoChapter) => doneCount(ch, marks) < ch.lines.length;
  const next = text.chapters.find((ch) => ch.n >= chapter && unfinished(ch));
  return (next ?? text.chapters.find(unfinished))?.n ?? chapter;
}
