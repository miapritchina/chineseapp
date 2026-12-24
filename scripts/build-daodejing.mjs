// Builds public/daodejing.json from the hand-kept sources in
// scripts/daodejing/: text.txt (received Wang Bi text | plain English),
// glosses.txt (classical senses per character) and legge.txt (Legge 1891).
// A reading that differs from a character's first gloss is written in
// parentheses after it in text.txt: 惡(wù).

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Converter } from "opencc-js";

const src = (f) => new URL(`./daodejing/${f}`, import.meta.url);
const toSimplified = Converter({ from: "t", to: "cn" });
const VARIANTS = { 闚: "窥", 踈: "疏", 讁: "谪", 燿: "耀" };
const HAN = /[㐀-鿿]/;

const glosses = {};
for (const line of readFileSync(src("glosses.txt"), "utf-8").trim().split("\n")) {
  const char = line[0];
  if (glosses[char]) throw new Error(`duplicate gloss: ${char}`);
  glosses[char] = {
    s: VARIANTS[char] ?? toSimplified(char),
    r: line
      .slice(2)
      .split(" | ")
      .map((r) => [r.slice(0, r.indexOf(" ")), r.slice(r.indexOf(" ") + 1)]),
  };
}

const chapters = [];
const used = new Set();
for (const row of readFileSync(src("text.txt"), "utf-8").trim().split("\n")) {
  if (row.startsWith("# ")) {
    chapters.push({ n: Number(row.slice(2)), lines: [] });
    continue;
  }
  const [marked, en] = row.split(" | ");
  let zh = "";
  const readings = {};
  for (const m of marked.matchAll(/(.)(?:\(([^)]+)\))?/gu)) {
    const [, char, reading] = m;
    if (HAN.test(char)) {
      const known = glosses[char]?.r.map((r) => r[0]);
      if (!known) throw new Error(`no gloss: ${char} (chapter ${chapters.at(-1).n})`);
      if (reading && !known.includes(reading)) throw new Error(`no gloss for ${char} ${reading}`);
      if (reading && reading !== known[0]) readings[[...zh].length] = reading;
      used.add(char);
    }
    zh += char;
  }
  chapters.at(-1).lines.push({ zh, en, ...(Object.keys(readings).length ? { readings } : {}) });
}

for (const char of Object.keys(glosses)) {
  if (!used.has(char)) throw new Error(`unused gloss: ${char}`);
}

if (existsSync(src("legge.txt"))) {
  let chapter;
  for (const row of readFileSync(src("legge.txt"), "utf-8").trim().split("\n")) {
    if (row.startsWith("# ")) {
      chapter = chapters[Number(row.slice(2)) - 1];
      chapter.legge = [];
    } else if (row) chapter.legge.push(row.replaceAll("\\n", "\n"));
  }
}

writeFileSync(
  new URL("../public/daodejing.json", import.meta.url),
  JSON.stringify({ chapters, glosses }) + "\n",
);
console.log(`${chapters.length} chapters, ${used.size} characters`);
