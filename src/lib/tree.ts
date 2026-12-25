import type { Char, Component, Role } from "./types";
import { cleanEtymologyNotes } from "./etymology";
import { firstReading } from "./speech";
import { tidyGloss } from "./gloss";

// A piece of a character that is not a character itself.
const CHARACTERLESS = "◎";
const MAX_DEPTH = 5;
// Layout units each level needs, and what the page has room for.
const LEVEL_WIDTH = [100, 80, 64, 60];
const TREE_WIDTH = 377;
// Below this the characters get too small to share a line.
const MIN_SCALE = 0.72;
// A longer origin note reads better under the tree than inside it.
const SHORT_NOTE = 44;

export interface TreeNode {
  char: string;
  role: Role | null;
  pinyin: string;
  gloss: string;
  note: string;
  children: TreeNode[];
}

const firstGloss = (s: string) => tidyGloss(s.split(";")[0] ?? "").replace(/^\((.*)\)$/, "$1");

export function buildTree(
  char: string,
  chars: Record<string, Char>,
  piece?: Component,
  above: string[] = [],
): TreeNode {
  const data = chars[char];
  const deeper = !!data?.hasEtymology && above.length < MAX_DEPTH;
  const path = [...above, char];
  return {
    char,
    role: piece?.type ?? null,
    pinyin: firstReading(piece?.pinyin || data?.pinyin || ""),
    gloss: firstGloss(piece?.definition || data?.definitions?.[0] || ""),
    note: piece?.hint || cleanEtymologyNotes(data?.notes).replace(/^Origin unclear\.$/, ""),
    children: deeper
      ? data.components
          .filter((c) => c.char && c.char !== CHARACTERLESS && !path.includes(c.char))
          .map((c) => buildTree(c.char, chars, c, path))
      : [],
  };
}

export function treeWidth(node: TreeNode, depth = 0): number {
  const own = LEVEL_WIDTH[Math.min(depth, LEVEL_WIDTH.length - 1)];
  return Math.max(
    own,
    node.children.reduce((sum, c) => sum + treeWidth(c, depth + 1), 0),
  );
}

export interface TreeLayout {
  // One tree under the other when they don't fit side by side.
  stacked: boolean;
  scale: number;
}

export function layoutTrees(roots: TreeNode[]): TreeLayout {
  const widths = roots.map((r) => treeWidth(r));
  const together = TREE_WIDTH / widths.reduce((a, b) => a + b, 0);
  if (together >= MIN_SCALE) return { stacked: false, scale: Math.min(1, together) };
  return { stacked: true, scale: Math.min(1, TREE_WIDTH / Math.max(...widths)) };
}

export const noteFitsInTree = (node: TreeNode) =>
  node.children.length === 0 && node.note.length <= SHORT_NOTE;

// Notes too long for the tree, one per character.
export function longNotes(roots: TreeNode[]): TreeNode[] {
  const out = new Map<string, TreeNode>();
  const visit = (n: TreeNode) => {
    if (n.note && !noteFitsInTree(n) && !out.has(n.char)) out.set(n.char, n);
    n.children.forEach(visit);
  };
  roots.forEach(visit);
  return [...out.values()];
}
