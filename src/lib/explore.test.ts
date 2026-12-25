import { describe, expect, it } from "vitest";
import { buildComponentIndex, charToSavedWords, connectionsOf, wordsUsing } from "./explore";
import type { Char } from "./types";

const comp = (char: string) => ({ char, type: "sound", pinyin: "", definition: "", hint: "" });
const CHARS = {
  请: { components: [comp("讠"), comp("青")] },
  情: { components: [comp("忄"), comp("青")] },
  好: { components: [comp("女"), comp("子")] },
  青: { components: [] },
} as unknown as Record<string, Char>;

describe("buildComponentIndex", () => {
  it("maps a component to every character built with it", () => {
    const idx = buildComponentIndex(CHARS);
    expect(idx.get("青")?.sort()).toEqual(["情", "请"]);
    expect(idx.get("女")).toEqual(["好"]);
    expect(idx.get("请")).toBeUndefined();
  });
});

describe("charToSavedWords", () => {
  it("maps each distinct char to the saved words using it", () => {
    const m = charToSavedWords(["你好", "好人", "人人"]);
    expect(m.get("好")).toEqual(["你好", "好人"]);
    expect(m.get("人")).toEqual(["好人", "人人"]); // 人人 counted once
  });
});

describe("wordsUsing", () => {
  it("lists direct hits first, then words via built-with chars, deduped", () => {
    const saved = charToSavedWords(["青天", "请假", "事情"]);
    const idx = buildComponentIndex(CHARS);
    expect(wordsUsing("青", saved, idx)).toEqual(["青天", "请假", "事情"]);
  });
});

describe("connectionsOf", () => {
  it("lists my words that hold the key inside another character", () => {
    expect(connectionsOf("青", ["青天", "请假", "中国"], CHARS).mine).toEqual(["请假"]);
  });
  it("puts built-with characters from my words first", () => {
    expect(connectionsOf("青", ["事情"], CHARS).builtWith).toEqual(["情", "请"]);
  });
  it("finds nothing for a character nothing uses", () => {
    expect(connectionsOf("国", ["中国"], CHARS)).toEqual({ mine: [], builtWith: [] });
  });
});
