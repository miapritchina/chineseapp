import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { AppStateProvider } from "../state/contexts";
import { providerProps } from "../../.storybook/fixtures";
import { resumeChapter, type DaoMark, type DaoText } from "../lib/daodejing";
import { DaoPage } from "./DaoPage";

const TEXT: DaoText = {
  chapters: [
    {
      n: 1,
      lines: [
        { zh: "萬惡。", en: "All evil." },
        { zh: "惡萬。", en: "Hate all.", readings: { "0": "wù" } },
      ],
      legge: ["Legge one."],
    },
    { n: 2, lines: [{ zh: "萬。", en: "All." }], legge: ["Legge two."] },
  ],
  glosses: {
    萬: { s: "万", r: [["wàn", "all, countless"]] },
    惡: {
      s: "恶",
      r: [
        ["è", "bad, evil"],
        ["wù", "to hate"],
      ],
    },
  },
};

const mark = (done: boolean, updatedAt: number): DaoMark => ({ done, updatedAt });

function renderPage(marks = new Map<string, DaoMark>()) {
  const onSetDone = vi.fn();
  render(
    <AppStateProvider {...providerProps}>
      <DaoPage
        data={TEXT}
        marks={marks}
        onSetDone={onSetDone}
        onOpenChar={vi.fn()}
        onClose={vi.fn()}
      />
    </AppStateProvider>,
  );
  return { onSetDone };
}

beforeEach(() => localStorage.clear());

describe("DaoPage", () => {
  it("repeats the chapter at the end, each line over the same translation", () => {
    renderPage();
    const recap = within(screen.getByRole("region", { name: "The whole chapter" }));
    expect(recap.getByText("万恶。").nextSibling?.textContent).toBe("All evil.");
    expect(recap.getByText("恶万。").nextSibling?.textContent).toBe("Hate all.");
    expect(screen.getAllByText("All evil.")).toHaveLength(2);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("marks and unmarks a line", () => {
    const { onSetDone } = renderPage(new Map([["1.2", mark(true, 5)]]));
    expect(screen.queryByText("1 / 3 lines")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mark as finished" }));
    expect(onSetDone).toHaveBeenLastCalledWith("1.1", true);
    fireEvent.click(screen.getByRole("button", { name: /Finished/, pressed: true }));
    expect(onSetDone).toHaveBeenLastCalledWith("1.2", false);
  });

  it("switches to traditional characters", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "繁體" }));
    expect(screen.queryAllByText("萬惡。").length).toBeGreaterThan(0);
  });

  it("moves to another chapter", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Chapter"), { target: { value: "2" } });
    expect(screen.queryByText("Legge two.")).not.toBeNull();
  });
});

describe("resumeChapter", () => {
  it("starts at 1, stays in an unfinished chapter, moves past a finished one", () => {
    expect(resumeChapter(TEXT, new Map())).toBe(1);
    expect(resumeChapter(TEXT, new Map([["1.1", mark(true, 1)]]))).toBe(1);
    const all: Array<[string, DaoMark]> = [
      ["1.1", mark(true, 1)],
      ["1.2", mark(true, 2)],
    ];
    expect(resumeChapter(TEXT, new Map(all))).toBe(2);
    expect(resumeChapter(TEXT, new Map([...all, ["1.1", mark(false, 3)]]))).toBe(1);
  });
});
