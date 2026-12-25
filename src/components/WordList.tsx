import { useEffect, useState, type ReactNode } from "react";
import { zhSize } from "../lib/hanzi";
import { useCharsCtx, useDictCtx } from "../state/contexts";
import { resolveCrossRefs, tidyGloss } from "../lib/gloss";
import { Icon } from "./ui/Icon";

interface Props {
  title: ReactNode;
  words: string[];
  // Rows before "More".
  limit?: number;
  onOpen: (word: string) => void;
}

// Small rows that open other pages, under a quiet heading.
export function WordList({ title, words, limit = 6, onOpen }: Props) {
  const { findWord, ensureCached } = useDictCtx();
  const { chars } = useCharsCtx();
  const [all, setAll] = useState(false);
  const shown = all ? words : words.slice(0, limit);
  const key = shown.join(",");
  useEffect(() => {
    if (key) void ensureCached(key.split(","));
  }, [key, ensureCached]);

  if (words.length === 0) return null;
  return (
    <section className="list">
      <h2 className="h">{title}</h2>
      {shown.map((w) => {
        const row = findWord(w) ?? chars[w];
        return (
          <button key={w} type="button" className="list-row" onClick={() => onOpen(w)}>
            <span className="zh" lang="zh-Hans" style={zhSize(42)}>
              {w}
            </span>
            <span className="py">{row?.pinyin ?? ""}</span>
            <span className="gloss">
              {tidyGloss(resolveCrossRefs((row?.definitions ?? []).slice(0, 1), findWord)[0] ?? "")}
            </span>
            <Icon name="next" size={20} />
          </button>
        );
      })}
      {shown.length < words.length && (
        <button type="button" className="btn" onClick={() => setAll(true)}>
          More
        </button>
      )}
    </section>
  );
}
