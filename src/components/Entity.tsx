import type { Word } from "../lib/types";
import { pinyinSize, zhSize } from "../lib/hanzi";
import { useCharsCtx, useDictCtx } from "../state/contexts";
import { useResolvedDefs } from "../hooks/useResolvedDefs";

export type EntityTone = "gold" | "right" | "wrong" | "off";

interface Props {
  word?: Word | null;
  itemKey?: string;
  // Character size in layout units (styles.css → --u).
  size: number;
  // "hide" keeps the line's height, for a drill that shows it later.
  pinyin?: "show" | "hide" | "none";
  // Overrides the dictionary reading, e.g. one taken from a sentence.
  pinyinText?: string;
  meaning?: boolean;
  tone?: EntityTone;
  // How many columns of a words grid it takes: one per character.
  columns?: number;
  className?: string;
  ariaLabel?: string;
  disabled?: boolean;
  onTap?: (key: string) => void;
}

// One character or word as the whole app draws it: red pinyin above, the
// characters, the first meaning below when asked for. It looks up its own
// reading and meaning.
export function Entity({
  word,
  itemKey,
  size,
  pinyin = "show",
  pinyinText,
  meaning = false,
  tone,
  columns,
  className,
  ariaLabel,
  disabled,
  onTap,
}: Props) {
  const { findWord } = useDictCtx();
  const { chars } = useCharsCtx();

  const key = word?.word ?? itemKey ?? "";
  const row = word ?? findWord(key);
  const charData = chars[key];
  const reading = pinyinText ?? row?.pinyin ?? charData?.pinyin ?? "";
  const defs = useResolvedDefs(
    !meaning ? NO_DEFS : row?.definitions?.length ? row.definitions : (charData?.definitions ?? []),
  );

  const cls = `entity${tone ? ` is-${tone}` : ""}${className ? ` ${className}` : ""}`;
  const style = columns ? { ["--n" as string]: columns } : undefined;
  const body = (
    <>
      {pinyin !== "none" && (
        <span
          className={`py${pinyin === "hide" ? " is-hidden" : ""}`}
          style={{ ["--p" as string]: pinyinSize(size) }}
        >
          {reading || " "}
        </span>
      )}
      <span className="zh" lang="zh-Hans" style={zhSize(size)}>
        {key}
      </span>
      {meaning && <span className="entity-meaning">{defs[0] ?? " "}</span>}
    </>
  );

  if (!onTap) {
    return (
      <span className={cls} style={style} aria-label={ariaLabel}>
        {body}
      </span>
    );
  }
  return (
    <button
      type="button"
      className={cls}
      style={style}
      aria-label={ariaLabel}
      disabled={disabled}
      // A tap on a character inside a tap-anywhere card must not also
      // advance the card.
      onClick={(e) => {
        e.stopPropagation();
        onTap(key);
      }}
    >
      {body}
    </button>
  );
}

const NO_DEFS: string[] = [];
