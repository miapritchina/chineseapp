import type { Meta, StoryObj } from "@storybook/react-vite";
import { DaoPage } from "./DaoPage";
import type { DaoText } from "../lib/daodejing";

const sample: DaoText = {
  chapters: [
    {
      n: 1,
      lines: [{ zh: "上善若水。", en: "The highest good is like water." }],
      legge: ["The highest excellence is like (that of) water."],
    },
  ],
  glosses: {
    上: { s: "上", r: [["shàng", "above, top; highest, best"]] },
    善: { s: "善", r: [["shàn", "good; good at; to treat as good"]] },
    若: { s: "若", r: [["ruò", "like, as if; if; seems"]] },
    水: { s: "水", r: [["shuǐ", "water"]] },
  },
};

const meta = {
  title: "Pages/DaoPage",
  component: DaoPage,
  parameters: { layout: "fullscreen" },
  args: {
    data: sample,
    marks: new Map(),
    onSetDone: () => {},
    onOpenChar: () => {},
    onClose: () => {},
  },
} satisfies Meta<typeof DaoPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Excerpt: Story = {};
export const Finished: Story = {
  args: { marks: new Map([["1.1", { done: true, updatedAt: 1 }]]) },
};
export const Loading: Story = { args: { data: null } };
