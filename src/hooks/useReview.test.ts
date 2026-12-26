import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { seedCard } from "../lib/fsrs";
import { fakeCloud } from "../test/fakeCloud";
import type { Char } from "../lib/types";
import { useReview } from "./useReview";

const cloud = vi.hoisted(() => ({ client: {} as Record<string, unknown> }));
vi.mock("../lib/supabase", () => ({
  get supabase() {
    return cloud.client;
  },
}));

const ME = "user-1";
const TABLE = "user_fsrs_state";
let db: ReturnType<typeof fakeCloud>;

beforeEach(() => {
  localStorage.clear();
  db = fakeCloud(ME, { [TABLE]: ["item_kind", "facet", "item_key"], user_review_log: [] });
  cloud.client = db.client;
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

const later = new Date(Date.now() + 30 * 86400000).toISOString();
const row = (item_key: string, facet: string, reps = 12) => ({
  user_id: ME,
  item_key,
  item_kind: "word",
  facet,
  card: { ...seedCard(), reps, stability: 40, due: later },
  due_at: later,
  last_review_at: "2026-01-01T00:00:00Z",
});
const chars: Record<string, Char> = {};

const open = (words: string[]) => {
  const savedWords = new Set(words);
  return renderHook(() => useReview({ userId: ME, savedWords, chars }));
};
const cloudCard = (key: string, facet: string) =>
  db.rows(TABLE).find((r) => r.item_key === key && r.facet === facet) as ReturnType<typeof row>;

describe("useReview", () => {
  it("a new device never overwrites progress with blank cards", async () => {
    db.put(TABLE, [row("好", "meaningRecognition")]);
    const { result } = open(["好"]);
    await waitFor(() => expect(db.rows(TABLE)).toHaveLength(4));
    expect(cloudCard("好", "meaningRecognition").card.reps).toBe(12);
    expect(result.current.cards.get("word|meaningRecognition|好")!.card.reps).toBe(12);
  });

  it("writes nothing while the cloud can't be read, and catches up after", async () => {
    db.put(TABLE, [row("水", "meaningRecognition")]);
    db.offline = true;
    const first = open(["好", "水"]);
    await waitFor(() => expect(db.reads(TABLE)).toBeGreaterThan(0));
    act(() => first.result.current.grade("好", "Good", "word", "meaningRecognition"));
    first.unmount();
    db.offline = false;
    const { result } = open(["好", "水"]);
    await waitFor(() => expect(cloudCard("好", "meaningRecognition")?.card.reps).toBe(1));
    expect(cloudCard("水", "meaningRecognition").card.reps).toBe(12);
    expect(result.current.cards.get("word|meaningRecognition|水")!.card.reps).toBe(12);
  });

  it("two answers in one moment both count, and leave the due list", async () => {
    const { result } = open(["你好"]);
    await waitFor(() => expect(db.rows(TABLE)).toHaveLength(4));
    act(() => {
      result.current.grade("你好", "Good", "word", "meaningRecognition");
      result.current.grade("你好", "Again", "word", "soundRecognition");
    });
    expect(result.current.dueCards.map((c) => c.facet).sort()).toEqual([
      "clozeChar",
      "reverseRecognition",
    ]);
    await waitFor(() => expect(cloudCard("你好", "soundRecognition").card.reps).toBe(1));
    expect(cloudCard("你好", "meaningRecognition").card.reps).toBe(1);
    expect(db.rows("user_review_log")).toHaveLength(2);
  });

  it("a word that is no longer saved isn't asked, but keeps its progress", async () => {
    const due = { ...row("水", "meaningRecognition"), due_at: "2026-01-01T00:00:00Z" };
    due.card.due = due.due_at;
    db.put(TABLE, [due]);
    const { result } = open(["好"]);
    await waitFor(() => expect(result.current.cards.size).toBe(5));
    expect(result.current.dueCards.some((c) => c.itemKey === "水")).toBe(false);
    expect(cloudCard("水", "meaningRecognition").card.reps).toBe(12);
  });
});
