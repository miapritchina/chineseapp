import { describe, expect, it } from "vitest";
import {
  buildContextRound,
  coverage,
  makeKnown,
  parseSentenceBank,
  pickSentence,
  sentenceText,
  tokenPinyin,
} from "./sentences";

const bank = parseSentenceBank({
  sentences: [
    [1, "接 电话 。", "Answer the phone."],
    [2, "他 半夜 打 了 个 电话 给 我 。", "He rang me at midnight."],
    [3, "谁 发明 了 电话 ？", "Who invented the telephone?"],
    [4, "我 在 银行 工作 。", "I work in a bank."],
    [5, "我 的 朋友 在 银行 工作 。", "My friend works in a bank."],
    [6, "我 明天 给 你 打电话 。", "I'll call you tomorrow."],
  ],
});

describe("parseSentenceBank", () => {
  it("indexes whole-word tokens only", () => {
    expect(bank.byWord.get("电话")).toEqual([0, 1, 2]);
    expect(bank.byWord.get("打电话")).toEqual([5]);
    expect(bank.byWord.has("。")).toBe(false);
    expect(sentenceText(bank.sentences[0])).toBe("接电话。");
  });
});

describe("makeKnown", () => {
  it("knows saved words and words spelled from their characters", () => {
    const isKnown = makeKnown(["电话", "朋友"]);
    expect(isKnown("电话")).toBe(true);
    expect(isKnown("话")).toBe(true);
    expect(isKnown("友朋")).toBe(true);
    expect(isKnown("银行")).toBe(false);
  });
});

describe("coverage", () => {
  it("is the known share of the other words", () => {
    const isKnown = makeKnown(["我", "在", "工作"]);
    expect(coverage(bank.sentences[3], "银行", isKnown)).toBe(1);
    expect(coverage(bank.sentences[4], "银行", isKnown)).toBe(3 / 5);
  });
});

describe("pickSentence", () => {
  it("prefers the sentence built from known words", () => {
    const isKnown = makeKnown(["谁", "发明", "了"]);
    expect(pickSentence(bank, "电话", isKnown, () => 0)?.id).toBe(3);
  });
  it("leaves a two-word sentence as the last resort", () => {
    const isKnown = makeKnown(["接"]);
    expect(pickSentence(bank, "电话", isKnown, () => 0)?.id).not.toBe(1);
    expect(pickSentence(bank, "接", isKnown, () => 0)?.id).toBe(1);
  });
  it("skips sentences already used and reports none left", () => {
    const isKnown = makeKnown([]);
    expect(pickSentence(bank, "打电话", isKnown, () => 0, new Set([6]))).toBeNull();
    expect(pickSentence(bank, "苹果", isKnown)).toBeNull();
  });
});

describe("buildContextRound", () => {
  const isKnown = makeKnown(["我", "在", "工作"]);
  it("deals a card per pool word that has a sentence, each sentence once", () => {
    const cards = buildContextRound(bank, ["银行", "苹果", "朋友"], isKnown, new Set(), () => 0);
    expect(cards.map((c) => c.word).sort()).toEqual(["朋友", "银行"]);
    expect(new Set(cards.map((c) => c.sentence.id)).size).toBe(cards.length);
  });
  it("skips words already played and caps the round", () => {
    expect(buildContextRound(bank, ["银行", "朋友"], isKnown, new Set(["银行"]))).toHaveLength(1);
    expect(
      buildContextRound(bank, ["银行", "朋友", "电话"], isKnown, new Set(), () => 0, 2),
    ).toHaveLength(2);
  });
});

describe("tokenPinyin", () => {
  it("reads common one-character words as they sound in a sentence", () => {
    expect(tokenPinyin("了", "liǎo")).toBe("le");
    expect(tokenPinyin("还", "huán")).toBe("hái");
  });
  it("keeps the dictionary reading for everything else", () => {
    expect(tokenPinyin("电话", "diàn huà")).toBe("diàn huà");
    expect(tokenPinyin("了解", "liǎo jiě")).toBe("liǎo jiě");
  });
});
