import { describe, expect, it } from "vitest";
import {
  cardId,
  creditChar,
  expectedCardIds,
  isPracticed,
  mergeCards,
  missingCards,
  newCard,
  orderDue,
  toCards,
  type ReviewCard,
} from "./reviewCards";
import { seedCard } from "./fsrs";
import type { Facet, ItemKind } from "./types";

const NOW = new Date("2026-12-01T00:00:00Z");
const DAY = 86400000;

const card = (
  key: string,
  kind: ItemKind,
  facet: Facet,
  over: Partial<ReviewCard["card"]> = {},
  lastReviewAt: number | null = null,
): ReviewCard => ({
  ...newCard(key, kind, facet, { ...seedCard(NOW), ...over }),
  lastReviewAt,
});
const facets = (rows: ReviewCard[]) => rows.map((r) => `${r.itemKind}|${r.facet}`).sort();

describe("missingCards", () => {
  it("nothing saved, nothing made", () => {
    expect(missingCards([], new Map())).toEqual([]);
  });

  it("a character gets meaning, sound, reverse and tracing", () => {
    expect(facets(missingCards(["好"], new Map()))).toEqual([
      "char|production",
      "word|meaningRecognition",
      "word|reverseRecognition",
      "word|soundRecognition",
    ]);
  });

  it("a longer word gets fill-the-gap instead of tracing", () => {
    expect(facets(missingCards(["你好"], new Map()))).toEqual([
      "word|clozeChar",
      "word|meaningRecognition",
      "word|reverseRecognition",
      "word|soundRecognition",
    ]);
  });

  it("makes only what is missing", () => {
    const have = toCards([card("好", "word", "meaningRecognition")]);
    expect(missingCards(["好"], have)).toHaveLength(3);
  });

  it("a word of well-known characters doesn't start due now", () => {
    const known = toCards(
      ["你", "好"].map((c) => card(c, "char", "meaningRecognition", { stability: 30 })),
    );
    for (const row of missingCards(["你好"], known)) expect(row.dueAt).toBeGreaterThan(Date.now());
  });
});

describe("toCards", () => {
  it("drops retired drills and reads the old single card as meaning", () => {
    const rows = [
      { ...card("好", "word", "meaningRecognition"), facet: "phoneticTap" as Facet },
      { ...card("水", "word", "meaningRecognition"), facet: "recognition" as Facet },
    ];
    expect([...toCards(rows).keys()]).toEqual([cardId("水", "word", "meaningRecognition")]);
  });
});

describe("isPracticed", () => {
  it("cards of a word that is no longer saved wait; characters inside words stay", () => {
    const expected = expectedCardIds(["好"]);
    expect(isPracticed(card("好", "word", "meaningRecognition"), expected)).toBe(true);
    expect(isPracticed(card("水", "word", "meaningRecognition"), expected)).toBe(false);
    expect(isPracticed(card("水", "char", "production"), expected)).toBe(false);
    expect(isPracticed(card("水", "char", "meaningRecognition"), expected)).toBe(true);
  });
});

describe("orderDue", () => {
  it("characters first, recognition before the other drills, oldest first", () => {
    const at = (r: ReviewCard, dueAt: number) => ({ ...r, dueAt });
    const rows = [
      at(card("你好", "word", "clozeChar"), 1),
      at(card("你好", "word", "meaningRecognition"), 9),
      at(card("水火", "word", "soundRecognition"), 5),
      at(card("水", "char", "meaningRecognition"), 99),
    ];
    expect(orderDue(rows).map((r) => r.dueAt)).toEqual([99, 5, 9, 1]);
  });
});

describe("creditChar", () => {
  it("a character only met inside words never moves out more than a week", () => {
    let cards = toCards([]);
    let row = creditChar(cards, "好", NOW);
    for (let i = 0; i < 20; i++) {
      cards = toCards([row]);
      row = creditChar(cards, "好", NOW);
    }
    expect(row.dueAt - NOW.getTime()).toBeLessThanOrEqual(7 * DAY);
    expect(row.cascadeReviews).toBe(21);
  });
});

describe("mergeCards", () => {
  const id = cardId("好", "word", "meaningRecognition");
  const local = (reps: number, at: number | null) =>
    toCards([card("好", "word", "meaningRecognition", { reps }, at)]);

  it("a blank card of a new device never replaces real progress", () => {
    const { merged, newer, missing } = mergeCards(local(0, null), local(12, 1000));
    expect(merged.get(id)!.card.reps).toBe(12);
    expect([newer, missing]).toEqual([[], []]);
  });

  it("an answer that didn't get uploaded is kept and sent", () => {
    const { merged, newer } = mergeCards(local(13, 2000), local(12, 1000));
    expect(merged.get(id)!.card.reps).toBe(13);
    expect(newer).toHaveLength(1);
  });

  it("cards the cloud never had are listed for upload", () => {
    expect(mergeCards(local(1, 1), new Map()).missing).toHaveLength(1);
  });
});
