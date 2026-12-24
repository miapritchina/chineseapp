import { describe, expect, it } from "vitest";
import { numberedToPinyin, parseHatcher, type PdfItem } from "./hatcher";

// A made-up book in the PDF's column layout: 81 one-line chapters, with
// extra lines in chapter 1 and a doubled "*" tag in chapter 20.
const row = (y: number, ...cells: Array<[x: number, str: string]>): PdfItem[] =>
  cells.map(([x, str]) => ({ x, y, str }));
const two = (n: number) => String(n).padStart(2, "0");

function samplePages(): PdfItem[][] {
  const translation: PdfItem[][] = [];
  const matrix: PdfItem[][] = [[...row(580, [36, "Column #1"])]];
  for (let n = 1; n <= 81; n++) {
    const english = [...row(580, [36, two(n)], [63, `Sample ${n}`])];
    const words = [
      ...row(570, [36, `${two(n)} a`], [56, "ma3"], [88, "x"], [97, "0001"], [197, "horse, mare"]),
    ];
    if (n === 1) {
      english.push(
        ...row(568, [63, "goes on"]),
        ...row(556, [36, "b"], [63, "Second line *"], [250, "[See footnotes]"]),
      );
      words.push(
        ...row(558, [56, "lü4"], [97, "0002"], [140, "12a"], [197, "green; verdant"], [360, "9z"]),
        ...row(546, [36, "01 b"], [56, "de5"], [97, "0003"], [197, "of ^"]),
      );
    }
    if (n === 20) {
      english.push(
        ...row(568, [36, "*"], [63, "First star"]),
        ...row(556, [36, "*"], [63, "Second star"]),
      );
      words.push(
        ...row(558, [36, "20 *"], [56, "hao3"], [97, "0004"], [197, "good"]),
        ...row(546, [36, "20 *"], [56, "gui1"], [97, "0005"], [197, "return"]),
      );
    }
    translation.push([...english, ...row(44, [180, String(n)])]);
    matrix.push(words);
  }
  const notes = [
    ...row(580, [171, "Footnotes:"]),
    ...row(560, [36, "01b"], [63, "A note that is hyphen-"]),
    ...row(548, [36, "ated here."]),
  ];
  return [
    ...translation,
    notes,
    row(580, [100, "A Matrix Translation"]),
    ...matrix,
    row(580, [100, "Common Variations in the Text"]),
  ];
}

describe("parseHatcher", () => {
  it("reads words, translation and footnotes into their lines", () => {
    const book = parseHatcher(samplePages());
    expect(book?.chapters).toHaveLength(81);
    expect(book?.chapters[0].lines).toEqual([
      {
        tag: "a",
        en: "Sample 1 goes on",
        words: [
          ["0001", "mǎ", "horse, mare"],
          ["0002", "lǜ", "green; verdant"],
        ],
      },
      {
        tag: "b",
        en: "Second line",
        note: "A note that is hyphenated here.",
        words: [["0003", "de", "of ^"]],
      },
    ]);
  });

  it("keeps chapter 20's two starred lines apart", () => {
    const lines = parseHatcher(samplePages())?.chapters[19].lines ?? [];
    expect(lines.map((l) => [l.tag, l.en, l.words.length])).toEqual([
      ["a", "Sample 20", 1],
      ["*", "First star", 1],
      ["**", "Second star", 1],
    ]);
  });

  it("rejects another PDF and an incomplete book", () => {
    expect(parseHatcher([row(500, [36, "Some other document"])])).toBeNull();
    expect(parseHatcher(samplePages().filter((_, i) => i !== 100))).toBeNull();
  });
});

describe("numberedToPinyin", () => {
  it("puts the mark on the right vowel", () => {
    expect(["dao4", "gui1", "jiu3", "xue2", "zhou1", "de5"].map(numberedToPinyin)).toEqual([
      "dào",
      "guī",
      "jiǔ",
      "xué",
      "zhōu",
      "de",
    ]);
  });
});
