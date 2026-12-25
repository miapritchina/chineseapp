import { useCharsCtx, useDictCtx } from "../state/contexts";
import { fitLines, zhSize } from "../lib/hanzi";
import { tokenPinyin } from "../lib/sentences";
import { firstReading } from "../lib/speech";
import { Entity, type EntityTone } from "./Entity";

export interface SentencePiece {
  text: string;
  kind: "word" | "punct" | "gap";
  tone?: EntityTone;
  // A gap: the text that will fill it, so the line keeps its size.
  answer?: string;
}

interface Props {
  pieces: SentencePiece[];
  max: number;
  // Pinyin appears, and words open, once the answer is out.
  revealed: boolean;
  onOpen: (word: string) => void;
}

// A sentence set as large as it can be in three lines, never breaking a
// word.
export function SentenceLine({ pieces, max, revealed, onOpen }: Props) {
  const { findWord } = useDictCtx();
  const { chars } = useCharsCtx();
  // Punctuation never starts a line: it stays with what precedes it.
  const groups: SentencePiece[][] = [];
  for (const p of pieces) {
    if (p.kind === "punct" && groups.length > 0) groups[groups.length - 1].push(p);
    else groups.push([p]);
  }
  const size = fitLines(
    groups.map((g) => g.map((p) => p.answer ?? p.text).join("")),
    max,
    3,
  );
  const reading = (tok: string) =>
    tokenPinyin(
      tok,
      findWord(tok)?.pinyin ?? [...tok].map((c) => firstReading(chars[c]?.pinyin ?? "")).join(" "),
    );

  const renderPiece = (p: SentencePiece, i: number) => {
    if (p.kind === "gap") {
      return (
        <span key={i} className="gap" style={zhSize(size)} role="img" aria-label="missing word" />
      );
    }
    if (p.kind === "punct") {
      return (
        <span key={i} className="zh punct" style={zhSize(size)}>
          {p.text}
        </span>
      );
    }
    return (
      <Entity
        key={i}
        itemKey={p.text}
        size={size}
        pinyin={revealed ? "show" : "hide"}
        pinyinText={reading(p.text)}
        tone={p.tone}
        onTap={revealed ? onOpen : undefined}
      />
    );
  };

  return (
    <div className="sentence" lang="zh-Hans">
      {groups.map((group, i) => (
        <span key={i}>{group.map(renderPiece)}</span>
      ))}
    </div>
  );
}
