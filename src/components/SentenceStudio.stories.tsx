import type { Meta, StoryObj } from "@storybook/react-vite";
import { SentenceStudio } from "./SentenceStudio";

// Signed out: the draft and saved sentences stay local, and the word bank
// comes from the fixture's saved words.
const meta = {
  title: "Read/SentenceStudio",
  component: SentenceStudio,
  parameters: { layout: "fullscreen" },
  args: { userId: null, onClose: () => {} },
} satisfies Meta<typeof SentenceStudio>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
