import { beforeEach, describe, expect, it } from "vitest";
import { useUIStore } from "./uiStore";

beforeEach(() => useUIStore.setState({ query: "", page: "words", half: "words" }));

describe("useUIStore", () => {
  it("updates query", () => {
    useUIStore.getState().setQuery("nǐ");
    expect(useUIStore.getState().query).toBe("nǐ");
  });

  it("keeps the Words half while other pages open", () => {
    useUIStore.getState().setHalf("components");
    useUIStore.getState().setPage("practice");
    useUIStore.getState().setPage("words");
    expect(useUIStore.getState().half).toBe("components");
  });
});
