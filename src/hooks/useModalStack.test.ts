import { beforeEach, describe, expect, it } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useModalStack } from "./useModalStack";

beforeEach(() => history.pushState(null, "", "/#/dao"));

describe("useModalStack", () => {
  it("close returns the URL to the page under the sheet, however deep", async () => {
    const { result } = renderHook(() => useModalStack());
    act(() => result.current.push({ kind: "word", key: "电视" }));
    act(() => result.current.push({ kind: "char", key: "电" }));
    expect(location.hash).toContain("#/c/");
    act(() => result.current.close());
    expect(result.current.stack).toHaveLength(0);
    await waitFor(() => expect(location.hash).toBe("#/dao"));
  });

  it("pop and close from one key press don't leave the page", async () => {
    const { result } = renderHook(() => useModalStack());
    act(() => result.current.push({ kind: "word", key: "电视" }));
    act(() => {
      result.current.pop();
      result.current.close();
    });
    await waitFor(() => expect(location.hash).toBe("#/dao"));
    await new Promise((r) => setTimeout(r, 50));
    expect(location.hash).toBe("#/dao");
  });
});
