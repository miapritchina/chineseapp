import { describe, expect, it } from "vitest";
import { drillCounts, meaningStability, problemItems, wordsDue, wordStrengths } from "./practice";
import { newCard, toCards, type ReviewCard } from "./reviewCards";
import { seedCard } from "./fsrs";
import type { Facet, ItemKind } from "./types";

const card = (
  key: string,
  kind: ItemKind,
  facet: Facet,
  over: Partial<ReviewCard["card"]> = {},
): ReviewCard => newCard(key, kind, facet, { ...seedCard(), ...over });
const later = new Date(Date.now() + 86400000).toISOString();

describe("wordStrengths / meaningStability", () => {
  const cards = toCards([
    card("水", "word", "meaningRecognition", { stability: 9, reps: 3 }),
    card("水", "word", "soundRecognition", { stability: 4, reps: 3 }),
    card("火", "word", "meaningRecognition"),
  ]);
  it("a word is as strong as its weaker half", () => {
    expect([...wordStrengths(["水", "火"], cards)]).toEqual([
      ["水", 4],
      ["火", 0],
    ]);
  });
  it("tells never reviewed from weak", () => {
    expect(meaningStability("水", cards)).toBe(9);
    expect(meaningStability("火", cards)).toBeNull();
  });
});

describe("wordsDue", () => {
  it("counts words, not tracing or characters inside words", () => {
    const cards = toCards([
      card("水", "word", "meaningRecognition"),
      card("火", "word", "meaningRecognition", { due: later }),
      card("火", "char", "production"),
      card("土", "char", "meaningRecognition"),
    ]);
    expect([...wordsDue(cards)]).toEqual(["水"]);
  });
});

describe("problemItems", () => {
  it("saved words lead, then missed characters that aren't saved", () => {
    const bad = { reps: 10, lapses: 5, stability: 1 };
    const cards = toCards([
      card("己", "char", "meaningRecognition", bad),
      card("水", "char", "meaningRecognition", bad),
      card("水", "word", "meaningRecognition", bad),
      card("火", "word", "meaningRecognition", { reps: 10, lapses: 0, stability: 50 }),
    ]);
    expect(problemItems(["水", "火"], cards)).toEqual(["水", "己"]);
  });
});

describe("drillCounts", () => {
  it("leaves out characters that no drill shows", () => {
    const counts = drillCounts(
      [
        card("水", "word", "meaningRecognition"),
        card("水", "char", "production"),
        card("土", "char", "meaningRecognition"),
      ],
      2,
      new Set(["水"]),
    );
    expect(counts).toEqual({ clusterRecall: 2, meaningRecognition: 1, production: 1 });
  });
});
