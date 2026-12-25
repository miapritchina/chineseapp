import { beforeEach, describe, expect, it } from "vitest";
import { loadFontId, saveFontId } from "./fonts";

beforeEach(() => localStorage.clear());

describe("typeface choice", () => {
  it("is WenKai until one is picked", () => {
    expect(loadFontId()).toBe("wenkai");
    saveFontId("system");
    expect(loadFontId()).toBe("system");
  });

  it("carries over a face picked before v174, but not the old default", () => {
    localStorage.setItem("chinese.hanziFont", "ming");
    expect(loadFontId()).toBe("ming");
    localStorage.setItem("chinese.hanziFont", "system");
    expect(loadFontId()).toBe("wenkai");
  });
});
