import { useState } from "react";
import { fitSize } from "../lib/hanzi";
import { Entity } from "./Entity";
import { DrillShell } from "./ui/DrillShell";

interface Props {
  word: string;
  onBlame: (chars: string[]) => void;
  onSkip: () => void;
  onClose: () => void;
}

// After a missed word: the characters that caused it come back sooner.
export function BlameCharacters({ word, onBlame, onSkip, onClose }: Props) {
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const toggle = (c: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(c)) next.add(c);
      return next;
    });

  return (
    <DrillShell label="Which characters?" onClose={onClose} onSkip={onSkip}>
      <div className="card">
        <p className="ask">Which character threw you?</p>
        <div className="gap-word">
          {[...word].map((c, i) => (
            <Entity
              key={`${c}-${i}`}
              itemKey={c}
              size={fitSize(word, 160, 341)}
              tone={picked.has(c) ? "gold" : undefined}
              onTap={toggle}
            />
          ))}
        </div>
        <div className="page-foot">
          <button
            type="button"
            className="btn red"
            disabled={picked.size === 0}
            onClick={() => onBlame([...picked])}
          >
            Practice {picked.size > 1 ? "these" : "this one"} more
          </button>
        </div>
      </div>
    </DrillShell>
  );
}
