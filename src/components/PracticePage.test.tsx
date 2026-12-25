import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PracticePage } from "./PracticePage";

const all = <K extends string>(keys: K[], on: boolean) =>
  Object.fromEntries(keys.map((k) => [k, on])) as Record<K, boolean>;

function renderPage(props: Partial<Parameters<typeof PracticePage>[0]> = {}) {
  const handlers = {
    onJustStart: vi.fn(),
    onStart: vi.fn(),
    onOpenDeck: vi.fn(),
    onPlay: vi.fn(),
  };
  render(
    <PracticePage
      nextWord="云"
      facetCounts={{ meaningRecognition: 5, clozeChar: 2 }}
      decksReady={all(["learn", "sift", "focus", "flashcards"], true)}
      gamesReady={all(
        ["context", "partners", "chain", "forge", "pairs", "sweep", "newWords"],
        true,
      )}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

beforeEach(() => localStorage.clear());

describe("PracticePage", () => {
  it("one tap starts the usual session", () => {
    const { onJustStart } = renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Just start/ }));
    expect(onJustStart).toHaveBeenCalled();
  });

  it("a drill starts alone, and one with nothing due can't start", () => {
    const { onStart } = renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Recognition/ }));
    expect(onStart.mock.calls[0][0].enabledFacets).toEqual([
      "meaningRecognition",
      "soundRecognition",
    ]);
    const write = screen.getByRole("button", { name: /Write/ }) as HTMLButtonElement;
    expect(write.disabled).toBe(true);
    expect(write.textContent).toContain("nothing due");
  });

  it("keeps session settings behind the card count and saves them", () => {
    renderPage();
    expect(screen.queryByRole("switch")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Session settings" }));
    fireEvent.click(screen.getByRole("switch", { name: /Shuffle/ }));
    fireEvent.change(screen.getByRole("slider"), { target: { value: "105" } });
    expect(screen.getByRole("button", { name: "Session settings" }).textContent).toBe("all due");
    expect(JSON.parse(localStorage.getItem("chinese.reviewSettings")!)).toMatchObject({
      randomOrder: true,
      sessionSize: null,
    });
  });

  it("the last drill in Just start can't be switched off", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Session settings" }));
    const recognition = screen.getByRole("switch", { name: /Recognition/ });
    fireEvent.click(recognition);
    expect(recognition.getAttribute("aria-checked")).toBe("true");
  });

  it("says so when there is nothing to do", () => {
    renderPage({
      nextWord: null,
      decksReady: all(["learn", "sift", "focus", "flashcards"], false),
    });
    const start = screen.getByRole("button", { name: /All caught up/ }) as HTMLButtonElement;
    expect(start.disabled).toBe(true);
  });
});
