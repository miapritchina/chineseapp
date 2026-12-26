import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { providerProps } from "../../.storybook/fixtures";
import { newCard, toCards, type ReviewCard } from "../lib/reviewCards";
import { seedCard } from "../lib/fsrs";
import { AppStateProvider } from "../state/contexts";
import { ReviewPage } from "./ReviewPage";

const meaning = (key: string, lapses = 0): ReviewCard => ({
  ...newCard(key, "word", "meaningRecognition", { ...seedCard(), lapses }),
  dueAt: 1,
});

function open(dueCards: ReviewCard[], others: ReviewCard[] = []) {
  const spies = {
    onGrade: vi.fn(),
    onGradeCluster: vi.fn(),
    onAttributeFailure: vi.fn(),
    onInferenceResult: vi.fn(),
    onCardDone: vi.fn(),
    onClose: vi.fn(),
    onComplete: vi.fn(),
    onOpenEntity: vi.fn(),
  };
  const saved = dueCards.map((c) => ({ word: c.itemKey, savedAt: 1 }));
  render(
    <AppStateProvider
      {...providerProps}
      saved={{
        ...providerProps.saved,
        saved: new Set(saved.map((s) => s.word)),
        savedList: saved,
      }}
    >
      <ReviewPage
        settings={{
          enabledFacets: ["meaningRecognition", "soundRecognition"],
          randomOrder: false,
          includeSubchars: false,
          sessionSize: null,
          autoSpeak: false,
        }}
        dueCards={dueCards}
        cards={toCards([...dueCards, ...others])}
        inferenceWords={[]}
        clusters={[]}
        sweepComponents={[]}
        phoneticComponents={[]}
        randomFont={false}
        {...spies}
      />
    </AppStateProvider>,
  );
  return spies;
}
const skip = () => fireEvent.click(screen.getByRole("button", { name: "Skip" }));

describe("ReviewPage", () => {
  it("skipping goes through every card and ends the session", () => {
    const { onComplete, onGrade } = open([meaning("你好"), meaning("朋友")]);
    skip();
    expect(onComplete).not.toHaveBeenCalled();
    skip();
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onGrade).not.toHaveBeenCalled();
    expect(screen.getByText("All caught up.")).toBeTruthy();
  });

  it("look-alikes of a leech are asked once and can be left behind", () => {
    const { onComplete } = open([meaning("己", 6)], [meaning("已")]);
    fireEvent.click(screen.getByRole("button", { name: /got it|continue|next/i }));
    skip();
    expect(onComplete).not.toHaveBeenCalled();
    skip();
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
