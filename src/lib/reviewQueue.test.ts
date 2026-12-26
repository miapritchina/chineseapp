import { describe, expect, it } from "vitest";
import { cardId, newCard, toCards, type ReviewCard } from "./reviewCards";
import {
  contrastRows,
  idsShownWith,
  placeContrast,
  SessionOrder,
  sessionRows,
  type QueueInput,
} from "./reviewQueue";
import type { ReviewSettings } from "./reviewSettings";
import type { Facet, ItemKind } from "./types";

const card = (key: string, kind: ItemKind, facet: Facet, dueAt = 1): ReviewCard => ({
  ...newCard(key, kind, facet),
  dueAt,
});

const rows = (
  over: Partial<Omit<QueueInput, "settings">> & { settings?: Partial<ReviewSettings> },
) => {
  const { settings, ...rest } = over;
  return sessionRows({
    dueCards: [],
    cards: toCards(rest.dueCards ?? []),
    saved: new Set(),
    done: new Set(),
    newWords: [],
    clusters: [],
    sweep: [],
    ...rest,
    settings: {
      enabledFacets: ["meaningRecognition", "soundRecognition"],
      randomOrder: false,
      includeSubchars: false,
      sessionSize: null,
      autoSpeak: false,
      ...settings,
    },
  });
};
const keys = (list: ReviewCard[]) => list.map((r) => r.itemKey);

describe("sessionRows", () => {
  it("shows only the drills that are on", () => {
    const dueCards = [
      card("你好", "word", "meaningRecognition"),
      card("你好", "word", "clozeChar"),
    ];
    expect(rows({ dueCards }).map((r) => r.facet)).toEqual(["meaningRecognition"]);
  });

  it("asks meaning and sound of one word on one card", () => {
    const meaning = card("你好", "word", "meaningRecognition");
    const sound = card("你好", "word", "soundRecognition");
    expect(rows({ dueCards: [sound, meaning] })).toEqual([meaning]);
    expect(rows({ dueCards: [sound] })).toEqual([sound]);
    expect(idsShownWith(sound)).toEqual([
      cardId("你好", "word", "meaningRecognition"),
      cardId("你好", "word", "soundRecognition"),
    ]);
  });

  it("characters the user never saved stay out, unless they are asked for", () => {
    const saved = new Set(["你好"]);
    const dueCards = [
      card("你", "char", "meaningRecognition"),
      card("亻", "char", "meaningRecognition"),
    ];
    expect(rows({ dueCards, saved })).toEqual([]);
    const withParts = rows({ dueCards, saved, settings: { includeSubchars: true } });
    expect(keys(withParts).sort()).toEqual(["你", "好"]);
  });

  it("word characters never pad a game (BUG-21)", () => {
    const out = rows({
      saved: new Set(["你好"]),
      newWords: ["海水"],
      settings: { enabledFacets: ["wordInference"], includeSubchars: true },
    });
    expect(keys(out)).toEqual(["海水"]);
  });

  it("what was answered or skipped is gone for this session", () => {
    const dueCards = [
      card("水", "word", "meaningRecognition"),
      card("火", "word", "meaningRecognition"),
    ];
    const done = new Set(idsShownWith(dueCards[0]));
    expect(keys(rows({ dueCards, done }))).toEqual(["火"]);
  });
});

describe("contrast after a leech", () => {
  const cards = toCards([
    card("已", "word", "meaningRecognition"),
    card("巳", "char", "meaningRecognition"),
  ]);
  const queue = ["己", "水", "已"].map((k) => card(k, "word", "meaningRecognition"));

  it("its look-alikes follow it, due or not, each once", () => {
    const contrast = contrastRows(["已", "巳"], cards, new Set());
    expect(keys(placeContrast(queue, "己", contrast))).toEqual(["己", "已", "巳", "水"]);
    expect(keys(placeContrast(queue.slice(1), "己", contrast))).toEqual(["已", "巳", "水"]);
  });

  it("an answered look-alike doesn't come back", () => {
    const done = new Set(idsShownWith(cards.get(cardId("已", "word", "meaningRecognition"))!));
    expect(keys(contrastRows(["已", "巳"], cards, done))).toEqual(["巳"]);
  });
});

describe("SessionOrder", () => {
  const [a, b, c, d] = ["一", "二", "三", "四"].map((k) => card(k, "word", "meaningRecognition"));

  it("a sized session takes the first cards and never refills", () => {
    const order = new SessionOrder(2, false);
    expect(order.arrange([])).toEqual([]);
    expect(order.arrange([a, b, c])).toEqual([a, b]);
    expect(order.arrange([b, c, d])).toEqual([b]);
  });

  it("cards keep their place when others arrive", () => {
    const order = new SessionOrder(null, false);
    order.arrange([b, c]);
    expect(order.arrange([a, b, c])).toEqual([b, c, a]);
  });

  it("a shuffled order holds still", () => {
    const order = new SessionOrder(null, true);
    const first = order.arrange([a, b, c, d]);
    expect(order.arrange([d, c, b, a])).toEqual(first);
  });
});
