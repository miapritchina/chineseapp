import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AppStateProvider } from "../state/contexts";
import type { Word } from "../lib/types";
import { parseSentenceBank } from "../lib/sentences";
import { ContextPage } from "./ContextPage";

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
    [11, "我 在 银行 工作 。", "I work in a bank."],
    [12, "我 的 朋友 很 好 。", "My friend is very nice."],
  ],
});

const word = (w: string, pinyin: string, def: string): Word => ({
  word: w,
  pinyin,
  searchablePinyin: pinyin,
  definitions: [def],
  hsk: 1,
  rank: 1,
  simp: w,
  chars: [...w],
});
const WORDS: Record<string, Word> = {
  银行: word("银行", "yín háng", "bank"),
  朋友: word("朋友", "péng you", "friend"),
};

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
        findWord: (k) => WORDS[k] ?? null,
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
      <ContextPage words={words} onClose={vi.fn()} onOpenEntity={onOpenEntity} />
    </AppStateProvider>,
  );
  return onOpenEntity;
}

beforeEach(() => vi.clearAllMocks());

describe("ContextPage", () => {
  it("shows the word marked inside its sentence and hides the answer until tapped", () => {
    renderPage(["银行"]);
    const target = document.querySelector(".sentence .is-gold")!;
    expect(target.querySelector(".zh")?.textContent).toBe("银行");
    expect(target.querySelector(".py.is-hidden")).not.toBeNull();
    expect(screen.queryByText("I work in a bank.")).toBeNull();
    expect(autoSpeak).toHaveBeenCalledWith("银行");

    fireEvent.click(screen.getByLabelText("Tap anywhere to check"));
    expect(screen.getByText("I work in a bank.")).toBeTruthy();
    expect(screen.getByText("bank")).toBeTruthy();
    expect(document.querySelector(".sentence .is-hidden")).toBeNull();
    expect(document.querySelector(".sentence .is-gold")?.textContent).toBe("yín háng银行");
  });

  it("opens a sentence word only after the reveal", () => {
    const onOpenEntity = renderPage(["银行"]);
    fireEvent.click(screen.getByText("工作"));
    expect(onOpenEntity).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("工作"));
    expect(onOpenEntity).toHaveBeenCalledWith("工作");
  });

  it("ends the round with the score and the missed words, ungraded", () => {
    renderPage(["银行", "朋友"]);
    for (const answer of ["Forgot", "Knew it"]) {
      fireEvent.click(screen.getByLabelText("Tap anywhere to check"));
      fireEvent.click(screen.getByText(answer));
    }
    expect(screen.getByText("1 of 2 recalled")).toBeTruthy();
    expect(document.querySelectorAll(".list-row")).toHaveLength(1);
    expect(track).toHaveBeenCalledWith("game_round_end", {
      game: "context",
      right: 1,
      answered: 2,
    });
    expect(screen.getByText("Another round")).toBeTruthy();
  });

  it("says so when no saved word has a sentence", () => {
    renderPage(["鼹鼠"]);
    expect(screen.getByText("No sentences for your words yet.")).toBeTruthy();
  });
});
