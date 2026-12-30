import { useEffect, useState } from "react";
import { autoSpeak, stopSpeech } from "../lib/speech";
import { clusterFor } from "../lib/confusionClusters";
import { pickClozeTask } from "../lib/drillGen";
import { fitSize, zhSize } from "../lib/hanzi";
import { Entity } from "./Entity";
import { EmptyState } from "./ui/EmptyState";
import { Gloss } from "./ui/Gloss";

interface Props {
  word: string;
  gloss: string;
  savedWords: string[];
  // 0–1 performance score (binary: correct pick = 1, wrong = 0). On a
  // miss the masked character is reported too — cloze knows exactly
  // which character failed, so attribution is automatic (v136).
  onScore: (score: number, failedChar?: string) => void;
  // Open the EntitySheet for a tapped character (post-answer).
  onOpenEntity?: (key: string) => void;
}

// Drill 3: the word with one character masked; pick the missing char.
// Distractors come from the masked char's confusion cluster when it
// has one, padded from the user's other saved characters. The gloss is
// hidden until after the pick (rebalance stage 3) — with it visible
// the drill collapsed into reverse recognition; without it, cloze
// tests orthographic/collocational knowledge, a distinct facet.
export function ClozeCharCard({ word, gloss, savedWords, onScore, onOpenEntity }: Props) {
  const [task] = useState(() => pickClozeTask(word, savedWords, clusterFor));
  const [picked, setPicked] = useState<string | null>(null);
  const isCorrect = picked !== null && task !== null && picked === task.answer;

  useEffect(() => {
    if (picked !== null) autoSpeak(word);
  }, [picked, word]);
  useEffect(() => () => stopSpeech(), []);

  if (!task) return <EmptyState title="Not enough material for this word yet." />;

  const advance = () => {
    if (picked === null) return;
    if (isCorrect) onScore(1);
    else onScore(0, task.answer);
  };
  const size = fitSize(word, 168, 341);

  return (
    <div className="card" onClick={picked !== null ? advance : undefined}>
      <div className="gap-word">
        {[...word].map((g, i) =>
          i === task.maskIndex && picked === null ? (
            <span
              key={i}
              className="gap"
              style={zhSize(size)}
              role="img"
              aria-label="missing character"
            />
          ) : (
            <Entity
              key={i}
              itemKey={g}
              size={size}
              pinyin={picked === null ? "hide" : "show"}
              tone={i !== task.maskIndex ? undefined : isCorrect ? "right" : "gold"}
              onTap={picked !== null ? onOpenEntity : undefined}
            />
          ),
        )}
      </div>
      {picked !== null && (
        <div className="after">
          <Gloss defs={[gloss]} />
        </div>
      )}
      <div className="grid options">
        {task.options.map((c) => (
          <Entity
            key={c}
            itemKey={c}
            size={picked === null ? 134 : 96}
            pinyin={picked === null ? "hide" : "show"}
            ariaLabel={c}
            tone={
              picked === null
                ? undefined
                : c === task.answer
                  ? "right"
                  : c === picked
                    ? "wrong"
                    : undefined
            }
            onTap={picked === null ? () => setPicked(c) : onOpenEntity}
          />
        ))}
      </div>
    </div>
  );
}
