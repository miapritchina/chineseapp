import type { Meta, StoryObj } from "@storybook/react-vite";
import { EntityPage } from "./EntityPage";
import { PHONETIC_BY_CHAR } from "../../.storybook/fixtures";

const meta = {
  title: "Words/EntityPage",
  component: EntityPage,
  parameters: { layout: "fullscreen" },
  args: {
    itemKey: "你好",
    phonetics: PHONETIC_BY_CHAR,
    onBack: () => {},
    onOpenWord: () => {},
    onOpenChar: () => {},
  },
} satisfies Meta<typeof EntityPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WordPage: Story = {};
export const CharacterPage: Story = { args: { itemKey: "请" } };
export const ComponentPage: Story = { args: { itemKey: "青" } };
export const OpenedFromAnother: Story = { args: { itemKey: "好", onClose: () => {} } };
