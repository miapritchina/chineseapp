import type { Meta, StoryObj } from "@storybook/react-vite";
import { CombinedRecognitionCard } from "./CombinedRecognitionCard";
import { DrillShell } from "./ui/DrillShell";
import { WORDS, CHARS } from "../../.storybook/fixtures";

const meta = {
  title: "Practice/CombinedRecognitionCard",
  component: CombinedRecognitionCard,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <DrillShell label="Recognition" onClose={() => {}} onSkip={() => {}}>
        <Story />
      </DrillShell>
    ),
  ],
  args: {
    itemKey: "你好",
    itemKind: "word",
    word: WORDS["你好"],
    charData: undefined,
    onGraded: () => {},
  },
} satisfies Meta<typeof CombinedRecognitionCard>;
export default meta;
type Story = StoryObj<typeof meta>;

// Tap to reveal, then grade sound and meaning.
export const Word: Story = {};
export const SingleChar: Story = {
  args: { itemKey: "请", word: WORDS["请"], charData: CHARS["请"] },
};
