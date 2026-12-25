import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { AppStateProvider } from "../state/contexts";
import { providerProps } from "../../.storybook/fixtures";
import {
  bookChapters,
  isDone,
  ownChapters,
  resumeChapter,
  type DaoMark,
  type DaoText,
  type HatcherBook,
} from "../lib/daodejing";
import { DaoPage } from "./DaoPage";

const TEXT: DaoText = {
  chapters: [
    { n: 1, lines: [{ zh: "萬惡。" }, { zh: "惡萬。", readings: { "0": "wù" } }] },
    { n: 2, lines: [{ zh: "萬。" }] },
  ],
  pinyin: { 萬: "wàn", 惡: "è" },
  simplified: { 萬: "万", 惡: "恶" },
  mathews: { "0001": "萬", "0002": "惡" },
};

const BOOK: HatcherBook = {
  chapters: [
    {
      n: 1,
      lines: [
        {
          tag: "a",
          en: "All evil.",
          note: "A note.",
          words: [
            ["0001", "wàn", "all"],
            ["0002", "è", "evil"],
          ],
        },
        {
          tag: "b",
          en: "Hate all.",
          words: [
            ["0002", "wù", "to hate"],
            ["0001", "wàn", "everything"],
          ],
        },
      ],
    },
    { n: 2, lines: [{ tag: "a", en: "All.", words: [["0001", "wàn", "the whole"]] }] },
  ],
};

const own = ownChapters(TEXT);
const imported = bookChapters(TEXT, BOOK);
const mark = (done: boolean, updatedAt: number): DaoMark => ({ done, updatedAt });

function renderPage({ marks = new Map<string, DaoMark>(), withBook = true } = {}) {
  const onSetDone = vi.fn();
  render(
    <AppStateProvider {...providerProps}>
      <DaoPage
        chapters={withBook ? imported : own}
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
  it("shows the book's meaning for each occurrence and its footnote", () => {
    renderPage();
    for (const senses of ["all", "evil", "to hate", "everything"]) {
      expect(screen.queryByText(senses)).not.toBeNull();
    }
    expect(screen.queryByText("A note.")).not.toBeNull();
  });

  it("repeats the chapter at the end, each line over the same translation", () => {
    renderPage();
    const recap = within(screen.getByRole("region", { name: "The whole chapter" }));
    expect(recap.getByText("万恶").nextSibling?.textContent).toBe("All evil.");
    expect(recap.getByText("恶万").nextSibling?.textContent).toBe("Hate all.");
    expect(screen.getAllByText("All evil.")).toHaveLength(2);
  });

  it("without the book shows only the Chinese", () => {
    renderPage({ withBook: false });
    expect(screen.queryAllByText("万").length).toBeGreaterThan(0);
    expect(screen.queryByRole("region", { name: "The whole chapter" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Mark as finished" })).toBeNull();
  });

  it("marks and unmarks a line", () => {
    const { onSetDone } = renderPage({ marks: new Map([["1.b", mark(true, 5)]]) });
    fireEvent.click(screen.getByRole("button", { name: "Mark as finished" }));
    expect(onSetDone).toHaveBeenLastCalledWith("1.a", true);
    fireEvent.click(screen.getByRole("button", { name: "Finished" }));
    expect(onSetDone).toHaveBeenLastCalledWith("1.b", false);
  });

  it("switches to traditional characters", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Traditional characters" }));
    expect(screen.queryAllByText("萬惡").length).toBeGreaterThan(0);
  });

  it("opens the chapter grid from the title and jumps", () => {
    renderPage({
      marks: new Map([
        ["1.a", mark(true, 5)],
        ["1.b", mark(true, 6)],
      ]),
    });
    fireEvent.click(screen.getByRole("button", { name: "Chapter 2. Choose a chapter" }));
    fireEvent.click(screen.getByRole("button", { name: "Chapter 1, finished" }));
    expect(screen.queryByText("to hate")).not.toBeNull();
    expect(screen.queryByRole("group", { name: "Chapters" })).toBeNull();
  });
});

describe("marks", () => {
  it("made before the import still count after it", () => {
    const marks = new Map([["1.2", mark(true, 1)]]);
    expect(imported[0].lines.map((l) => isDone(l, marks))).toEqual([false, true]);
    marks.set("1.b", mark(false, 2));
    expect(isDone(imported[0].lines[1], marks)).toBe(false);
  });

  it("resume at 1, in an unfinished chapter, or past a finished one", () => {
    expect(resumeChapter(own, new Map())).toBe(1);
    expect(resumeChapter(own, new Map([["1.1", mark(true, 1)]]))).toBe(1);
    const all: Array<[string, DaoMark]> = [
      ["1.1", mark(true, 1)],
      ["1.2", mark(true, 2)],
    ];
    expect(resumeChapter(own, new Map(all))).toBe(2);
    expect(resumeChapter(own, new Map([...all, ["1.1", mark(false, 3)]]))).toBe(1);
  });
});
