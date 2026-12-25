import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SESSION_SIZE,
  expandFacets,
  loadSettings,
  loadStartSettings,
  saveSettings,
} from "./reviewSettings";

beforeEach(() => localStorage.clear());

describe("review settings", () => {
  it("start with recognition and the default size", () => {
    expect(loadSettings()).toMatchObject({
      enabledFacets: ["meaningRecognition"],
      sessionSize: DEFAULT_SESSION_SIZE,
      autoSpeak: true,
    });
  });

  it("come back as saved, 'all due' included", () => {
    const s = { ...loadSettings(), sessionSize: null, randomOrder: true };
    saveSettings(s);
    expect(loadSettings()).toEqual(s);
  });

  it("drop drills that are no longer part of a session", () => {
    localStorage.setItem(
      "chinese.reviewSettings",
      JSON.stringify({ enabledFacets: ["familySweep", "clozeChar"] }),
    );
    expect(loadSettings().enabledFacets).toEqual(["clozeChar"]);
  });

  it("recognition brings its sound rows along", () => {
    expect(expandFacets(["production"])).toEqual(["production"]);
    expect(loadStartSettings().enabledFacets).toEqual(["meaningRecognition", "soundRecognition"]);
  });
});
