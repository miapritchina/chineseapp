import { describe, expect, it } from "vitest";
import { mergeWithCloud } from "./cloudMerge";

const m = (o: Record<string, string>) => new Map(Object.entries(o));
const merge = (
  local: Record<string, string>,
  remote: Record<string, string>,
  base: Record<string, string> | null,
  skip?: string[],
) => {
  const out = mergeWithCloud({
    local: m(local),
    remote: m(remote),
    base: base && m(base),
    same: (a, b) => a === b,
    pick: (l, r) => (l === "learned" ? l : r),
    skip: skip && new Set(skip),
  });
  return { ...out, merged: Object.fromEntries(out.merged) };
};

describe("mergeWithCloud", () => {
  it("first sync joins both sides and uploads what the cloud lacks", () => {
    expect(merge({ 好: "saved" }, { 水: "saved" }, null)).toEqual({
      merged: { 好: "saved", 水: "saved" },
      upload: ["好"],
      remove: [],
    });
  });

  it("a word removed on another device goes, and is not uploaded again", () => {
    expect(merge({ 好: "saved" }, {}, { 好: "saved" })).toEqual({
      merged: {},
      upload: [],
      remove: [],
    });
  });

  it("a word removed here while offline is removed from the cloud", () => {
    expect(merge({}, { 好: "saved" }, { 好: "saved" })).toEqual({
      merged: {},
      upload: [],
      remove: ["好"],
    });
  });

  it("a change made while offline is sent; a change made elsewhere is taken", () => {
    expect(
      merge(
        { 好: "learned", 水: "saved" },
        { 好: "saved", 水: "learned" },
        { 好: "saved", 水: "saved" },
      ),
    ).toEqual({ merged: { 好: "learned", 水: "learned" }, upload: ["好"], remove: [] });
  });

  it("a change beats a removal on the other side", () => {
    expect(merge({ 好: "learned" }, {}, { 好: "saved" }).upload).toEqual(["好"]);
    expect(merge({}, { 好: "learned" }, { 好: "saved" })).toEqual({
      merged: { 好: "learned" },
      upload: [],
      remove: [],
    });
  });

  it("changed on both sides: the rule picks", () => {
    expect(merge({ 好: "learned" }, { 好: "saved" }, null)).toMatchObject({
      merged: { 好: "learned" },
      upload: ["好"],
    });
  });

  it("leaves rows alone that were written while the cloud was read", () => {
    expect(merge({ 好: "saved" }, { 水: "saved" }, { 水: "saved" }, ["好", "水"])).toEqual({
      merged: { 好: "saved" },
      upload: [],
      remove: [],
    });
  });
});
