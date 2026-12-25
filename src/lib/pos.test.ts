import { describe, expect, it } from "vitest";
import { wordType } from "./pos";
import type { Word } from "./types";

const word = (w: string, def: string) => ({ word: w, definitions: [def] }) as Word;

describe("wordType", () => {
  it("names the type in full", () => {
    expect(wordType(word("学习", "to learn"))).toBe("verb");
    expect(wordType(word("电影", "movie"))).toBe("noun");
    expect(wordType(word("白", "white"))).toBe("adjective");
  });

  it("stays silent where noun would be a guess", () => {
    expect(wordType(word("云", "cloud"))).toBeNull();
  });
});
