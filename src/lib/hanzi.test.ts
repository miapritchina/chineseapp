import { describe, expect, it } from "vitest";
import { COLUMN, fitLines, fitSize, pinyinSize } from "./hanzi";

describe("fitSize", () => {
  it("fills the column without passing the maximum", () => {
    expect(fitSize("云", 218)).toBe(218);
    expect(fitSize("图书馆", 218)).toBe(Math.floor(COLUMN / 3));
  });
});

describe("fitLines", () => {
  it("keeps the maximum when everything fits", () => {
    expect(fitLines(["我", "听"], 84, 3)).toBe(84);
  });

  it("shrinks a long sentence until it takes the lines it may", () => {
    const words = ["我们", "明天", "上午", "一起", "去", "图书馆", "学习", "中文。"];
    const three = fitLines(words, 112, 3);
    expect(three).toBeLessThan(112);
    expect(fitLines(words, 112, 5)).toBeGreaterThan(three);
  });

  it("never lets one word run past the column", () => {
    const size = fitLines(["中华人民共和国"], 112, 3);
    expect(size * 7).toBeLessThanOrEqual(COLUMN);
  });
});

describe("pinyinSize", () => {
  it("grows with the character, within readable limits", () => {
    expect(pinyinSize(20)).toBe(19);
    expect(pinyinSize(84)).toBeGreaterThan(pinyinSize(50));
    expect(pinyinSize(400)).toBe(34);
  });
});
