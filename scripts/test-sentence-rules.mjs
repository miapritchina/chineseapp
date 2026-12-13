// Tests for the sentence-bank rules (scripts/sentence-rules.mjs) and
// the data contract of the shipped public/sentences.json.
// Run with: node scripts/test-sentence-rules.mjs (or npm test).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MAX_HANZI,
  isCjkToken,
  isCleanSentence,
  normalizeSentence,
  pruneBank,
  resplit,
} from "./sentence-rules.mjs";

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test("normalizeSentence settles punctuation, digits and spaces", () => {
  assert.equal(normalizeSentence("你好 吗?"), "你好吗？");
  assert.equal(normalizeSentence("今天是６月１８号!"), "今天是6月18号！");
  assert.equal(normalizeSentence("我走了."), "我走了。");
});

test("isCleanSentence rejects Latin, odd symbols and off-length text", () => {
  assert.ok(isCleanSentence("我该去睡觉了。"));
  assert.ok(isCleanSentence("明早9点给我打电话。"));
  assert.ok(!isCleanSentence("今天是Muiriel的生日！"));
  assert.ok(!isCleanSentence("好。"));
  assert.ok(!isCleanSentence("我".repeat(MAX_HANZI + 1)));
  assert.ok(!isCleanSentence("他说#你好"));
});

test("resplit keeps lexicon words and non-word tokens whole", () => {
  const isWord = (w) => ["电话", "打电话"].includes(w);
  assert.deepEqual(resplit("打电话", isWord), ["打电话"]);
  assert.deepEqual(resplit("。", isWord), ["。"]);
  assert.deepEqual(resplit("2", isWord), ["2"]);
});

test("resplit re-cuts unknown tokens into the fewest lexicon words", () => {
  const isWord = (w) => ["电话", "昨天", "晚上", "天晚"].includes(w);
  assert.deepEqual(resplit("接电话", isWord), ["接", "电话"]);
  assert.deepEqual(resplit("昨天晚上", isWord), ["昨天", "晚上"]);
});

test("resplit breaks ties toward the more common words", () => {
  const rank = { 几分: 9000, 分钟: 300, 几: 200, 钟: 1500 };
  const isWord = (w) => w in rank && w.length > 1;
  assert.deepEqual(
    resplit("几分钟", isWord, (w) => rank[w]),
    ["几", "分钟"],
  );
});

test("pruneBank keeps the easiest sentences per word", () => {
  const rank = { 我: 1, 好: 2, 很: 3, 鼹鼠: 50000 };
  const s = (id, ...tokens) => ({ id, tokens, english: "x" });
  const kept = pruneBank(
    [
      s(1, "我", "很", "好", "。"),
      s(2, "我", "好", "。"),
      s(3, "我", "很", "很", "好", "。"),
      s(4, "鼹鼠", "很", "好"),
    ],
    (w) => rank[w],
    1,
  );
  // The shortest common-word sentence covers 我/好, 很 still needs one,
  // the rare word keeps its only sentence; the redundant long one goes.
  assert.deepEqual(kept.map((x) => x.id).sort(), [1, 2, 4]);
});

test("shipped bank honours the data contract", () => {
  const bank = JSON.parse(
    readFileSync(new URL("../public/sentences.json", import.meta.url), "utf8"),
  );
  assert.match(bank.source, /tatoeba/i);
  assert.match(bank.license, /CC BY/);
  assert.ok(bank.sentences.length > 30000, `only ${bank.sentences.length} sentences`);
  const ids = new Set();
  const words = new Set();
  for (const [id, joined, english] of bank.sentences) {
    assert.ok(Number.isInteger(id) && !ids.has(id), `bad or repeated id ${id}`);
    ids.add(id);
    assert.ok(english && typeof english === "string", `no English for ${id}`);
    const tokens = joined.split(" ");
    assert.ok(tokens.every(Boolean), `empty token in ${id}`);
    assert.ok(isCleanSentence(tokens.join("")), `unclean sentence ${id}: ${joined}`);
    for (const t of tokens) if (isCjkToken(t)) words.add(t);
  }
  for (const w of ["电话", "朋友", "喜欢", "打电话"])
    assert.ok(words.has(w), `no sentence for ${w}`);
});

let failed = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.error(`✗ ${name}`);
    console.error(err.message);
  }
}
console.log(`\n${tests.length - failed} tests passed.`);
if (failed > 0) process.exit(1);
