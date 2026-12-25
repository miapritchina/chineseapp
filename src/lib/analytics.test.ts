import { describe, expect, it } from "vitest";
import { activeSurface, isOpaqueErrorEvent, type SurfaceInput } from "./analytics";

const base: SurfaceInput = {
  page: "words",
  half: "words",
  gameOpen: null,
  reviewGame: null,
  reviewLaunched: false,
  learn: false,
  sift: false,
  focus: false,
};

describe("activeSurface", () => {
  it("home by default, explore for the Components half", () => {
    expect(activeSurface(base)).toBe("home");
    expect(activeSurface({ ...base, half: "components" })).toBe("explore");
  });

  it("names every full-screen page", () => {
    expect(activeSurface({ ...base, page: "cards" })).toBe("flashcards");
    expect(activeSurface({ ...base, page: "sentence" })).toBe("sentence");
    expect(activeSurface({ ...base, page: "classic" })).toBe("classic");
    expect(activeSurface({ ...base, page: "dao" })).toBe("dao");
    expect(activeSurface({ ...base, page: "stats" })).toBe("stats");
  });

  it("splits Practice into launch screen, modes and games", () => {
    const r: SurfaceInput = { ...base, page: "practice" };
    expect(activeSurface(r)).toBe("review_launch");
    expect(activeSurface({ ...r, reviewLaunched: true })).toBe("review");
    expect(activeSurface({ ...r, learn: true })).toBe("learn");
    expect(activeSurface({ ...r, sift: true })).toBe("sift");
    expect(activeSurface({ ...r, focus: true })).toBe("focus");
    expect(activeSurface({ ...r, gameOpen: "chain" })).toBe("game:chain");
  });

  it("a game run inside a review session counts as the game", () => {
    expect(
      activeSurface({ ...base, page: "practice", reviewLaunched: true, reviewGame: "newWords" }),
    ).toBe("game:newWords");
  });
});

describe("isOpaqueErrorEvent", () => {
  it("a bare error event with no error and no message is opaque", () => {
    expect(isOpaqueErrorEvent({})).toBe(true);
    expect(isOpaqueErrorEvent({ error: null, message: "" })).toBe(true);
  });

  it("a third-party script's masked error is opaque", () => {
    expect(isOpaqueErrorEvent({ error: null, message: "Script error." })).toBe(true);
  });

  it("a real uncaught exception is not", () => {
    expect(isOpaqueErrorEvent({ error: new Error("boom"), message: "boom" })).toBe(false);
    expect(isOpaqueErrorEvent({ error: null, message: "ReferenceError: x is not defined" })).toBe(
      false,
    );
  });
});
