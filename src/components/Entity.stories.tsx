import type { Meta, StoryObj } from "@storybook/react-vite";
import { Entity } from "./Entity";

const meta = {
  title: "Primitives/Entity",
  component: Entity,
  args: { itemKey: "你好", size: 84 },
  argTypes: {
    size: { control: { type: "range", min: 24, max: 330 } },
    onTap: { control: false },
    word: { control: false },
  },
} satisfies Meta<typeof Entity>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithMeaning: Story = { args: { meaning: true } };
export const Hero: Story = { args: { itemKey: "请", size: 218 } };
export const Small: Story = { args: { itemKey: "发展中国家", size: 42 } };
export const Asked: Story = { args: { pinyin: "hide", tone: "gold" } };
export const Right: Story = { args: { tone: "right" } };
export const Wrong: Story = { args: { tone: "wrong" } };
export const Tappable: Story = { args: { onTap: () => {} } };
