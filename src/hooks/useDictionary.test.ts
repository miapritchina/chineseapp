import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useDictionary } from "./useDictionary";

const db = vi.hoisted(() => ({
  asked: [] as string[][],
  offline: false,
  rpc: vi.fn(),
}));
const row = (word: string) => ({
  word,
  pinyin: "p",
  searchable_pinyin: "p",
  definitions: ["d"],
  hsk: null,
  rank: null,
  trad: null,
});
vi.mock("../lib/supabase", () => ({
  supabase: {
    rpc: db.rpc,
    from: () => ({
      select: () => ({
        in: async (_: string, words: string[]) => {
          db.asked.push(words);
          return db.offline
            ? { data: null, error: { message: "offline" } }
            : { data: words.filter((w) => w !== "没有").map(row), error: null };
        },
      }),
    }),
  },
}));

beforeEach(() => {
  localStorage.clear();
  db.asked = [];
  db.offline = false;
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.useRealTimers());

const none = new Set<string>();

describe("useDictionary", () => {
  it("asks once for each word, in short requests, even one it doesn't have", async () => {
    const { result } = renderHook(() => useDictionary(none));
    const words = Array.from({ length: 320 }, (_, i) => `词${i}`);
    const { ensureCached } = result.current;
    await act(async () => {
      await Promise.all([ensureCached(words), ensureCached([...words, "没有"])]);
    });
    await act(async () => ensureCached(["没有", "词1"]));
    expect(db.asked.map((a) => a.length)).toEqual([150, 150, 20, 1]);
    expect(result.current.findWord("词1")?.pinyin).toBe("p");
    expect(result.current.findWord("没有")).toBeNull();
    expect(result.current.ensureCached).toBe(ensureCached);
  });

  it("asks again after a failure", async () => {
    const { result } = renderHook(() => useDictionary(none));
    db.offline = true;
    await act(async () => result.current.ensureCached(["好"]));
    db.offline = false;
    await act(async () => result.current.ensureCached(["好"]));
    expect(result.current.findWord("好")).not.toBeNull();
  });

  it("saved words are there on the next start, without a network", async () => {
    vi.useFakeTimers();
    const saved = new Set(["好"]);
    const first = renderHook(() => useDictionary(saved));
    await act(async () => first.result.current.ensureCached(["好", "水"]));
    act(() => void vi.advanceTimersByTime(2000));
    first.unmount();
    db.offline = true;
    const { result } = renderHook(() => useDictionary(saved));
    expect(result.current.findWord("好")?.chars).toEqual(["好"]);
    expect(result.current.findWord("水")).toBeNull();
  });

  it("an error message goes away once a search works", async () => {
    const { result } = renderHook(() => useDictionary(none));
    db.rpc.mockResolvedValueOnce({ data: null, error: { message: "x" } });
    await act(async () => void (await result.current.search("hao")));
    expect(result.current.error).toMatch(/connection/);
    db.rpc.mockResolvedValueOnce({ data: [row("号"), row("好")], error: null });
    await act(async () => {
      expect((await result.current.search("好")).map((w) => w.word)).toEqual(["好", "号"]);
    });
    await waitFor(() => expect(result.current.error).toBeNull());
  });
});
