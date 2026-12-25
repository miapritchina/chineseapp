import { describe, expect, it } from "vitest";
import { splitPinyin } from "./pinyin";

describe("splitPinyin", () => {
  it("uses the spaces when the reading has them", () => {
    expect(splitPinyin("diàn yǐng", ["diàn", "yǐng"])).toEqual(["diàn", "yǐng"]);
  });

  it("cuts a joined reading, keeping the word's own tones", () => {
    expect(splitPinyin("péngyou", ["péng", "yǒu"])).toEqual(["péng", "you"]);
    expect(splitPinyin("túshūguǎn", ["tú", "shū", "guǎn"])).toEqual(["tú", "shū", "guǎn"]);
  });

  it("follows the word where a character reads differently in it", () => {
    expect(splitPinyin("yínháng", ["yín", "xíng"])).toEqual(["yín", "háng"]);
    expect(splitPinyin("chángchéng", ["zhǎng", "chéng"])).toEqual(["cháng", "chéng"]);
  });

  it("drops the apostrophe", () => {
    expect(splitPinyin("nǚ'ér", ["nǚ", "ér"])).toEqual(["nǚ", "ér"]);
  });
});
