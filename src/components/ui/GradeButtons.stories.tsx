import type { Meta, StoryObj } from "@storybook/react-vite";
import { GradeButtons } from "./GradeButtons";

const meta = {
  title: "Primitives/GradeButtons",
  component: GradeButtons,
  args: { onPick: () => {} },
} satisfies Meta<typeof GradeButtons>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const GoodPicked: Story = { args: { picked: "Good" } };
export const Two: Story = { args: { two: true } };
