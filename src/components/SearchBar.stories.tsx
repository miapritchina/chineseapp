import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { SearchBar } from "./SearchBar";

function Harness({ initialValue = "" }: { initialValue?: string }) {
  const [value, setValue] = useState(initialValue);
  return (
    <SearchBar
      value={value}
      onChange={setValue}
      placeholder="汉字, pinyin or English"
      label="Search words"
    />
  );
}

const meta = {
  title: "Words/SearchBar",
  component: SearchBar,
  parameters: { layout: "padded" },
} satisfies Meta<typeof SearchBar>;
export default meta;

export const Empty: StoryObj = { render: () => <Harness /> };
export const WithQuery: StoryObj = { render: () => <Harness initialValue="你好" /> };
