// Tests for the sentence-bank rules (scripts/sentence-rules.mjs) and
// the data contract of the shipped public/sentences.json.
// Run with: node scripts/test-sentence-rules.mjs (or npm test).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MAX_HANZI,
  easierBy,
  isCjkToken,
  isCleanSentence,
  isUnsavory,
  minePairs,
  normalizeSentence,
  pairsIn,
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

test("pruneBank never drops a must-keep sentence", () => {
  const s = (id, ...tokens) => ({ id, tokens, english: "x" });
  const all = [s(1, "我", "好"), s(2, "我", "好", "我"), s(3, "我", "好", "。")];
  const kept = pruneBank(all, () => 1, 1, new Set([3]));
  assert.deepEqual(kept.map((x) => x.id).sort(), [1, 3]);
});

test("isUnsavory flags adult content by whole word only", () => {
  assert.ok(isUnsavory("She stripped and made money."));
  assert.ok(!isUnsavory("He lives in Essex."));
  assert.ok(!isUnsavory("Answer the phone."));
});

// A toy lexicon: 打 接 洗 are verbs, 电话 衣服 办公室 nouns.
const VERBS = new Set(["打", "接", "洗", "有", "办"]);
const NOUNS = new Set(["电话", "衣服", "公室"]);
const WORDS = new Set([...VERBS, ...NOUNS, "打电话", "办公室"]);
const pos = {
  isVerb: (w) => VERBS.has(w),
  isNoun: (w) => NOUNS.has(w),
  isWord: (w) => WORDS.has(w),
};

test("pairsIn finds neighbours, pairs across gap words, and fused words", () => {
  const find = (...tokens) => pairsIn(tokens, pos.isVerb, pos.isNoun, pos.isWord);
  assert.deepEqual(find("他", "接", "电话"), [["接", "电话", false]]);
  assert.deepEqual(find("他", "打", "了", "个", "电话"), [["打", "电话", false]]);
  assert.deepEqual(find("我", "打电话"), [["打", "电话", true]]);
  // Three words between is too far; a non-gap word breaks the pair.
  assert.deepEqual(find("打", "了", "一", "个", "电话"), []);
  assert.deepEqual(find("接", "他", "电话"), []);
});

const corpus = (lines) =>
  lines.map((line, i) => ({ id: i + 1, tokens: line.split(" "), english: "x" }));
const mine = (sentences, extra = {}) =>
  minePairs(sentences, {
    ...pos,
    isMeasureOf: () => false,
    sameMeaning: (a, b) => a === b,
    easier: easierBy(() => 1),
    ...extra,
  });
// Filler sentences keep the verbs from looking common, so the toy
// pairs clear the mutual-information bar.
const noise = Array.from({ length: 60 }, () => "我 很 好");

test("minePairs keeps recurring pairs and drops rare ones", () => {
  const found = mine(
    corpus([
      "他 接 电话",
      "我 接 电话 了",
      "你 接 了 电话",
      "我 打电话",
      "你 打电话 吧",
      "他 打 了 电话",
      "我 洗 电话",
      ...noise,
    ]),
  );
  assert.equal(found.length, 1);
  assert.equal(found[0].base, "电话");
  assert.deepEqual(found[0].partners.map((p) => p.partner).sort(), ["打", "接"]);
});

test("minePairs wants a fused word seen apart too (办公室 is no pair)", () => {
  const found = mine(corpus(["我 在 办公室", "他 去 办公室", "办公室 很 大", ...noise]));
  assert.deepEqual(found, []);
});

test("minePairs skips stop verbs and the noun's own measure word", () => {
  const lines = [
    "我 有 电话",
    "他 有 电话",
    "你 有 电话",
    "他 接 电话",
    "我 接 电话",
    "你 接 电话",
  ];
  assert.deepEqual(
    mine(corpus([...lines, ...noise]))[0].partners.map((p) => p.partner),
    ["接"],
  );
  assert.deepEqual(mine(corpus([...lines, ...noise]), { isMeasureOf: (p) => p === "接" }), []);
});

test("minePairs shows a partner only in sentences free of its rivals", () => {
  const found = mine(
    corpus([
      "他 接 电话",
      "我 接 电话",
      "你 接 电话 再 打 电话",
      "他 打 电话",
      "我 打 电话",
      "你 打 电话 吧",
      ...noise,
    ]),
  );
  assert.equal(found[0].partners.length, 2);
  for (const p of found[0].partners) {
    for (const s of p.examples) assert.ok(!(s.tokens.includes("接") && s.tokens.includes("打")));
  }
});

test("minePairs groups same-meaning verbs and offers unseen verbs as fillers", () => {
  const found = mine(
    corpus([
      "他 接 电话",
      "我 接 电话",
      "你 接 电话",
      "他 打 电话",
      "我 打 电话",
      "你 打 电话",
      "他 洗 衣服",
      "我 洗 衣服",
      "你 洗 衣服",
      ...noise,
    ]),
    { sameMeaning: (a, b) => a === b || (a !== "洗" && b !== "洗") },
  );
  const phone = found.find((b) => b.base === "电话");
  assert.equal(new Set(phone.partners.map((p) => p.group)).size, 1);
  assert.deepEqual(phone.fillers, ["洗"]);
  assert.deepEqual(found.find((b) => b.base === "衣服").fillers.sort(), ["打", "接"]);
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

  assert.ok(bank.pairs.length > 150, `only ${bank.pairs.length} nouns with partners`);
  for (const [base, fillers, partners] of bank.pairs) {
    assert.ok(partners.length > 0, `${base} has no partners`);
    const names = partners.map((p) => p[0]);
    assert.equal(new Set(names).size, names.length, `${base} repeats a partner`);
    assert.ok(!fillers.some((f) => names.includes(f)), `${base}: a filler is also a partner`);
    for (const [partner, group, examples] of partners) {
      assert.ok(Number.isInteger(group), `${partner}${base}: bad group`);
      assert.ok(examples.length > 0, `${partner}${base}: no example`);
      for (const i of examples) {
        assert.ok(bank.sentences[i], `${partner}${base}: example ${i} is not in the bank`);
      }
    }
  }
  const phone = bank.pairs.find((p) => p[0] === "电话");
  for (const v of ["打", "接"])
    assert.ok(
      phone[2].some((p) => p[0] === v),
      `电话 lacks ${v}`,
    );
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
