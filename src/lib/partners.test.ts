import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeKnown, parseSentenceBank, type RawSentenceBank } from "./sentences";
import {
  PARTNER_OPTIONS,
  buildPartnerRound,
  findPartner,
  partnerBases,
  partnerOptions,
} from "./partners";

const bank = parseSentenceBank({
  sentences: [
    [1, "接 电话 。", "Answer the phone."],
    [2, "他 半夜 打 了 个 电话 给 我 。", "He rang me at midnight."],
    [3, "我 明天 给 你 打电话 。", "I'll call you tomorrow."],
    [4, "我 会 给 你 回 电话 的 。", "I'll call you back."],
    [5, "她 在 洗 衣服 。", "She is washing clothes."],
    [6, "请 说 英语 。", "Please speak English."],
    [7, "他 会 讲 英语 。", "He can speak English."],
  ],
  pairs: [
    [
      "电话",
      ["吃", "喝"],
      [
        ["打", 0, [1, 2]],
        ["接", 1, [0]],
        ["回", 2, [3]],
      ],
    ],
    ["衣服", ["吃", "喝", "打", "说"], [["洗", 0, [4]]]],
    [
      "英语",
      ["吃", "喝", "打"],
      [
        ["说", 0, [5]],
        ["讲", 0, [6]],
      ],
    ],
  ],
});
const first = () => 0;

describe("findPartner", () => {
  it("finds the verb next to its noun, across gap words, or fused with it", () => {
    expect(findPartner(["接", "电话", "。"], "接", "电话")).toEqual({
      index: 0,
      fused: false,
      baseIndex: 1,
    });
    expect(findPartner(bank.sentences[1].tokens, "打", "电话")).toEqual({
      index: 2,
      fused: false,
      baseIndex: 5,
    });
    expect(findPartner(bank.sentences[2].tokens, "打", "电话")).toEqual({
      index: 4,
      fused: true,
      baseIndex: 4,
    });
  });
  it("returns null when the pair is not there", () => {
    expect(findPartner(["接", "他", "的", "电话"], "接", "电话")).toBeNull();
    expect(findPartner(["打", "电话"], "接", "电话")).toBeNull();
  });
});

describe("partnerOptions", () => {
  const set = (base: string) => bank.partners.get(base)!;
  it("offers the noun's other partners first, then fillers, four in all", () => {
    const options = partnerOptions(bank, "电话", set("电话").partners[1], first);
    expect(options).toHaveLength(PARTNER_OPTIONS);
    expect(options).toEqual(expect.arrayContaining(["接", "打", "回"]));
    expect(new Set(options).size).toBe(options.length);
  });
  it("never offers a verb that means the same as the answer", () => {
    const options = partnerOptions(bank, "英语", set("英语").partners[0], first);
    expect(options).toContain("说");
    expect(options).not.toContain("讲");
  });
  it("fills a lone partner's set with fillers", () => {
    expect(partnerOptions(bank, "衣服", set("衣服").partners[0], first).sort()).toEqual(
      ["吃", "喝", "打", "洗"].sort(),
    );
  });
});

describe("partnerBases", () => {
  it("puts saved nouns first, including the noun inside a saved verb+noun word", () => {
    const isKnown = makeKnown(["衣服", "打电话"]);
    expect(partnerBases(bank, ["衣服", "打电话"], isKnown)).toEqual(["衣服", "电话"]);
  });
  it("adds nouns the user can read from known characters", () => {
    const isKnown = makeKnown(["英国", "语言"]);
    expect(partnerBases(bank, ["英国", "语言"], isKnown)).toEqual(["英语"]);
  });
});

describe("buildPartnerRound", () => {
  const isKnown = makeKnown(["电话", "衣服"]);
  it("deals cards whose gap sits where the verb is, each sentence once", () => {
    const cards = buildPartnerRound(bank, ["电话", "衣服"], isKnown, new Set(), first);
    expect(cards.length).toBeGreaterThan(1);
    expect(new Set(cards.map((c) => c.sentence.id)).size).toBe(cards.length);
    for (const c of cards) {
      const { index, fused } = c.spot;
      expect(c.sentence.tokens[index]).toBe(fused ? c.partner + c.base : c.partner);
      expect(c.options).toContain(c.partner);
      expect(c.family).not.toContain(c.partner);
    }
  });
  it("skips pairs already played and honours the round size", () => {
    const played = new Set(["洗 衣服"]);
    const cards = buildPartnerRound(bank, ["衣服"], isKnown, played, first);
    expect(cards).toEqual([]);
    expect(buildPartnerRound(bank, ["电话", "衣服"], isKnown, new Set(), first, 1)).toHaveLength(1);
  });
});

describe("shipped partner data", () => {
  const shipped = parseSentenceBank(
    JSON.parse(readFileSync("public/sentences.json", "utf8")) as RawSentenceBank,
  );
  it("locates every partner in every one of its example sentences", () => {
    expect(shipped.partners.size).toBeGreaterThan(150);
    for (const { base, partners } of shipped.partners.values()) {
      for (const p of partners) {
        for (const i of p.examples) {
          const tokens = shipped.sentences[i].tokens;
          expect(
            findPartner(tokens, p.partner, base),
            `${p.partner}${base} in #${i}`,
          ).not.toBeNull();
        }
      }
    }
  });
  it("can deal a round for 电话 with 打 and 接 as rivals", () => {
    const isKnown = makeKnown(["电话"]);
    const cards = buildPartnerRound(shipped, ["电话"], isKnown);
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) expect(c.options).toEqual(expect.arrayContaining(["打", "接"]));
  });
});
