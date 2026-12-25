import type { Meta, StoryObj } from "@storybook/react-vite";
import { SavedShelf } from "./SavedShelf";

// Data comes from the fixture AppStateProvider (see .storybook/preview):
// 你好 + 请 saved, 中国 learned.
const meta = {
  title: "Words/SavedShelf",
  component: SavedShelf,
  parameters: { layout: "fullscreen" },
  args: { onOpenWord: () => {}, onOpenChar: () => {}, sortMode: "recent" },
} satisfies Meta<typeof SavedShelf>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
