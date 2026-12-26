import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PHONETIC_COMPONENTS, WORDS, providerProps } from "../../.storybook/fixtures";
import { AppStateProvider } from "../state/contexts";
import type { Word } from "../lib/types";
import { useUIStore } from "../state/uiStore";
import { WordsPage } from "./WordsPage";

function renderPage(results: Word[] = []) {
  const onOpenWord = vi.fn();
  const onOpenChar = vi.fn();
  render(
    <AppStateProvider
      {...providerProps}
      dict={{ ...providerProps.dict, search: () => Promise.resolve(results) }}
    >
      <WordsPage
        components={PHONETIC_COMPONENTS}
        weakness={new Map()}
        onOpenWord={onOpenWord}
        onOpenChar={onOpenChar}
      />
    </AppStateProvider>,
  );
  return { onOpenWord, onOpenChar };
}

beforeEach(() => {
  localStorage.clear();
  useUIStore.setState({ query: "", debouncedQuery: "", half: "words" });
});

describe("WordsPage", () => {
  it("shows my words with their pinyin", () => {
    renderPage();
    expect(screen.getByRole("button", { name: /你好/ }).textContent).toContain("nǐ hǎo");
  });

  it("a search replaces them, and Enter opens the first result", async () => {
    useUIStore.setState({ query: "xue", debouncedQuery: "xue" });
    const { onOpenWord } = renderPage([WORDS["学习"]]);
    expect(screen.queryByRole("button", { name: /你好/ })).toBeNull();
    await screen.findByRole("button", { name: /学习/ });
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Enter" });
    expect(onOpenWord).toHaveBeenCalledWith("学习");
  });

  it("the Components half lists components, all or only mine", () => {
    const { onOpenChar } = renderPage();
    fireEvent.click(screen.getByRole("tab", { name: "Components" }));
    expect(screen.getByRole("searchbox", { name: "Search components" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /青/ }));
    expect(onOpenChar).toHaveBeenCalledWith("青");
  });
});
