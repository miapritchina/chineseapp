import { describe, expect, it } from "vitest";
import { buildTree, layoutTrees, longNotes, noteFitsInTree } from "./tree";
import type { Char } from "./types";

const piece = (char: string, type: string, hint = "") => ({
  char,
  type,
  pinyin: "",
  definition: "",
  hint,
});
const char = (c: string, pinyin: string, def: string, components: unknown[] = [], notes = "") => ({
  char: c,
  pinyin,
  definitions: [def],
  notes,
  hasEtymology: true,
  components,
});
const LONG = "Pictograph of a tall building, which later came to mean a capital city.";
const CHARS = {
  影: char("影", "yǐng", "picture; image", [piece("景", "sound"), piece("彡", "meaning")]),
  景: char("景", "jǐng", "bright", [piece("日", "meaning"), piece("京", "sound")]),
  京: char("京", "jīng", "capital", [piece("◎", "iconic"), piece("京", "iconic")], LONG),
  日: char("日", "rì", "sun", [], "Pictograph of the sun."),
  彡: char("彡", "shān", "hair"),
} as unknown as Record<string, Char>;

describe("buildTree", () => {
  const tree = buildTree("影", CHARS);

  it("goes down to the last piece, each with its reading and meaning", () => {
    expect(tree.children.map((c) => c.char)).toEqual(["景", "彡"]);
    expect(tree.children[0].children.map((c) => c.char)).toEqual(["日", "京"]);
    expect(tree.children[0]).toMatchObject({ role: "sound", pinyin: "jǐng", gloss: "bright" });
  });

  it("leaves out nameless pieces and a character inside itself", () => {
    expect(tree.children[0].children[1].children).toEqual([]);
  });

  it("keeps short notes in the tree and lists long ones once", () => {
    expect(noteFitsInTree(tree.children[0].children[0])).toBe(true);
    expect(longNotes([tree, tree]).map((n) => n.char)).toEqual(["京"]);
  });
});

describe("layoutTrees", () => {
  it("stands trees side by side while they fit, then stacks them", () => {
    const small = buildTree("日", CHARS);
    const wide = buildTree("影", CHARS);
    expect(layoutTrees([small, small])).toEqual({ stacked: false, scale: 1 });
    expect(layoutTrees([wide, wide, wide]).stacked).toBe(true);
  });
});
