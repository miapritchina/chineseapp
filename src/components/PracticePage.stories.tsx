import type { Meta, StoryObj } from "@storybook/react-vite";
import { PracticePage } from "./PracticePage";

const meta = {
  title: "Practice/PracticePage",
  component: PracticePage,
  parameters: { layout: "fullscreen" },
  args: {
    nextWord: "中国",
    facetCounts: { meaningRecognition: 5, reverseRecognition: 4, clozeChar: 2, production: 1 },
    decksReady: { learn: true, sift: true, focus: false, flashcards: true },
    gamesReady: {
      context: true,
      partners: true,
      chain: true,
      forge: true,
      pairs: true,
      sweep: true,
      newWords: false,
    },
    onJustStart: () => {},
    onStart: () => {},
    onOpenDeck: () => {},
    onPlay: () => {},
  },
} satisfies Meta<typeof PracticePage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const NothingDue: Story = {
  args: {
    nextWord: null,
    facetCounts: {},
    decksReady: { learn: false, sift: false, focus: false, flashcards: true },
  },
};
