import { useEffect, useState } from "react";
import type { Word } from "../lib/types";
import { autoSpeak, stopSpeech } from "../lib/speech";
import { buildWordTray } from "../lib/drillGen";
import { fitSize, zhSize } from "../lib/hanzi";
import { useResolvedDefs } from "../hooks/useResolvedDefs";
import { Entity } from "./Entity";
import { EmptyState } from "./ui/EmptyState";
import { Gloss } from "./ui/Gloss";

interface Props {
  word: Word;
  savedWords: string[];
  onGotIt: () => void;
  onMissed: () => void;
  // Open the EntitySheet for a tapped character (post-completion).
  onOpenEntity?: (key: string) => void;
}

// New-words game, build mode (v137, owner's idea): the translation is
// shown and the word is assembled character by character from a tray
// of its glyphs plus decoys from the user's known characters. A wrong
// tap flashes and counts — finishing clean reports gotIt (same
// cascade credit as guessing the meaning), any mistake reports missed.
export function WordBuildCard({ word, savedWords, onGotIt, onMissed, onOpenEntity }: Props) {
  const [task] = useState(() => buildWordTray(word.word, savedWords));
  const [placed, setPlaced] = useState(0);
  const [used, setUsed] = useState<Set<number>>(() => new Set());
  const [mistakes, setMistakes] = useState(0);
  const [wrongFlash, setWrongFlash] = useState<number | null>(null);

  const done = task !== null && placed >= task.chars.length;

  useEffect(() => {
    if (done) autoSpeak(word.word);
  }, [done, word.word]);
  useEffect(() => () => stopSpeech(), []);

  const defs = useResolvedDefs(word.definitions ?? []);

  if (!task) return <EmptyState title="Not enough material for this word yet." />;

  const tapChip = (i: number) => {
    if (done || used.has(i)) return;
    if (task.tray[i] === task.chars[placed]) {
      setUsed((prev) => new Set(prev).add(i));
      setPlaced((n) => n + 1);
    } else {
      setMistakes((n) => n + 1);
      setWrongFlash(i);
      window.setTimeout(() => setWrongFlash((cur) => (cur === i ? null : cur)), 350);
    }
  };

  const advance = () => {
    if (!done) return;
    if (mistakes === 0) onGotIt();
    else onMissed();
  };

  const size = fitSize(word.word, 150, 341);

  return (
    <div className="card" onClick={done ? advance : undefined}>
      <div className="prompt">
        <Gloss defs={defs} limit={2} />
      </div>
      <div className="gap-word">
        {task.chars.map((c, i) =>
          i < placed ? (
            <Entity key={i} itemKey={c} size={size} onTap={done ? onOpenEntity : undefined} />
          ) : (
            <span
              key={i}
              className="gap"
              style={zhSize(size)}
              role="img"
              aria-label="missing character"
            />
          ),
        )}
      </div>
      {done ? (
        <p className={`ask after ${mistakes === 0 ? "green" : "red"}`}>
          {mistakes === 0 ? "Right" : "Not on the first try"}
        </p>
      ) : (
        <div className="grid options" style={{ ["--cols" as string]: 3, ["--rg" as string]: 34 }}>
          {task.tray.map((c, i) => (
            <Entity
              key={`${c}@${i}`}
              itemKey={c}
              size={92}
              ariaLabel={c}
              className={`tile${wrongFlash === i ? " is-shaking" : ""}`}
              tone={used.has(i) ? "off" : wrongFlash === i ? "wrong" : undefined}
              onTap={() => tapChip(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
