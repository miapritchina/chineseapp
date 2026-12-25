import { afterEach, describe, expect, it, vi } from "vitest";
import { createRef } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { GradeButtons } from "./GradeButtons";
import { DrillShell } from "./DrillShell";
import { DrillHelp } from "./DrillHelp";
import { HanziGlyph, type HanziGlyphHandle } from "./HanziGlyph";

describe("GradeButtons", () => {
  it("offers the same three words everywhere and stops propagation", () => {
    const onPick = vi.fn();
    const onParent = vi.fn();
    render(
      <div onClick={onParent}>
        <GradeButtons onPick={onPick} />
      </div>,
    );
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Forgot",
      "Knew it",
      "Confident",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Knew it" }));
    expect(onPick).toHaveBeenCalledWith("Good");
    expect(onParent).not.toHaveBeenCalled();
  });

  it("two: only Forgot and Knew it", () => {
    const onPick = vi.fn();
    render(<GradeButtons two onPick={onPick} />);
    expect(screen.getAllByRole("button")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Forgot" }));
    expect(onPick).toHaveBeenCalledWith("Again");
  });

  it("marks the picked rating", () => {
    render(<GradeButtons onPick={() => {}} picked="Easy" />);
    const pressed = screen.getAllByRole("button", { pressed: true });
    expect(pressed.map((b) => b.textContent)).toEqual(["Confident"]);
  });
});

describe("DrillShell", () => {
  it("wires back + skip and shows no title or counter", () => {
    const onClose = vi.fn();
    const onSkip = vi.fn();
    render(
      <DrillShell label="Recognition" onClose={onClose} onSkip={onSkip}>
        <div>body</div>
      </DrillShell>,
    );
    expect(screen.getByRole("region", { name: "Recognition" })).toBeTruthy();
    expect(screen.queryByText("Recognition")).toBeNull();
    expect(screen.queryByRole("progressbar")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSkip).toHaveBeenCalledTimes(1);
  });
});

describe("DrillHelp", () => {
  it("hides the instructions until the ? is tapped, then closes on Escape", () => {
    render(<DrillHelp>Tap to reveal, then rate it.</DrillHelp>);
    expect(screen.queryByText("Tap to reveal, then rate it.")).toBeNull();

    const btn = screen.getByRole("button", { name: "How this works" });
    fireEvent.click(btn);
    expect(screen.getByText("Tap to reveal, then rate it.")).toBeTruthy();
    expect(btn.getAttribute("aria-expanded")).toBe("true");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText("Tap to reveal, then rate it.")).toBeNull();
    expect(btn.getAttribute("aria-expanded")).toBe("false");
  });

  it("renders inside a PageHeader-style DrillShell and toggles", () => {
    render(
      <DrillShell
        label="Recognition"
        onClose={() => {}}
        onSkip={() => {}}
        help="Tap the card to reveal pinyin and meaning."
      >
        <div>body</div>
      </DrillShell>,
    );
    expect(screen.queryByText("Tap the card to reveal pinyin and meaning.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "How this works" }));
    expect(screen.getByText("Tap the card to reveal pinyin and meaning.")).toBeTruthy();
  });
});

describe("HanziGlyph", () => {
  afterEach(() => {
    delete (window as unknown as { HanziWriter?: unknown }).HanziWriter;
    vi.restoreAllMocks();
  });

  it("animate: creates the writer, animates, and replays via ref", () => {
    const animateCharacter = vi.fn();
    const create = vi.fn(() => ({ animateCharacter }));
    (window as unknown as { HanziWriter: unknown }).HanziWriter = { create };

    const ref = createRef<HanziGlyphHandle>();
    render(<HanziGlyph ref={ref} char="好" mode="animate" />);
    expect(create).toHaveBeenCalledTimes(1);
    expect(animateCharacter).toHaveBeenCalledTimes(1);
    ref.current?.replay();
    expect(animateCharacter).toHaveBeenCalledTimes(2);
  });

  it("animate: paints a text fallback when HanziWriter is absent", () => {
    const { container } = render(<HanziGlyph char="好" mode="animate" />);
    const fb = container.querySelector(".zh");
    expect(fb?.textContent).toBe("好");
  });

  it("quiz: runs quiz and forwards onComplete mistakes", () => {
    let completeCb: ((info: { totalMistakes: number }) => void) | undefined;
    const quiz = vi.fn((opts) => {
      completeCb = opts.onComplete;
    });
    const create = vi.fn(() => ({ quiz, cancelQuiz: vi.fn() }));
    (window as unknown as { HanziWriter: unknown }).HanziWriter = { create };

    const onComplete = vi.fn();
    render(<HanziGlyph char="好" mode="quiz" onComplete={onComplete} />);
    expect(quiz).toHaveBeenCalledTimes(1);
    completeCb?.({ totalMistakes: 2 });
    expect(onComplete).toHaveBeenCalledWith(2);
  });

  it("quiz: reports onError when HanziWriter is absent", () => {
    const onError = vi.fn();
    render(<HanziGlyph char="好" mode="quiz" onError={onError} />);
    expect(onError).toHaveBeenCalledWith("Hanzi Writer not loaded.");
  });
});
