import { describe, expect, it } from "vitest";
import { HASH, PARENT, isComponentsHash, pageFromHash, type Page } from "./routes";

describe("routes", () => {
  it("every page's hash leads back to it", () => {
    for (const page of Object.keys(HASH) as Page[]) expect(pageFromHash(HASH[page])).toBe(page);
  });

  it("word pages and unknown addresses sit on Words", () => {
    for (const hash of ["", "#/w/电影", "#/c/电", "#/nowhere"]) {
      expect(pageFromHash(hash)).toBe("words");
    }
  });

  it("the old Explore address opens the Components half", () => {
    expect(pageFromHash("#/explore")).toBe("words");
    expect(isComponentsHash("#/explore")).toBe(true);
    expect(isComponentsHash("#/")).toBe(false);
  });

  it("only the three tabs have no page above them", () => {
    const tabs = (Object.keys(HASH) as Page[]).filter((p) => !PARENT[p]);
    expect(tabs).toEqual(["words", "practice", "read"]);
  });
});
