import { beforeEach, describe, expect, it } from "vitest";
import { claimCache } from "./cacheOwner";

beforeEach(() => localStorage.clear());

describe("claimCache", () => {
  it("words saved before the first sign-in join the account", () => {
    localStorage.setItem("chinese.saves.v3", "mine");
    expect(claimCache("a")).toBe(false);
    expect(localStorage.getItem("chinese.saves.v3")).toBe("mine");
    expect(claimCache("a")).toBe(false);
  });

  it("another account starts clean, display settings stay", () => {
    claimCache("a");
    localStorage.setItem("chinese.saves.v3", "a's words");
    localStorage.setItem("chinese.fsrs.v1", "a's progress");
    localStorage.setItem("chinese.typeface", "kai");
    expect(claimCache("b")).toBe(true);
    expect(localStorage.getItem("chinese.saves.v3")).toBeNull();
    expect(localStorage.getItem("chinese.fsrs.v1")).toBeNull();
    expect(localStorage.getItem("chinese.typeface")).toBe("kai");
    expect(claimCache("b")).toBe(false);
  });
});
