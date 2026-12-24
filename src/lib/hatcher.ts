// Reads Bradford Hatcher's "Laozi, Word by Word" out of the positioned
// text of its PDF. The PDF is set in fixed columns, so a word's column is
// decided by its x coordinate. The text stays with the user who imported
// it (ADR-0022): nothing from the book belongs in this repository.

export interface PdfItem {
  x: number;
  y: number;
  str: string;
}

export type HatcherWord = [number: string, pinyin: string, senses: string];

export interface HatcherLine {
  tag: string;
  en: string;
  note?: string;
  words: HatcherWord[];
}

export interface HatcherBook {
  chapters: Array<{ n: number; lines: HatcherLine[] }>;
}

const TEXT_X = 60;
const NUMBER_X = 95;
const FIRST_SEEN_X = 138;
const SENSES_X = 195;
const PHRASE_X = 350;
const FOOTER_Y = 50;
const MARGIN_NOTE_X = 200;

interface Row {
  items: PdfItem[];
}

function toRows(items: PdfItem[]): Row[] {
  const sorted = items.filter((i) => i.str.trim()).sort((a, b) => b.y - a.y);
  const rows: Row[] = [];
  let lastY = Infinity;
  for (const item of sorted) {
    if (lastY - item.y > 3) rows.push({ items: [] });
    lastY = item.y;
    rows[rows.length - 1].items.push(item);
  }
  for (const row of rows) row.items.sort((a, b) => a.x - b.x);
  return rows;
}

const textIn = (row: Row, from: number, to: number) =>
  row.items
    .filter((i) => i.x >= from && i.x < to)
    .map((i) => i.str.trim())
    .join(" ")
    .trim();

const TONES: Record<string, string> = {
  a: "āáǎà",
  e: "ēéěè",
  i: "īíǐì",
  o: "ōóǒò",
  u: "ūúǔù",
  ü: "ǖǘǚǜ",
};

export function numberedToPinyin(s: string): string {
  const m = /^([a-zü]+)([1-5])$/.exec(s);
  if (!m) return s;
  const [, base, digit] = m;
  const tone = Number(digit);
  if (tone === 5) return base;
  let at = base.search(/[ae]/);
  if (at < 0) at = base.indexOf("ou");
  if (at < 0) {
    for (let i = base.length - 1; i >= 0 && at < 0; i--) if (TONES[base[i]]) at = i;
  }
  return at < 0 ? base : base.slice(0, at) + TONES[base[at]][tone - 1] + base.slice(at + 1);
}

type Translation = Map<string, string>;

function readTranslation(pages: PdfItem[][]): Translation {
  const out: Translation = new Map();
  let chapter = 0;
  let key = "";
  const open = (tag: string) => {
    key = `${chapter}${tag}`;
    // Chapter 20 runs past z: its last two lines are both tagged "*".
    if (out.has(key)) key += tag;
  };
  for (const page of pages) {
    for (const row of toRows(page.filter((i) => i.y > FOOTER_Y))) {
      const label = textIn(row, 0, TEXT_X);
      const text = textIn(row, TEXT_X, MARGIN_NOTE_X);
      if (/^\d\d$/.test(label)) {
        chapter = Number(label);
        open("a");
      } else if (label) {
        open(label);
      }
      if (!chapter || !text) continue;
      const before = out.get(key);
      out.set(key, before ? `${before} ${text}` : text);
    }
  }
  return out;
}

function readFootnotes(pages: PdfItem[][]): Map<string, string> {
  const out = new Map<string, string>();
  let key = "";
  for (const page of pages) {
    for (const row of toRows(page.filter((i) => i.y > FOOTER_Y))) {
      let text = row.items.map((i) => i.str.trim()).join(" ");
      const start = /^(\d\d)([a-z]) (.*)$/.exec(text);
      if (start) {
        key = `${Number(start[1])}${start[2]}`;
        text = start[3];
      }
      if (!key) continue;
      const before = out.get(key) ?? "";
      if (/[a-z]-$/.test(before) && /^[a-z]/.test(text)) out.set(key, before.slice(0, -1) + text);
      else out.set(key, `${before} ${text}`.trim());
    }
  }
  return out;
}

const LABELLED = /^(?:(\d\d) ?([a-z*]{1,2}) )?([a-zü]+[1-5]?)$/;

export function parseHatcher(pages: PdfItem[][]): HatcherBook | null {
  const startsWith = (re: RegExp, from = 0) =>
    pages.findIndex(
      (p, i) =>
        i >= from &&
        re.test(
          toRows(p)[0]
            ?.items.map((it) => it.str)
            .join(" ") ?? "",
        ),
    );
  const matrixAt = startsWith(/^\s*Column #/);
  if (matrixAt < 0) return null;
  const notesAt = startsWith(/^\s*Footnotes:/);
  const matrixIntroAt = startsWith(/^\s*A Matrix Translation/);
  const matrixEnd = startsWith(/^\s*Common Variations in the Text/, matrixAt);
  const translationAt = pages.findIndex((p) => {
    const row = toRows(p)[0];
    return !!row && textIn(row, 0, TEXT_X) === "01";
  });
  if (notesAt < 0 || matrixIntroAt < 0 || matrixEnd < 0 || translationAt < 0) return null;

  const translation = readTranslation(pages.slice(translationAt, notesAt));
  const notes = readFootnotes(pages.slice(notesAt, matrixIntroAt));

  const chapters: HatcherBook["chapters"] = [];
  let line: HatcherLine | null = null;
  for (const page of pages.slice(matrixAt, matrixEnd)) {
    for (const row of toRows(page)) {
      const label = LABELLED.exec(textIn(row, 0, 86));
      const number = textIn(row, NUMBER_X, FIRST_SEEN_X);
      if (!label || !/^\d{4}$/.test(number)) continue;
      const [, chapterText, , pinyin] = label;
      let tag = label[2];
      if (chapterText) {
        const n = Number(chapterText);
        if (chapters[chapters.length - 1]?.n !== n) chapters.push({ n, lines: [] });
        const lines = chapters[chapters.length - 1].lines;
        if (lines.some((l) => l.tag === tag)) tag += tag;
        const key = `${n}${tag}`;
        const note = notes.get(key);
        line = {
          tag,
          en: (translation.get(key) ?? "").replace(/\s*\*/g, ""),
          ...(note ? { note } : {}),
          words: [],
        };
        lines.push(line);
      }
      line?.words.push([number, numberedToPinyin(pinyin), textIn(row, SENSES_X, PHRASE_X)]);
    }
  }
  const complete =
    chapters.length === 81 && chapters.every((c) => c.lines.every((l) => l.en && l.words.length));
  return complete ? { chapters } : null;
}
