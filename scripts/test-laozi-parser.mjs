// The Laozi PDF parser, on an invented book in the same column layout.

import assert from "node:assert/strict";
import { numberedToPinyin, parseHatcher } from "./laozi-parser.mjs";

// A made-up book in the PDF's column layout: 81 one-line chapters, with
// extra lines in chapter 1 and a doubled "*" tag in chapter 20.
const row = (y, ...cells) => cells.map(([x, str]) => ({ x, y, str }));
const two = (n) => String(n).padStart(2, "0");

function samplePages() {
  const translation = [];
  const matrix = [[...row(580, [36, "Column #1"])]];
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

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test("words, translation and footnotes land in their lines", () => {
  const book = parseHatcher(samplePages());
  assert.equal(book.chapters.length, 81);
  assert.deepEqual(book.chapters[0].lines, [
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

test("chapter 20's two starred lines stay apart", () => {
  const { lines } = parseHatcher(samplePages()).chapters[19];
  assert.deepEqual(
    lines.map((l) => [l.tag, l.en, l.words.length]),
    [
      ["a", "Sample 20", 1],
      ["*", "First star", 1],
      ["**", "Second star", 1],
    ],
  );
});

test("another PDF or an incomplete book gives null", () => {
  assert.equal(parseHatcher([row(500, [36, "Some other document"])]), null);
  assert.equal(parseHatcher(samplePages().filter((_, i) => i !== 100)), null);
});

test("tone marks go on the right vowel", () => {
  assert.deepEqual(["dao4", "gui1", "jiu3", "xue2", "zhou1", "de5"].map(numberedToPinyin), [
    "dào",
    "guī",
    "jiǔ",
    "xué",
    "zhōu",
    "de",
  ]);
});

let failures = 0;
for (const t of tests) {
  try {
    t.fn();
    console.log("✓", t.name);
  } catch (err) {
    failures++;
    console.error("✗", t.name);
    console.error(" ", err.message);
  }
}
if (failures > 0) {
  console.error(`\n${failures} test(s) failed.`);
  process.exit(1);
}
console.log(`\n${tests.length} tests passed.`);
