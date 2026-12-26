import { describe, expect, it } from "vitest";
import {
  asWordList,
  decodeWords,
  encodeWords,
  looksLikeShareToken,
  makeShareToken,
  shareUrl,
} from "./share";

const WORDS = ["你好", "老师", "中文", "学习", "好"];

// The encoder links had before v88.
function encodeLegacy(words: string[]): string {
  const bytes = new window.TextEncoder().encode(JSON.stringify(words));
  return window
    .btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

describe("inline share links", () => {
  it("carry the words through a URL", () => {
    const url = new URL(shareUrl(encodeWords(WORDS)));
    expect(decodeWords(url.searchParams.get("share")!)).toEqual(WORDS);
  });

  it("are far shorter than the old format, which still opens", () => {
    const many = Array.from({ length: 400 }, (_, i) => `词${i % 97}${i % 13}`);
    expect(encodeWords(many).length).toBeLessThan(encodeLegacy(many).length * 0.6);
    expect(decodeWords(encodeLegacy(WORDS))).toEqual(WORDS);
  });

  it("broken ones give null, never an error", () => {
    for (const bad of ["not a token $$$  ", "", "@@@@", encodeWords(["好"]).slice(2)]) {
      expect(decodeWords(bad)).toBeNull();
    }
    expect(decodeWords(encodeWords([]))).toBeNull();
  });
});

describe("asWordList", () => {
  it("lets only Chinese words into someone's list, each once", () => {
    const long = "好".repeat(33);
    expect(asWordList(["好", "", "abc", 5, null, long, "卡拉OK", "好"])).toEqual(["好", "卡拉OK"]);
    expect(asWordList({ saved: ["好"] })).toBeNull();
  });

  it("caps the number of words", () => {
    const many = Array.from({ length: 6000 }, (_, i) => `词${i}`);
    expect(asWordList(many)).toHaveLength(5000);
  });
});

describe("share tokens", () => {
  it("are 12 unambiguous characters, told apart from inline words", () => {
    const tokens = Array.from({ length: 500 }, makeShareToken);
    expect(new Set(tokens).size).toBe(500);
    for (const t of tokens) {
      expect(t).toMatch(/^[a-km-np-z2-9]{12}$/);
      expect(looksLikeShareToken(t)).toBe(true);
    }
    for (const no of ["ABCdefghijk2", "abcdefghijk", "abc-efghij2$", "", encodeWords(WORDS)]) {
      expect(looksLikeShareToken(no)).toBe(false);
    }
  });
});
