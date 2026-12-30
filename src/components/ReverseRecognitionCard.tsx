import { useEffect, useState } from "react";
import { autoSpeak, stopSpeech } from "../lib/speech";
import { pickReverseOptions } from "../lib/drillGen";
import { fitSize } from "../lib/hanzi";
import { Entity } from "./Entity";
import { EmptyState } from "./ui/EmptyState";
import { Gloss } from "./ui/Gloss";
import { useCharsCtx } from "../state/contexts";

interface Props {
  answer: string;
  gloss: string;
  savedWords: string[];
  // 0–1 performance score (binary here: correct pick = 1, wrong = 0).
  // The parent maps it to an FSRS rating via scoreToRating.
  onScore: (score: number) => void;
  // Open the EntitySheet for a tapped option (post-answer).
  onOpenEntity?: (key: string) => void;
}

// Drill 2: gloss → pick the hanzi. Distractors are scored to be
// confusable: shared character > same length > shared component.
export function ReverseRecognitionCard({
  answer,
  gloss,
  savedWords,
  onScore,
  onOpenEntity,
}: Props) {
  const { chars } = useCharsCtx();
  const [options] = useState(() =>
    pickReverseOptions(
      answer,
      savedWords,
      4,
      Math.random,
      (c) => chars?.[c]?.components?.map((p) => p.char) ?? [],
    ),
  );
  const [picked, setPicked] = useState<string | null>(null);
  const isCorrect = picked !== null && picked === answer;

  useEffect(() => {
    if (picked !== null) autoSpeak(answer);
  }, [picked, answer]);
  useEffect(() => () => stopSpeech(), []);

  if (!options) return <EmptyState title="Save a second word to unlock this drill." />;

  const advance = () => {
    if (picked === null) return;
    onScore(isCorrect ? 1 : 0);
  };
  const column = options.some((w) => [...w].length > 1);
  const size = column ? Math.min(...options.map((w) => fitSize(w, 84))) : 140;

  return (
    <div className="card" onClick={picked !== null ? advance : undefined}>
      <div className="prompt">
        <Gloss defs={[gloss]} />
      </div>
      <div className={`grid options${column ? " is-column" : ""}`}>
        {options.map((w) => (
          <Entity
            key={w}
            itemKey={w}
            size={size}
            pinyin={picked === null ? "hide" : "show"}
            ariaLabel={w}
            tone={
              picked === null
                ? undefined
                : w === answer
                  ? "right"
                  : w === picked
                    ? "wrong"
                    : undefined
            }
            onTap={picked === null ? () => setPicked(w) : onOpenEntity}
          />
        ))}
      </div>
    </div>
  );
}
