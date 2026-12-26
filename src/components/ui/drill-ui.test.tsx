import { afterEach, describe, expect, it, vi } from "vitest";
import { createRef } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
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

const writer = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("hanzi-writer", () => ({ default: writer }));

describe("HanziGlyph", () => {
  afterEach(() => writer.create.mockReset());

  it("animate: shows the character, then draws it, and replays via ref", async () => {
    const animateCharacter = vi.fn();
    writer.create.mockReturnValue({ animateCharacter });
    const ref = createRef<HanziGlyphHandle>();
    const { container } = render(<HanziGlyph ref={ref} char="好" mode="animate" />);
    expect(container.querySelector(".zh")?.textContent).toBe("好");
    await waitFor(() => expect(animateCharacter).toHaveBeenCalledTimes(1));
    expect(container.querySelector(".zh")).toBeNull();
    ref.current?.replay();
    expect(animateCharacter).toHaveBeenCalledTimes(2);
  });

  it("animate: goes back to the plain character without stroke data", async () => {
    writer.create.mockImplementation((_el, _char, opts) => {
      opts.onLoadCharDataError();
      return { animateCharacter: vi.fn() };
    });
    const { container } = render(<HanziGlyph char="好" mode="animate" />);
    await waitFor(() => expect(writer.create).toHaveBeenCalled());
    expect(container.querySelector(".zh")?.textContent).toBe("好");
  });

  it("quiz: forwards onComplete mistakes", async () => {
    const quiz = vi.fn();
    writer.create.mockReturnValue({ quiz, cancelQuiz: vi.fn() });
    const onComplete = vi.fn();
    render(<HanziGlyph char="好" mode="quiz" onComplete={onComplete} />);
    await waitFor(() => expect(quiz).toHaveBeenCalledTimes(1));
    quiz.mock.calls[0][0].onComplete({ totalMistakes: 2 });
    expect(onComplete).toHaveBeenCalledWith(2);
  });

  it("quiz: reports missing stroke data instead of waiting forever", async () => {
    writer.create.mockImplementation((_el, _char, opts) => {
      opts.onLoadCharDataError();
      return { quiz: vi.fn(), cancelQuiz: vi.fn() };
    });
    const onError = vi.fn();
    render(<HanziGlyph char="好" mode="quiz" onError={onError} />);
    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
  });
});
