import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useUIStore } from "../state/uiStore";
import { useNavigation } from "./useNavigation";

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  history.replaceState(null, "", "/#/");
  useUIStore.setState({ page: "words", half: "words" });
});

describe("useNavigation", () => {
  it("a shared word link opens its page, and Back leaves the Words tab", async () => {
    history.replaceState(null, "", "/#/w/%E5%A5%BD");
    const { result } = renderHook(() => useNavigation());
    expect(result.current.entity).toEqual({ kind: "word", key: "好" });
    act(() => result.current.back());
    expect(result.current.entity).toBeNull();
    await waitFor(() => expect(location.hash).toBe(""));
    expect(result.current.page).toBe("words");
  });

  it("follows the address, also the old one of the Components half", async () => {
    const { result } = renderHook(() => useNavigation());
    act(() => void (location.hash = "#/dao"));
    await waitFor(() => expect(result.current.page).toBe("dao"));
    expect(result.current.tab).toBe("read");
    act(() => void (location.hash = "#/explore"));
    await waitFor(() => expect(result.current.page).toBe("words"));
    expect(useUIStore.getState().half).toBe("components");
  });

  it("one character opens as a character, more as a word", () => {
    const { result } = renderHook(() => useNavigation());
    act(() => result.current.openEntity("好"));
    act(() => result.current.openEntity("你好"));
    expect(result.current.entity).toEqual({ kind: "word", key: "你好" });
    expect(result.current.entityDepth).toBe(2);
  });
});
