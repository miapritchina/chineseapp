// Pure helpers for what a character page links to. No React, no IO.

import type { Char } from "./types";

// Reverse component index: component char → every character built
// with it, per data-chars decompositions (~10k rows, linear).
export function buildComponentIndex(chars: Record<string, Char>): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const [c, data] of Object.entries(chars)) {
    for (const piece of data.components ?? []) {
      if (!piece.char || piece.char === c) continue;
      const arr = out.get(piece.char);
      if (arr) {
        if (!arr.includes(c)) arr.push(c);
      } else {
        out.set(piece.char, [c]);
      }
    }
  }
  return out;
}

// char → saved words containing it (a word maps from each of its
// distinct characters).
export function charToSavedWords(savedWords: string[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const w of savedWords) {
    for (const c of new Set(w)) {
      const arr = out.get(c);
      if (arr) arr.push(w);
      else out.set(c, [w]);
    }
  }
  return out;
}

// My saved words connected to a char/component: words containing it
// directly, plus words containing any character BUILT WITH it (请假
// connects to 青 through 请). Direct hits first, insertion order
// otherwise.
export function wordsUsing(
  key: string,
  charWords: Map<string, string[]>,
  componentIndex?: Map<string, string[]>,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const w of charWords.get(key) ?? []) {
    if (!seen.has(w)) {
      seen.add(w);
      out.push(w);
    }
  }
  for (const built of componentIndex?.get(key) ?? []) {
    for (const w of charWords.get(built) ?? []) {
      if (!seen.has(w)) {
        seen.add(w);
        out.push(w);
      }
    }
  }
  return out;
}

const indexes = new WeakMap<Record<string, Char>, Map<string, string[]>>();

export function componentIndexOf(chars: Record<string, Char>): Map<string, string[]> {
  let index = indexes.get(chars);
  if (!index) indexes.set(chars, (index = buildComponentIndex(chars)));
  return index;
}

export interface Connections {
  // Saved words that reach the key only through a character built with it.
  mine: string[];
  // Characters built with the key, the ones in saved words first.
  builtWith: string[];
}

export function connectionsOf(
  key: string,
  savedWords: string[],
  chars: Record<string, Char>,
): Connections {
  const index = componentIndexOf(chars);
  const charWords = charToSavedWords(savedWords);
  const used = (c: string) => charWords.get(c)?.length ?? 0;
  return {
    mine: wordsUsing(key, charWords, index).filter((w) => !w.includes(key)),
    builtWith: [...(index.get(key) ?? [])].sort((a, b) => used(b) - used(a)),
  };
}
