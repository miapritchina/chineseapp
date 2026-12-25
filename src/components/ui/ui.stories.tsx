import type { Meta, StoryObj } from "@storybook/react-vite";
import { EmptyState } from "./EmptyState";
import { Gloss } from "./Gloss";
import { PageHeader } from "./PageHeader";
import { SpeakButton } from "./SpeakButton";

const meta = {
  title: "Primitives/PageHeader",
  component: PageHeader,
  parameters: { layout: "fullscreen" },
  args: { onBack: () => {} },
} satisfies Meta<typeof PageHeader>;
export default meta;
type Story = StoryObj<typeof meta>;

export const BackOnly: Story = {};
export const WithControls: Story = {
  args: { actions: <SpeakButton text="你好" />, onSkip: () => {}, help: "What to do here." },
};

export const EmptyStates: StoryObj = {
  render: () => (
    <>
      <EmptyState title="All caught up." hint="Save a new word to add it to the review queue." />
      <EmptyState title="No matches." />
    </>
  ),
};

export const Glosses: StoryObj = {
  render: () => (
    <>
      <Gloss defs={["cloud"]} />
      <Gloss defs={["to learn", "to study", "to follow the example of"]} />
    </>
  ),
};
