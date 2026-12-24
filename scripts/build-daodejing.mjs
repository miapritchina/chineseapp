// Builds public/daodejing.json from the hand-kept sources in
// scripts/daodejing/: text.txt (received Wang Bi text), readings.txt
// (pinyin per character, usual reading first) and mathews.txt (Mathews
// dictionary number → character, the only way to recover the characters
// from Hatcher's PDF, whose fonts don't map to Unicode).
// A reading that differs from a character's usual one is written in
// parentheses after it in text.txt: 惡(wù).

import { readFileSync, writeFileSync } from "node:fs";
import { Converter } from "opencc-js";

const rows = (f) =>
  readFileSync(new URL(`./daodejing/${f}`, import.meta.url), "utf-8")
    .trim()
    .split("\n");
const toSimplified = Converter({ from: "t", to: "cn" });
const VARIANTS = { 跡: "迹", 闚: "窥", 踈: "疏", 讁: "谪", 燿: "耀" };
const HAN = /[㐀-鿿]/;

const simplified = {};
const simplify = (char) => (simplified[char] ??= VARIANTS[char] ?? toSimplified(char));

const known = {};
for (const row of rows("readings.txt")) {
  const [char, ...pinyin] = row.split(" ");
  if (known[char]) throw new Error(`duplicate reading: ${char}`);
  known[char] = pinyin;
}

const chapters = [];
for (const row of rows("text.txt")) {
  if (row.startsWith("# ")) {
    chapters.push({ n: Number(row.slice(2)), lines: [] });
    continue;
  }
  let zh = "";
  const readings = {};
  for (const [, char, reading] of row.matchAll(/(.)(?:\(([^)]+)\))?/gu)) {
    if (HAN.test(char)) {
      if (!known[char]) throw new Error(`no reading: ${char} (chapter ${chapters.at(-1).n})`);
      if (reading && !known[char].includes(reading)) throw new Error(`unknown: ${char} ${reading}`);
      if (reading && reading !== known[char][0]) readings[[...zh].length] = reading;
      simplify(char);
    }
    zh += char;
  }
  chapters.at(-1).lines.push({ zh, ...(Object.keys(readings).length ? { readings } : {}) });
}

const pinyin = Object.fromEntries(Object.entries(known).map(([char, all]) => [char, all[0]]));
const mathews = Object.fromEntries(rows("mathews.txt").map((row) => row.split(" ")));
Object.values(mathews).forEach(simplify);

writeFileSync(
  new URL("../public/daodejing.json", import.meta.url),
  JSON.stringify({ chapters, pinyin, simplified, mathews }) + "\n",
);
console.log(`${chapters.length} chapters, ${Object.keys(pinyin).length} characters`);
