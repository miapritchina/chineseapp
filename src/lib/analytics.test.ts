import { describe, expect, it } from "vitest";
import { sessionSurface } from "../hooks/usePracticeSession";
import { activeSurface, isOpaqueErrorEvent, type SurfaceInput } from "./analytics";

const base: SurfaceInput = {
  page: "words",
  half: "words",
  session: null,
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

  it("splits Practice into its own screen and what runs over it", () => {
    const practice: SurfaceInput = { ...base, page: "practice" };
    expect(activeSurface(practice)).toBe("review_launch");
    expect(activeSurface({ ...practice, session: "sift" })).toBe("sift");
    expect(activeSurface({ ...base, session: "sift" })).toBe("home");
  });

  it("a game on the review screen counts as the game", () => {
    const settings = {} as never;
    expect(sessionSurface({ kind: "review", settings })).toBe("review");
    expect(sessionSurface({ kind: "sweep", settings, components: [] })).toBe("game:sweep");
    expect(sessionSurface({ kind: "game", game: "chain" })).toBe("game:chain");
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
