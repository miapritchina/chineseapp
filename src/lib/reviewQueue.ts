import { interleaveByActivity } from "./drillGen";
import { cardId, idOf, type Cards, type ReviewCard } from "./reviewCards";
import type { ReviewSettings } from "./reviewSettings";
import type { Facet, ItemKind } from "./types";

// Which cards a review session shows, and in which order. Pure; ReviewPage
// keeps what happened in the session.

export interface QueueInput {
  settings: ReviewSettings;
  dueCards: ReviewCard[];
  cards: Cards;
  saved: Set<string>;
  // Answered or skipped in this session, by card id.
  done: Set<string>;
  // Material of the drills that have no card of their own.
  newWords: string[];
  clusters: string[][];
  sweep: string[];
}

const isRecognition = (facet: Facet) =>
  facet === "meaningRecognition" || facet === "soundRecognition";

// The recognition card shows a word's meaning and sound together, so both
// ids are finished with it.
export function idsShownWith(row: ReviewCard): string[] {
  if (!isRecognition(row.facet)) return [idOf(row)];
  return [
    cardId(row.itemKey, row.itemKind, "meaningRecognition"),
    cardId(row.itemKey, row.itemKind, "soundRecognition"),
  ];
}

const BLANK_CARD = {
  due: new Date(0).toISOString(),
  stability: 0,
  difficulty: 0,
  elapsed_days: 0,
  scheduled_days: 0,
  learning_steps: 0,
  reps: 0,
  lapses: 0,
  state: 0,
};

const withoutCard = (itemKey: string, itemKind: ItemKind, facet: Facet, dueAt = 0): ReviewCard => ({
  itemKey,
  itemKind,
  facet,
  card: BLANK_CARD,
  dueAt,
  lastReviewAt: null,
});

export function sessionRows({
  settings,
  dueCards,
  cards,
  saved,
  done,
  newWords,
  clusters,
  sweep,
}: QueueInput): ReviewCard[] {
  const on = new Set<Facet>(settings.enabledFacets);

  // "Include word characters": the characters of saved words that aren't
  // saved themselves. Components deeper inside never get a card.
  const parts = new Set<string>();
  if (settings.includeSubchars && on.has("meaningRecognition")) {
    for (const word of saved) {
      const glyphs = [...word];
      if (glyphs.length > 1) for (const c of glyphs) if (!saved.has(c)) parts.add(c);
    }
  }

  const due = dueCards.filter((c) => {
    if (!on.has(c.facet)) return false;
    if (c.itemKind !== "char" || !isRecognition(c.facet)) return true;
    return saved.has(c.itemKey) || parts.has(c.itemKey);
  });

  // One card per item for meaning and sound, the meaning when both are due.
  const meanings = new Set(due.filter((c) => c.facet === "meaningRecognition").map(idOf));
  const rows = due.filter(
    (c) =>
      c.facet !== "soundRecognition" ||
      !meanings.has(cardId(c.itemKey, c.itemKind, "meaningRecognition")),
  );

  // A part that was never answered has no card yet; answering makes one.
  for (const c of parts) {
    if (cards.has(cardId(c, "char", "meaningRecognition"))) continue;
    rows.push(withoutCard(c, "char", "meaningRecognition", Date.now()));
  }
  if (on.has("wordInference")) {
    rows.push(...newWords.map((w) => withoutCard(w, "word", "wordInference")));
  }
  if (on.has("clusterRecall")) {
    rows.push(...clusters.map((c) => withoutCard(c.join("+"), "word", "clusterRecall")));
  }
  if (on.has("familySweep")) {
    rows.push(...sweep.map((c) => withoutCard(c, "component", "familySweep")));
  }

  const open = rows.filter((r) => !done.has(idOf(r)));
  return settings.randomOrder ? open : interleaveByActivity(open);
}

// The characters a leech gets confused with, asked right after it even when
// they aren't due.
export function contrastRows(members: string[], cards: Cards, done: Set<string>): ReviewCard[] {
  return members.flatMap((key) => {
    const row =
      cards.get(cardId(key, "word", "meaningRecognition")) ??
      cards.get(cardId(key, "char", "meaningRecognition"));
    return row && !done.has(idOf(row)) ? [row] : [];
  });
}

export function placeContrast(
  queue: ReviewCard[],
  leech: string | null,
  contrast: ReviewCard[],
): ReviewCard[] {
  if (contrast.length === 0) return queue;
  const moved = new Set(contrast.map(idOf));
  const rest = queue.filter((r) => !moved.has(idOf(r)));
  const at = rest[0]?.itemKey === leech ? 1 : 0;
  return [...rest.slice(0, at), ...contrast, ...rest.slice(at)];
}

// Keeps the order steady while cards come and go: a card holds the place it
// got when first seen, and a sized session never refills.
export class SessionOrder {
  private places = new Map<string, number>();
  private limited: Set<string> | null = null;

  constructor(
    private size: number | null,
    private random: boolean,
  ) {}

  arrange(rows: ReviewCard[]): ReviewCard[] {
    if (this.size !== null && !this.limited && rows.length > 0) {
      this.limited = new Set(rows.slice(0, this.size).map(idOf));
    }
    const { limited, places } = this;
    const kept = limited ? rows.filter((r) => limited.has(idOf(r))) : [...rows];
    for (const r of kept) {
      const id = idOf(r);
      if (!places.has(id)) places.set(id, this.random ? Math.random() : places.size);
    }
    return kept.sort((a, b) => places.get(idOf(a))! - places.get(idOf(b))!);
  }
}
