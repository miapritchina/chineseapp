import { describe, expect, it, vi } from "vitest";
import { pickVoice, firstReading, prefetchSpeech, youdaoUrl } from "./speech";

const v = (name: string, lang: string, localService = true) => ({ name, lang, localService });

describe("pickVoice", () => {
  it("prefers the Enhanced variant over the compact one listed first", () => {
    const voices = [v("Tingting", "zh-CN"), v("Tingting (Enhanced)", "zh-CN")];
    expect(pickVoice(voices)?.name).toBe("Tingting (Enhanced)");
  });

  it("prefers zh-CN over other Chinese regions when quality is equal", () => {
    const voices = [v("Meijia", "zh-TW"), v("Sinji", "zh-HK"), v("Tingting", "zh-CN")];
    expect(pickVoice(voices)?.name).toBe("Tingting");
  });

  it("an Enhanced regional voice still beats a compact zh-CN voice", () => {
    const voices = [v("Tingting", "zh-CN"), v("Meijia (Enhanced)", "zh-TW")];
    expect(pickVoice(voices)?.name).toBe("Meijia (Enhanced)");
  });

  it("normalizes underscore lang tags (zh_CN)", () => {
    const voices = [v("Ting-Ting", "zh_CN")];
    expect(pickVoice(voices)?.name).toBe("Ting-Ting");
  });

  it("ignores non-Chinese voices and returns null when none match", () => {
    expect(pickVoice([v("Samantha", "en-US"), v("Kyoko", "ja-JP")])).toBeNull();
  });

  it("prefers on-device voices as a tiebreaker", () => {
    const voices = [v("Cloud Voice", "zh-CN", false), v("Local Voice", "zh-CN", true)];
    expect(pickVoice(voices)?.name).toBe("Local Voice");
  });
});

describe("youdaoUrl", () => {
  it("URL-encodes the text and pins the language", () => {
    expect(youdaoUrl("你好")).toBe(
      "https://dict.youdao.com/dictvoice?audio=%E4%BD%A0%E5%A5%BD&le=zh",
    );
  });
});

describe("firstReading", () => {
  it("takes the first of multiple readings", () => {
    expect(firstReading("lǐng;lìng")).toBe("lǐng");
  });
  it("passes plain input through", () => {
    expect(firstReading("hǎo")).toBe("hǎo");
  });
});

describe("prefetchSpeech", () => {
  const withFetch = (fn: (calls: string[]) => void, online = true) => {
    const calls: string[] = [];
    const realFetch = window.fetch;
    Object.defineProperty(navigator, "onLine", { value: online, configurable: true });
    window.fetch = ((url: string) => {
      calls.push(String(url));
      return Promise.resolve({});
    }) as unknown as typeof window.fetch;
    try {
      fn(calls);
    } finally {
      window.fetch = realFetch;
      delete (navigator as { onLine?: boolean }).onLine;
    }
  };

  it("fetches each word's MP3 once, skipping blanks", () => {
    withFetch((calls) => {
      prefetchSpeech(["猫", "", "狗"]);
      prefetchSpeech(["猫", "狗"]);
      expect(calls).toEqual([youdaoUrl("猫"), youdaoUrl("狗")]);
    });
  });

  it("does nothing while offline", () => {
    withFetch((calls) => {
      prefetchSpeech(["雨"]);
      expect(calls).toEqual([]);
    }, false);
  });
});

describe("speak fallbacks", () => {
  // A stand-in <audio>: records each src it is given and fails to play
  // any text listed in `missing`.
  const withAudio = async (missing: string[]) => {
    const played: string[] = [];
    const spoken: string[] = [];
    class FakeAudio {
      preload = "";
      onerror: (() => void) | null = null;
      private current = "";
      set src(value: string) {
        this.current = value;
        played.push(value);
      }
      get src() {
        return this.current;
      }
      play() {
        return missing.some((m) => this.current === youdaoUrl(m))
          ? Promise.reject(new Error("no audio"))
          : Promise.resolve();
      }
      pause() {}
    }
    vi.stubGlobal("Audio", FakeAudio);
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      class {
        constructor(public text: string) {}
      },
    );
    vi.stubGlobal("speechSynthesis", {
      speaking: false,
      pending: false,
      getVoices: () => [],
      cancel: () => {},
      speak: (u: { text: string }) => spoken.push(u.text),
    });
    vi.resetModules();
    const fresh = await import("./speech");
    return { played, spoken, fresh };
  };
  const settle = () => new Promise((r) => setTimeout(r, 0));

  it("tries the shorter text in the neural voice before the device voice", async () => {
    const { played, spoken, fresh } = await withAudio(["出问题"]);
    fresh.speak("出问题", "zh-CN", "出");
    await settle();
    expect(played).toEqual([fresh.youdaoUrl("出问题"), fresh.youdaoUrl("出")]);
    expect(spoken).toEqual([]);
    vi.unstubAllGlobals();
  });

  it("falls back to the device voice with the full text when both fail", async () => {
    const { played, spoken, fresh } = await withAudio(["出问题", "出"]);
    fresh.speak("出问题", "zh-CN", "出");
    await settle();
    expect(played).toHaveLength(2);
    expect(spoken).toEqual(["出问题"]);
    vi.unstubAllGlobals();
  });

  it("without an alternative goes straight to the device voice", async () => {
    const { played, spoken, fresh } = await withAudio(["出问题"]);
    fresh.speak("出问题");
    await settle();
    expect(played).toHaveLength(1);
    expect(spoken).toEqual(["出问题"]);
    vi.unstubAllGlobals();
  });
});
