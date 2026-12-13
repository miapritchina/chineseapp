// Build public/sentences.json — the sentence bank — from Tatoeba.
//
//   node scripts/build-sentence-bank.mjs [cache-dir]
//
// Downloads three Tatoeba exports into the cache dir (default: the OS
// temp dir) unless they are already there, then:
//   Mandarin sentences with an English translation
//   → simplified script → clean-sentence filter
//   → jieba segmentation, re-cut to the app's lexicon
//   → verb+noun partner words mined from the whole clean set
//   → pruned to the easiest few sentences per word (partner examples
//     always kept).
//
// Run by hand when refreshing the data; the output is committed. The
// segmenter and converter are build-time only and never reach the
// browser. Needs `bzcat` on PATH.
//
// Source: https://tatoeba.org — CC BY 2.0 FR. Each sentence keeps its
// Tatoeba id so the app can link back to its page (and author).

import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { createWriteStream, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { Jieba } from "@node-rs/jieba";
import { dict } from "@node-rs/jieba/dict.js";
import * as OpenCC from "opencc-js";
import {
  easierBy,
  isCjkToken,
  isCleanSentence,
  isUnsavory,
  minePairs,
  normalizeSentence,
  pruneBank,
  resplit,
} from "./sentence-rules.mjs";

const require = createRequire(import.meta.url);
const lex = require("chinese-lexicon");

const EXPORTS = "https://downloads.tatoeba.org/exports/per_language";
const FILES = {
  cmn: `${EXPORTS}/cmn/cmn_sentences.tsv.bz2`,
  links: `${EXPORTS}/cmn/cmn-eng_links.tsv.bz2`,
  eng: `${EXPORTS}/eng/eng_sentences.tsv.bz2`,
};
const PER_WORD = 8;
const MAX_TOKENS = 16;
const MAX_ENGLISH = 110;
const OUT = new URL("../public/sentences.json", import.meta.url);

const cacheDir = process.argv[2] || join(tmpdir(), "tatoeba");
mkdirSync(cacheDir, { recursive: true });

async function fetchFile(name) {
  const path = join(cacheDir, FILES[name].split("/").pop());
  if (existsSync(path)) return path;
  console.log(`Downloading ${FILES[name]}…`);
  const res = await fetch(FILES[name]);
  if (!res.ok) throw new Error(`${FILES[name]} → HTTP ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(path));
  return path;
}

async function* rows(path) {
  const proc = spawn("bzcat", [path], { stdio: ["ignore", "pipe", "inherit"] });
  for await (const line of createInterface({ input: proc.stdout })) yield line.split("\t");
}

const [cmnPath, linksPath, engPath] = await Promise.all(Object.keys(FILES).map(fetchFile));

const engIdsOf = new Map();
const wantedEng = new Set();
for await (const [cmnId, engId] of rows(linksPath)) {
  if (!engIdsOf.has(cmnId)) engIdsOf.set(cmnId, []);
  engIdsOf.get(cmnId).push(engId);
  wantedEng.add(engId);
}

const english = new Map();
for await (const [id, , text] of rows(engPath)) {
  if (wantedEng.has(id)) english.set(id, text);
}

const lexicon = new Set();
const rank = new Map();
const definitions = new Map();
// The leading definition of each dictionary entry for a word.
const firstDefs = new Map();
for (const e of lex.allEntries) {
  if (!isCjkToken(e.simp) || e.simp.length > 8) continue;
  lexicon.add(e.simp);
  if (!definitions.has(e.simp)) definitions.set(e.simp, new Set());
  for (const d of e.definitions ?? []) definitions.get(e.simp).add(d.toLowerCase());
  if (!firstDefs.has(e.simp)) firstDefs.set(e.simp, []);
  if (e.definitions?.[0]) firstDefs.get(e.simp).push(e.definitions[0].toLowerCase());
  const r = e.statistics?.movieWordRank;
  if (r && r < (rank.get(e.simp) ?? Infinity)) rank.set(e.simp, r);
}

const isWord = (w) => lexicon.has(w);
const rankOf = (w) => rank.get(w);

const jieba = Jieba.withDict(dict);
const toSimplified = OpenCC.Converter({ from: "t", to: "cn" });

let total = 0;
const seen = new Set();
const sentences = [];
for await (const [id, , raw] of rows(cmnPath)) {
  total++;
  const translations = (engIdsOf.get(id) ?? [])
    .map((e) => english.get(e))
    .filter((t) => t && t.length <= MAX_ENGLISH && !isUnsavory(t));
  if (!translations.length) continue;
  const hanzi = normalizeSentence(toSimplified(raw));
  if (!isCleanSentence(hanzi) || seen.has(hanzi)) continue;
  seen.add(hanzi);
  const tokens = jieba
    .cut(hanzi, false)
    .flatMap((t) => resplit(t, isWord, rankOf))
    // 著 standing alone is the traditional spelling of the particle 着.
    .map((t) => (t === "著" ? "着" : t));
  if (tokens.length > MAX_TOKENS) continue;
  sentences.push({ id: Number(id), tokens, english: translations[0] });
}

const tags = new Map();
const tagOf = (w) => {
  if (!tags.has(w)) {
    const tagged = jieba.tag(w, false);
    tags.set(w, tagged.length === 1 ? tagged[0].tag : "");
  }
  return tags.get(w);
};
// Part of speech, from what the dictionary gives away: CC-CEDICT lists
// a classifier ("CL:部") for countable nouns and glosses verbs as
// "to …". jieba's one-tag-per-word guess only breaks ties.
const defsOf = (w) => [...(definitions.get(w) ?? [])];
const anyTo = (w) => defsOf(w).some((d) => d.startsWith("to "));
const NOT_NOUNS = new Set(["有点"]);
const isNoun = (w) =>
  defsOf(w).some((d) => d.startsWith("cl:")) ||
  (["n", "nz"].includes(tagOf(w)) && !anyTo(w) && !NOT_NOUNS.has(w));
const firstTo = (w) => firstDefs.get(w)?.some((d) => d.startsWith("to "));
const isVerb = (w) => {
  if (!lexicon.has(w)) return false;
  if ([...w].length > 1) return firstTo(w);
  const tag = tagOf(w);
  return (tag.startsWith("v") && anyTo(w)) || (tag === "zg" && firstTo(w));
};
// "CL:張|张[zhāng],支[zhī]" → the noun's measure words.
const isMeasureOf = (partner, base) =>
  defsOf(base).some((d) => d.startsWith("cl:") && d.includes(partner));
const pairs = minePairs(sentences, {
  isVerb,
  isNoun,
  isWord,
  isMeasureOf,
  // Verbs sharing a dictionary definition (说 / 讲 "to speak") would be
  // unfair wrong answers for each other.
  sameMeaning: (a, b) => a === b || defsOf(a).some((d) => definitions.get(b)?.has(d)),
  easier: easierBy(rankOf),
});
const pairExamples = new Set(
  pairs.flatMap((b) => b.partners.flatMap((p) => p.examples.map((s) => s.id))),
);

const kept = pruneBank(sentences, rankOf, PER_WORD, pairExamples).sort((a, b) => a.id - b.id);
const indexOf = new Map(kept.map((s, i) => [s.id, i]));

const out = {
  source: "Tatoeba (https://tatoeba.org)",
  license: "CC BY 2.0 FR",
  generated: new Date().toISOString().slice(0, 10),
  // [tatoeba id, space-separated tokens, English]
  sentences: kept.map((s) => [s.id, s.tokens.join(" "), s.english]),
  // Partner words: [noun, filler verbs, [[verb, meaning group, sentence indexes], …]]
  pairs: pairs.map((b) => [
    b.base,
    b.fillers,
    b.partners.map((p) => [p.partner, p.group, p.examples.map((s) => indexOf.get(s.id))]),
  ]),
};
writeFileSync(OUT, JSON.stringify(out));

const words = new Set(kept.flatMap((s) => s.tokens.filter(isCjkToken)));
console.log(
  `${total} Mandarin sentences → ${sentences.length} clean with English → ${kept.length} kept ` +
    `(≤${PER_WORD} per word, ${words.size} distinct words). ` +
    `${pairs.length} nouns with partner verbs, ${pairs.filter((b) => b.partners.length > 1).length} with several.`,
);
