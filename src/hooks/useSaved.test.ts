import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { fakeCloud } from "../test/fakeCloud";
import { useSaved } from "./useSaved";

const cloud = vi.hoisted(() => ({ client: {} as Record<string, unknown> }));
vi.mock("../lib/supabase", () => ({
  get supabase() {
    return cloud.client;
  },
}));

const ME = "user-1";
let db: ReturnType<typeof fakeCloud>;

beforeEach(() => {
  localStorage.clear();
  db = fakeCloud(ME, { user_saves: ["user_id", "word"] });
  cloud.client = db.client;
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

const row = (word: string, learned = false) => ({
  user_id: ME,
  word,
  saved_at: "2026-01-01T00:00:00Z",
  learned_at: learned ? "2026-01-02T00:00:00Z" : null,
  wrote_at: null,
});
const cloudWords = () => db.rows("user_saves").map((r) => r.word);

async function open() {
  const hook = renderHook(() => useSaved({ userId: ME }));
  await waitFor(() => expect(db.reads("user_saves")).toBeGreaterThan(0));
  await act(async () => {});
  return hook;
}

describe("useSaved", () => {
  it("reads a list longer than one answer of the database", async () => {
    db.put(
      "user_saves",
      Array.from({ length: 2300 }, (_, i) => row(`词${i}`)),
    );
    const { result } = await open();
    await waitFor(() => expect(result.current.saved.size).toBe(2300));
  });

  it("saves, marks learned and removes in the cloud", async () => {
    const { result } = await open();
    act(() => result.current.setStatus("好", "saved"));
    act(() => result.current.setStatus("好", "learned"));
    expect(result.current.getStatus("好")).toBe("learned");
    await waitFor(() => expect(db.rows("user_saves")[0]?.learned_at).toBeTruthy());
    act(() => result.current.setStatus("好", null));
    await waitFor(() => expect(cloudWords()).toEqual([]));
  });

  it("a word saved offline goes up at the next sync", async () => {
    const { result, unmount } = await open();
    db.offline = true;
    await act(async () => result.current.setStatus("好", "saved"));
    unmount();
    expect(cloudWords()).toEqual([]);
    db.offline = false;
    const again = await open();
    await waitFor(() => expect(cloudWords()).toEqual(["好"]));
    expect(again.result.current.saved.has("好")).toBe(true);
  });

  it("a word removed on another device doesn't come back", async () => {
    db.put("user_saves", [row("好"), row("水")]);
    const first = await open();
    await waitFor(() => expect(first.result.current.saved.size).toBe(2));
    first.unmount();
    db.put("user_saves", [row("水")]);
    const { result } = await open();
    await waitFor(() => expect([...result.current.saved]).toEqual(["水"]));
    expect(cloudWords()).toEqual(["水"]);
  });

  it("a failed read changes nothing", async () => {
    db.put("user_saves", [row("好")]);
    const first = await open();
    await waitFor(() => expect(first.result.current.saved.size).toBe(1));
    first.unmount();
    db.offline = true;
    const { result } = await open();
    expect([...result.current.saved]).toEqual(["好"]);
    expect(cloudWords()).toEqual(["好"]);
  });

  it("import reports how many words were new", async () => {
    const { result } = await open();
    act(() => result.current.setStatus("好", "learned"));
    let answer;
    await act(async () => {
      answer = await result.current.importSaved(["好", "水", "火"]);
    });
    expect(answer).toEqual({ added: 2, total: 3 });
    expect(result.current.getStatus("好")).toBe("learned");
    await waitFor(() => expect(cloudWords().sort()).toEqual(["好", "水", "火"].sort()));
  });

  it("reads the lists stored before v175", () => {
    localStorage.setItem(
      "chinese.saved",
      JSON.stringify({
        version: 2,
        items: [
          ["好", 1],
          ["水", 2],
        ],
      }),
    );
    localStorage.setItem("chinese.wrote", JSON.stringify({ version: 2, items: [["好", 1]] }));
    const { result } = renderHook(() => useSaved({ userId: null }));
    expect(result.current.savedList.map((s) => s.word)).toEqual(["水", "好"]);
    expect(result.current.getStatus("好")).toBe("learned");
  });
});
