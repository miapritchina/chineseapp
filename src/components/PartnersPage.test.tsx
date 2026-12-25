import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AppStateProvider } from "../state/contexts";
import { parseSentenceBank } from "../lib/sentences";
import { PartnersPage } from "./PartnersPage";

vi.mock("../lib/speech", () => ({
  autoSpeak: vi.fn(),
  prefetchSpeech: vi.fn(),
  speak: vi.fn(),
  stopSpeech: vi.fn(),
  firstReading: (s: string) => s,
}));
vi.mock("../lib/analytics", () => ({ track: vi.fn() }));
vi.mock("../hooks/useSentenceBank", () => ({
  useSentenceBank: () => ({ bank: BANK, failed: false }),
}));
import { autoSpeak } from "../lib/speech";
import { track } from "../lib/analytics";

const BANK = parseSentenceBank({
  sentences: [
    [21, "请 接 电话 。", "Please answer the phone."],
    [22, "我 明天 给 你 打电话 。", "I'll call you tomorrow."],
  ],
  pairs: [
    [
      "电话",
      ["吃", "喝"],
      [
        ["打", 0, [1]],
        ["接", 1, [0]],
      ],
    ],
  ],
});

function renderPage(words: string[], onOpenEntity = vi.fn()) {
  render(
    <AppStateProvider
      saved={{
        saved: new Set(words),
        savedList: words.map((w) => ({ word: w, savedAt: 0 })),
        learned: new Set(),
        wrote: new Set(),
        review: new Set(),
        getStatus: () => null,
        setStatus: vi.fn(),
      }}
      dict={{
        findWord: () => null,
        ensureCached: async () => {},
        search: async () => [],
        error: null,
      }}
      chars={{ chars: {}, ready: true }}
      auth={{
        user: null,
        loading: false,
        signInWithEmail: async () => ({ error: null }),
        signOut: async () => {},
      }}
    >
      <PartnersPage words={words} onClose={vi.fn()} onOpenEntity={onOpenEntity} />
    </AppStateProvider>,
  );
  return onOpenEntity;
}

// The card on screen: which verb is missing, read off the English.
const answer = () => (screen.queryByText("Please answer the phone.") ? "接" : "打");
const sentence = () =>
  [...document.querySelectorAll(".sentence .zh")].map((n) => n.textContent).join("");

beforeEach(() => vi.clearAllMocks());

describe("PartnersPage", () => {
  it("shows the sentence with the verb missing and the noun marked", () => {
    renderPage(["电话"]);
    expect(screen.getByRole("img", { name: "missing word" })).toBeTruthy();
    expect(sentence()).not.toContain(answer());
    expect(document.querySelector(".sentence .is-gold .zh")?.textContent).toBe("电话");
    const options = [...document.querySelectorAll(".options .zh")].map((b) => b.textContent);
    expect(options).toEqual(expect.arrayContaining(["打", "接"]));
    expect(options).toHaveLength(4);
    expect(autoSpeak).not.toHaveBeenCalled();
  });

  it("fills the gap, speaks the phrase and names the noun's other partners after a pick", () => {
    renderPage(["电话"]);
    const right = answer();
    const other = right === "接" ? "打" : "接";
    fireEvent.click(screen.getByRole("button", { name: right }));
    expect(screen.queryByRole("img", { name: "missing word" })).toBeNull();
    expect(document.querySelector(".sentence .is-right .zh")?.textContent).toBe(right);
    expect(autoSpeak).toHaveBeenCalledWith(`${right}电话`, undefined, right);
    expect(document.querySelector(".also-word")?.textContent).toBe(`${other}电话`);
  });

  it("marks a wrong pick, reveals the right verb, and scores the round ungraded", () => {
    renderPage(["电话"]);
    const wrong = answer() === "接" ? "打" : "接";
    fireEvent.click(screen.getByRole("button", { name: wrong }));
    expect(document.querySelector(".options .is-wrong .zh")?.textContent).toBe(wrong);
    expect(document.querySelector(".options .is-right")).not.toBeNull();
    fireEvent.click(screen.getByLabelText("Tap anywhere for the next one"));

    fireEvent.click(screen.getByRole("button", { name: answer() }));
    fireEvent.click(screen.getByLabelText("Tap anywhere for the next one"));
    expect(screen.getByText("1 of 2 right")).toBeTruthy();
    expect(document.querySelectorAll(".list-row")).toHaveLength(1);
    expect(track).toHaveBeenCalledWith("game_round_end", {
      game: "partners",
      right: 1,
      answered: 2,
    });
  });

  it("opens a word instead of advancing when a word is tapped after the pick", () => {
    const onOpenEntity = renderPage(["电话"]);
    fireEvent.click(screen.getByRole("button", { name: answer() }));
    fireEvent.click(document.querySelector(".sentence .is-gold")!);
    expect(onOpenEntity).toHaveBeenCalledWith("电话");
    expect(screen.queryByText("1 of 2 right")).toBeNull();
    expect(screen.getByLabelText("Tap anywhere for the next one")).toBeTruthy();
  });

  it("says so when no noun has partner words", () => {
    renderPage(["鼹鼠"]);
    expect(screen.getByText("No partner words for your words yet.")).toBeTruthy();
  });
});
