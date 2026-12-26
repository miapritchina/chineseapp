import { useEffect, useRef, useState } from "react";
import type { Word } from "../lib/types";
import { fitSize, zhSize } from "../lib/hanzi";
import { wordType } from "../lib/pos";
import { useResolvedDefs } from "../hooks/useResolvedDefs";
import { useCharsCtx, useDictCtx } from "../state/contexts";
import { HanziGlyph, type HanziGlyphHandle } from "./ui/HanziGlyph";

const CHAR_SIZE = 236;

// Short meanings are set large on one line; long ones become a list.
export function Meanings({ defs }: { defs: string[] }) {
  if (defs.length === 0) return <p className="meanings mut">No dictionary entry.</p>;
  const text = defs.join("; ");
  if (text.length > 110) {
    return (
      <ul className="meanings is-list">
        {defs.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
    );
  }
  const size = text.length <= 26 ? 36 : text.length <= 50 ? 30 : 25;
  return (
    <p className="meanings" style={{ ["--ms" as string]: `${size}px` }}>
      {text}
    </p>
  );
}

// Pinyin, the characters, the word type and every meaning. A single
// character draws its strokes when tapped.
export function WordHero({ itemKey }: { itemKey: string }) {
  const { findWord, ensureCached } = useDictCtx();
  const { chars } = useCharsCtx();
  const [drawing, setDrawing] = useState(false);
  const glyphRef = useRef<HanziGlyphHandle>(null);
  useEffect(() => setDrawing(false), [itemKey]);

  // The page opens before the dictionary answers.
  const [looked, setLooked] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void ensureCached([itemKey]).then(() => !cancelled && setLooked(itemKey));
    return () => {
      cancelled = true;
    };
  }, [itemKey, ensureCached]);

  const row = findWord(itemKey);
  const data = chars[itemKey];
  const defs = useResolvedDefs(
    row?.definitions?.length ? row.definitions : (data?.definitions ?? []),
  );
  const single = [...itemKey].length === 1;
  const type = defs.length > 0 ? wordType({ word: itemKey, definitions: defs } as Word) : null;
  const long = defs.join("; ").length > 110;

  return (
    <div className={`word-hero${long ? " is-left" : ""}`}>
      <div className="entity">
        <span className="py" style={{ ["--p" as string]: 34 }}>
          {row?.pinyin ?? data?.pinyin ?? ""}
        </span>
        {single ? (
          <button
            type="button"
            aria-label={`Show how ${itemKey} is written`}
            onClick={() => (drawing ? glyphRef.current?.replay() : setDrawing(true))}
          >
            {drawing ? (
              <HanziGlyph
                ref={glyphRef}
                char={itemKey}
                mode="animate"
                maxSize={CHAR_SIZE}
                className="strokes"
              />
            ) : (
              <span className="zh" lang="zh-Hans" style={zhSize(CHAR_SIZE)}>
                {itemKey}
              </span>
            )}
          </button>
        ) : (
          <span className="zh" lang="zh-Hans" style={zhSize(fitSize(itemKey, 172))}>
            {itemKey}
          </span>
        )}
      </div>
      {type && <span className="word-type">{type}</span>}
      {(defs.length > 0 || looked === itemKey) && <Meanings defs={defs} />}
    </div>
  );
}
