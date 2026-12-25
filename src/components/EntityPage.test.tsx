import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PHONETIC_BY_CHAR, WORDS, providerProps } from "../../.storybook/fixtures";
import { AppStateProvider } from "../state/contexts";
import { EntityPage } from "./EntityPage";

function renderPage(itemKey: string, dict = providerProps.dict) {
  const onOpenChar = vi.fn();
  const view = render(
    <AppStateProvider {...providerProps} dict={dict}>
      <EntityPage
        itemKey={itemKey}
        phonetics={PHONETIC_BY_CHAR}
        onBack={() => {}}
        onOpenWord={() => {}}
        onOpenChar={onOpenChar}
      />
    </AppStateProvider>,
  );
  return { onOpenChar, ...view };
}

describe("EntityPage", () => {
  it("shows every meaning the dictionary gives, however many", () => {
    const definitions = Array.from({ length: 14 }, (_, i) => `meaning number ${i + 1}`);
    renderPage("朋友", {
      ...providerProps.dict,
      findWord: (k: string) => (k === "朋友" ? { ...WORDS["朋友"], definitions } : null),
    });
    const text = document.body.textContent!;
    for (const d of definitions) expect(text).toContain(d);
  });

  it("Made of shows each piece with its pinyin and opens it", () => {
    const { onOpenChar } = renderPage("请");
    expect(screen.getByRole("heading", { name: "Made of" })).toBeTruthy();
    const piece = screen.getAllByRole("button").find((b) => b.textContent?.includes("qīng青"))!;
    fireEvent.click(piece);
    expect(onOpenChar).toHaveBeenCalledWith("青");
  });
});
