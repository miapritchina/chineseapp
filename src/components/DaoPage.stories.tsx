import type { Meta, StoryObj } from "@storybook/react-vite";
import { DaoPage } from "./DaoPage";
import type { DaoViewChapter } from "../lib/daodejing";

const glyph = (char: string, pinyin: string, senses?: string) => ({
  char,
  simp: char,
  pinyin,
  after: "",
  senses,
});

const withBook: DaoViewChapter[] = [
  {
    n: 1,
    lines: [
      {
        id: "1.a",
        en: "Sample translation of the line",
        note: "A sample footnote.",
        glyphs: [
          glyph("上", "shàng", "above, top; highest"),
          glyph("善", "shàn", "good"),
          glyph("若", "ruò", "like, as if"),
          glyph("水", "shuǐ", "water"),
        ],
      },
    ],
  },
];
const withoutBook = withBook.map((ch) => ({
  ...ch,
  lines: ch.lines.map((l) => ({
    id: l.id,
    glyphs: l.glyphs.map((g) => glyph(g.char, g.pinyin)),
  })),
}));

const book = {
  imported: true,
  signedIn: true,
  state: "idle" as const,
  onImport: () => {},
  onRemove: () => {},
};

const meta = {
  title: "Pages/DaoPage",
  component: DaoPage,
  parameters: { layout: "fullscreen" },
  args: {
    chapters: withBook,
    book,
    marks: new Map(),
    onSetDone: () => {},
    onOpenChar: () => {},
    onClose: () => {},
  },
} satisfies Meta<typeof DaoPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Imported: Story = {};
export const Finished: Story = {
  args: { marks: new Map([["1.a", { done: true, updatedAt: 1 }]]) },
};
export const BeforeImport: Story = {
  args: { chapters: withoutBook, book: { ...book, imported: false } },
};
export const WrongFile: Story = {
  args: { chapters: withoutBook, book: { ...book, imported: false, state: "not_the_book" } },
};
export const Loading: Story = { args: { chapters: null } };
