import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { AppStateProvider } from "../state/contexts";
import { ClozeCharCard } from "./ClozeCharCard";
import { CombinedRecognitionCard } from "./CombinedRecognitionCard";
import { ReverseRecognitionCard } from "./ReverseRecognitionCard";

vi.mock("../lib/speech", () => ({ autoSpeak: vi.fn(), stopSpeech: vi.fn() }));

function wrap(ui: ReactNode) {
  return render(
    <AppStateProvider
      saved={{
        saved: new Set(),
        savedList: [],
        learned: new Set(),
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
      {ui}
    </AppStateProvider>,
  );
}

const SAVED = ["原谅", "手", "饭", "茶", "水"];

describe("fill the gap", () => {
  const answer = (right: boolean) => {
    const { container } = wrap(
      <ClozeCharCard word="原谅" gloss="to forgive" savedWords={SAVED} onScore={() => {}} />,
    );
    const shown = container.querySelector(".gap-word .zh")!.textContent!;
    const missing = shown === "原" ? "谅" : "原";
    const options = [...container.querySelectorAll<HTMLElement>(".options .entity")];
    fireEvent.click(options.find((o) => (o.getAttribute("aria-label") === missing) === right)!);
    return { container, missing };
  };

  it("turns the filled-in character green after a right answer", () => {
    const { container, missing } = answer(true);
    expect(container.querySelector(".gap-word .is-right .zh")?.textContent).toBe(missing);
    expect(container.querySelector(".gap-word .is-gold")).toBeNull();
  });

  it("keeps it gold after a wrong answer", () => {
    const { container, missing } = answer(false);
    expect(container.querySelector(".gap-word .is-gold .zh")?.textContent).toBe(missing);
  });
});

describe("reverse options", () => {
  const options = (answer: string, saved: string[]) =>
    wrap(
      <ReverseRecognitionCard answer={answer} gloss="x" savedWords={saved} onScore={() => {}} />,
    ).container.querySelector(".options")!;

  it("puts longer words in one column", () => {
    expect(options("爷爷", ["今年", "去年", "年轻"]).classList.contains("is-column")).toBe(true);
  });
  it("keeps single characters two across", () => {
    expect(options("手", ["饭", "茶", "水"]).classList.contains("is-column")).toBe(false);
  });
});

it("recognition shows pinyin and meaning together, before the grades", () => {
  const { container } = wrap(
    <CombinedRecognitionCard
      itemKey="音乐"
      itemKind="word"
      word={{
        word: "音乐",
        pinyin: "yīnyuè",
        searchablePinyin: "yinyue",
        definitions: ["music"],
        hsk: 1,
        rank: 1,
        simp: "音乐",
        chars: ["音", "乐"],
      }}
      charData={undefined}
      onGraded={() => {}}
    />,
  );
  fireEvent.click(container.querySelector(".card")!);
  expect(container.querySelector(".recall")?.textContent).toBe("yīnyuèmusic");
  screen.getByRole("group", { name: "Sound" });
  screen.getByRole("group", { name: "Meaning" });
});
