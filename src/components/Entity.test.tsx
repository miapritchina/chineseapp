import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import type { ReactNode } from "react";
import { AppStateProvider } from "../state/contexts";
import type { Word } from "../lib/types";
import { Entity } from "./Entity";

const HAO: Word = {
  word: "好",
  pinyin: "hǎo",
  searchablePinyin: "hao",
  definitions: ["good", "fine"],
  hsk: 1,
  rank: 1,
  simp: "好",
  chars: ["好"],
};

function wrap(ui: ReactNode) {
  return render(
    <AppStateProvider
      saved={{
        saved: new Set(),
        savedList: [],
        learned: new Set(),
        wrote: new Set(),
        review: new Set(),
        getStatus: () => null,
        setStatus: vi.fn(),
      }}
      dict={{
        findWord: (k) => (k === "好" ? HAO : null),
        ensureCached: async () => {},
        search: async () => [],
        error: null,
      }}
      chars={{ chars: {}, ready: true }}
      auth={{
        user: null,
        loading: false,
        signInWithEmail: async () => ({ error: null }),
        signOut: async () => {},
      }}
    >
      {ui}
    </AppStateProvider>,
  );
}

describe("Entity", () => {
  it("draws the characters with their pinyin above", () => {
    const { container } = wrap(<Entity word={HAO} size={84} />);
    const [py, zh] = [...container.querySelector(".entity")!.children];
    expect(py.textContent).toBe("hǎo");
    expect(zh.textContent).toBe("好");
    expect(container.querySelector(".entity-meaning")).toBeNull();
  });

  it("shows the first meaning when asked", () => {
    const { container } = wrap(<Entity word={HAO} size={84} meaning />);
    expect(container.querySelector(".entity-meaning")?.textContent).toBe("good");
  });

  it("hidden pinyin keeps its line; none leaves it out", () => {
    const hidden = wrap(<Entity word={HAO} size={84} pinyin="hide" />).container;
    expect(hidden.querySelector(".py")?.className).toContain("is-hidden");
    const none = wrap(<Entity word={HAO} size={84} pinyin="none" />).container;
    expect(none.querySelector(".py")).toBeNull();
  });

  it("looks its reading up from the key, unless one is given", () => {
    expect(wrap(<Entity itemKey="好" size={60} />).container.textContent).toBe("hǎo好");
    expect(wrap(<Entity itemKey="好" size={60} pinyinText="hào" />).container.textContent).toBe(
      "hào好",
    );
  });

  it("is a button that names its key and doesn't tap the card under it", () => {
    const onTap = vi.fn();
    const onCard = vi.fn();
    wrap(
      <div onClick={onCard}>
        <Entity word={HAO} size={84} onTap={onTap} />
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: /好/ }));
    expect(onTap).toHaveBeenCalledWith("好");
    expect(onCard).not.toHaveBeenCalled();
  });

  it("is plain text without onTap", () => {
    wrap(<Entity word={HAO} size={84} />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
