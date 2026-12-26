import { problemChars, problemWords, type FocusRow } from "./focus";
import { isDue } from "./fsrs";
import { cardId, type Cards, type ReviewCard } from "./reviewCards";
import type { Facet } from "./types";

// What the review cards say about the user's words: input for the word
// decks, the weakest-first order and Practice's list of drills.

const row = (c: ReviewCard): FocusRow => ({
  reps: c.card.reps ?? 0,
  lapses: c.card.lapses ?? 0,
  stability: c.card.stability ?? 0,
});

const wordCard = (cards: Cards, word: string, facet: Facet) =>
  cards.get(cardId(word, "word", facet));

// Days a word is likely to be remembered: the weaker of its meaning and
// sound, 0 when never reviewed.
export function wordStrengths(words: string[], cards: Cards): Map<string, number> {
  const stability = (word: string, facet: Facet) =>
    wordCard(cards, word, facet)?.card.stability ?? 0;
  return new Map(
    words.map((w) => [
      w,
      Math.min(stability(w, "meaningRecognition"), stability(w, "soundRecognition")),
    ]),
  );
}

// null = never reviewed.
export function meaningStability(word: string, cards: Cards): number | null {
  const card = wordCard(cards, word, "meaningRecognition")?.card;
  return card?.reps ? (card.stability ?? 0) : null;
}

// Words with a card due now. Tracing belongs to a character, not a word:
// Sift can't clear it, so it doesn't count (v140).
export function wordsDue(cards: Cards): Set<string> {
  const now = new Date();
  const due = [...cards.values()].filter((c) => c.itemKind === "word" && isDue(c.card, now));
  return new Set(due.map((c) => c.itemKey));
}

const WORD_FACETS: Facet[] = [
  "meaningRecognition",
  "soundRecognition",
  "reverseRecognition",
  "clozeChar",
];

// What keeps slipping: saved words, then characters missed inside words
// (v136), each worst first.
export function problemItems(words: string[], cards: Cards): string[] {
  const saved = new Set(words);
  const slipping = problemWords(words, (w) =>
    WORD_FACETS.flatMap((facet) => {
      const card = wordCard(cards, w, facet);
      return card ? [row(card)] : [];
    }),
  );
  const chars = new Map<string, FocusRow[]>();
  for (const c of cards.values()) {
    const isRecognition = c.facet === "meaningRecognition" || c.facet === "soundRecognition";
    if (c.itemKind !== "char" || !isRecognition || saved.has(c.itemKey)) continue;
    chars.set(c.itemKey, [...(chars.get(c.itemKey) ?? []), row(c)]);
  }
  return [...slipping, ...problemChars([...chars.keys()], (c) => chars.get(c)!)];
}

// Cards each drill could show now. Characters the user never saved carry
// partial credit only; no drill shows them.
export function drillCounts(
  dueCards: ReviewCard[],
  clusterCount: number,
  saved: Set<string>,
): Record<string, number> {
  const counts: Record<string, number> = { clusterRecall: clusterCount };
  for (const c of dueCards) {
    const isRecognition = c.facet === "meaningRecognition" || c.facet === "soundRecognition";
    if (isRecognition && c.itemKind !== "word" && !saved.has(c.itemKey)) continue;
    const drill = isRecognition ? "meaningRecognition" : c.facet;
    counts[drill] = (counts[drill] ?? 0) + 1;
  }
  return counts;
}
