import type { Meta, StoryObj } from "@storybook/react-vite";
import { ComponentTable } from "./ComponentTable";
import { PHONETIC_COMPONENTS } from "../../.storybook/fixtures";

const meta = {
  title: "Words/ComponentTable",
  component: ComponentTable,
  parameters: { layout: "fullscreen" },
  args: {
    components: PHONETIC_COMPONENTS,
    scope: "all",
    query: "",
    onOpenChar: () => {},
    onOpenWord: () => {},
  },
} satisfies Meta<typeof ComponentTable>;
export default meta;
type Story = StoryObj<typeof meta>;

export const All: Story = {};
export const Mine: Story = { args: { scope: "mine" } };
export const Searched: Story = { args: { query: "青" } };
