import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PageHeader } from "./PageHeader";
import { EmptyState } from "./EmptyState";
import { SelectWord } from "./SelectWord";
import { SpeakButton } from "./SpeakButton";

vi.mock("../../lib/speech", () => ({ speak: vi.fn() }));
import { speak } from "../../lib/speech";

describe("PageHeader", () => {
  it("goes back and shows its actions", () => {
    const onBack = vi.fn();
    render(<PageHeader onBack={onBack} actions={<span>act</span>} />);
    expect(screen.getByText("act")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe("EmptyState", () => {
  it("shows a title, and a hint when there is one", () => {
    const { container } = render(<EmptyState title="All caught up." hint="Save a word." />);
    expect(container.textContent).toBe("All caught up.Save a word.");
    expect(render(<EmptyState title="No matches." />).container.querySelector("p")).toBeNull();
  });
});

describe("SelectWord", () => {
  it("shows the chosen option and reports a new one", () => {
    const onChange = vi.fn();
    const options = [
      ["all", "All"],
      ["mine", "Mine"],
    ] as const;
    render(<SelectWord label="Which" value="all" options={options} onChange={onChange} />);
    const select = screen.getByRole("combobox", { name: "Which" });
    expect((select as HTMLSelectElement).value).toBe("all");
    fireEvent.change(select, { target: { value: "mine" } });
    expect(onChange).toHaveBeenCalledWith("mine");
  });
});

describe("SpeakButton", () => {
  it("calls speak(text) and stops propagation", () => {
    const onParentClick = vi.fn();
    render(
      <div onClick={onParentClick}>
        <SpeakButton text="你好" />
      </div>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(speak).toHaveBeenCalledWith("你好");
    expect(onParentClick).not.toHaveBeenCalled();
  });
});
