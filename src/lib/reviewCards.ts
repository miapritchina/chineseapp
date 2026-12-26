import { applyCascadeCredit, knownPartsStability, seedCard, type SerializedCard } from "./fsrs";
import type { Facet, ItemKind } from "./types";

// Pure rules over the review cards: which ones a set of saved words needs,
// how they change, how a device's copy meets the cloud's. useReview keeps
// them in state and in Supabase.

export interface ReviewCard {
  itemKey: string;
  itemKind: ItemKind;
  facet: Facet;
  card: SerializedCard;
  dueAt: number; // card.due as ms, for filtering
  lastReviewAt: number | null;
  // Kept on the device only.
  directReviews?: number;
  cascadeReviews?: number;
}

export type Cards = Map<string, ReviewCard>;

// A cascade-only card never moves further out than this.
export const CASCADE_CAP_DAYS = 7;
// A new word whose every character is at least this stable starts with one
// cascade credit instead of due now (v136).
const KNOWN_PARTS_MIN_STABILITY_DAYS = 7;

const WORD_FACETS: Facet[] = ["meaningRecognition", "soundRecognition", "reverseRecognition"];

// Drills that no longer exist; old rows may still be stored.
const RETIRED_FACETS = new Set<string>([
  "phoneticTap",
  "componentSound",
  "familyTransfer",
  "familySweep",
]);

export function cardId(itemKey: string, itemKind: ItemKind, facet: Facet): string {
  return `${itemKind}|${facet}|${itemKey}`;
}

export const idOf = (c: ReviewCard) => cardId(c.itemKey, c.itemKind, c.facet);

// Stored rows as the app uses them now: retired drills dropped, the single
// "recognition" card from before v66 read as meaning.
export function toCards(rows: Iterable<ReviewCard>): Cards {
  const out: Cards = new Map();
  for (const row of rows) {
    const facet = row.facet as string;
    if (RETIRED_FACETS.has(facet)) continue;
    if (facet !== "recognition") out.set(idOf(row), row);
    else {
      const renamed = { ...row, facet: "meaningRecognition" as const };
      if (!out.has(idOf(renamed))) out.set(idOf(renamed), renamed);
    }
  }
  return out;
}

export function newCard(
  itemKey: string,
  itemKind: ItemKind,
  facet: Facet,
  card: SerializedCard = seedCard(),
): ReviewCard {
  return {
    itemKey,
    itemKind,
    facet,
    card,
    dueAt: new Date(card.due).getTime(),
    lastReviewAt: null,
    directReviews: 0,
    cascadeReviews: 0,
  };
}

// The row after an answer (`directReviews`) or a partial credit
// (`cascadeReviews`).
export function reviewed(
  row: ReviewCard,
  card: SerializedCard,
  count: "directReviews" | "cascadeReviews",
  now: Date,
): ReviewCard {
  return {
    ...row,
    card,
    dueAt: new Date(card.due).getTime(),
    lastReviewAt: now.getTime(),
    [count]: (row[count] ?? 0) + 1,
  };
}

// Cascade credit for one character, seeding its card when it has none.
export function creditChar(cards: Cards, char: string, now: Date): ReviewCard {
  const row =
    cards.get(cardId(char, "char", "meaningRecognition")) ??
    newCard(char, "char", "meaningRecognition", seedCard(now));
  const cap = (row.directReviews ?? 0) > 0 ? null : CASCADE_CAP_DAYS;
  return reviewed(row, applyCascadeCredit(row.card, cap, now), "cascadeReviews", now);
}

// The cards a saved word is practiced with: meaning, sound and reverse
// always, the masked character from two characters on, tracing for one.
export function facetsOf(word: string): [ItemKind, Facet][] {
  const single = [...word].length === 1;
  return [
    ...WORD_FACETS.map((f): [ItemKind, Facet] => ["word", f]),
    single ? ["char", "production"] : ["word", "clozeChar"],
  ];
}

export function expectedCardIds(savedWords: Iterable<string>): Set<string> {
  const out = new Set<string>();
  for (const w of savedWords)
    for (const [kind, facet] of facetsOf(w)) out.add(cardId(w, kind, facet));
  return out;
}

// New cards for saved words that have none.
export function missingCards(savedWords: Iterable<string>, cards: Cards): ReviewCard[] {
  const out: ReviewCard[] = [];
  for (const w of savedWords) {
    const missing = facetsOf(w).filter(([kind, facet]) => !cards.has(cardId(w, kind, facet)));
    if (missing.length === 0) continue;
    const weakestPart = knownPartsStability(
      w,
      (c) => cards.get(cardId(c, "char", "meaningRecognition"))?.card.stability ?? null,
    );
    const headStart = weakestPart !== null && weakestPart >= KNOWN_PARTS_MIN_STABILITY_DAYS;
    for (const [kind, facet] of missing) {
      const card = seedCard();
      out.push(
        newCard(w, kind, facet, headStart ? applyCascadeCredit(card, CASCADE_CAP_DAYS) : card),
      );
    }
  }
  return out;
}

// A card of a word that is no longer saved stays stored, so saving the word
// again restores its progress, but it isn't practiced.
export function isPracticed(row: ReviewCard, expected: Set<string>): boolean {
  const seeded = row.itemKind === "word" || row.facet === "production";
  return !seeded || expected.has(idOf(row));
}

// Characters before words, meaning and sound before the other drills, then
// oldest due first.
export function orderDue(rows: ReviewCard[]): ReviewCard[] {
  const kind = (r: ReviewCard) => (r.itemKind === "word" ? 1 : 0);
  const tier = (r: ReviewCard) =>
    r.facet === "reverseRecognition" || r.facet === "clozeChar" ? 1 : 0;
  return [...rows].sort((a, b) => kind(a) - kind(b) || tier(a) - tier(b) || a.dueAt - b.dueAt);
}

// More answers wins, then the later one: an answer whose upload hasn't
// landed is never lost to the older row.
function localIsNewer(local: ReviewCard, remote: ReviewCard): boolean {
  const reps = (local.card.reps ?? 0) - (remote.card.reps ?? 0);
  return reps > 0 || (reps === 0 && (local.lastReviewAt ?? 0) > (remote.lastReviewAt ?? 0));
}

// `missing` = rows the cloud never had, `newer` = rows it has an older
// version of; both need uploading.
export function mergeCards(
  local: Cards,
  remote: Cards,
): { merged: Cards; missing: ReviewCard[]; newer: ReviewCard[] } {
  const merged: Cards = new Map(local);
  const newer: ReviewCard[] = [];
  for (const [id, r] of remote) {
    const l = local.get(id);
    if (l && localIsNewer(l, r)) newer.push(l);
    else {
      merged.set(
        id,
        l ? { ...r, directReviews: l.directReviews, cascadeReviews: l.cascadeReviews } : r,
      );
    }
  }
  const missing = [...local].filter(([id]) => !remote.has(id)).map(([, row]) => row);
  return { merged, missing, newer };
}
