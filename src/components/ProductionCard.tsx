import { useEffect, useRef, useState } from "react";
import type { Char } from "../lib/types";
import { autoSpeak, stopSpeech } from "../lib/speech";
import { productionScore } from "../lib/drillGen";
import { strokeCount } from "../lib/strokes";
import { useResolvedDefs } from "../hooks/useResolvedDefs";
import { Gloss } from "./ui/Gloss";
import { HanziGlyph } from "./ui/HanziGlyph";

interface Props {
  char: string;
  charData: Char | undefined;
  // 0–1 performance score: 1 − wrongStrokes/strokeCount, so mistakes
  // cost proportionally to character length (rebalance stage 3).
  // Wrong strokes are counted DISTINCT, so repeated misses on the
  // same stroke cost one. Advance happens via the tap-anywhere
  // overlay after the quiz completes.
  onScore: (score: number) => void;
  // Open the EntitySheet for the traced character (post-completion).
  onOpenEntity?: (key: string) => void;
}

// Production drill — "write the character that means X." Reveals the
// meaning + pinyin as the prompt, then the user traces the strokes via
// <HanziGlyph mode="quiz">. Auto-scores on completion based on stroke
// mistakes; Skip lives in the page header.
export function ProductionCard({ char, charData, onScore, onOpenEntity }: Props) {
  const [done, setDone] = useState<{ mistakes: number } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // For a score in proportion to the character's length; without it
  // productionScore goes by the number of mistakes.
  const [strokes, setStrokes] = useState<number | null>(null);
  // Distinct WRONG STROKES, not raw miss events (v107): the recognizer
  // often rejects a correct second attempt at the same stroke, and the
  // owner shouldn't pay twice for one mistake.
  const wrongStrokes = useRef<Set<number>>(new Set());

  useEffect(() => {
    let cancelled = false;
    void strokeCount(char).then((n) => {
      if (!cancelled) setStrokes(n);
    });
    return () => {
      cancelled = true;
    };
  }, [char]);

  const defs = useResolvedDefs(charData?.definitions ?? []);
  const pinyin = charData?.pinyin || "";

  // Speak the prompt when the drill mounts so the user knows what to
  // write, and stop any pending speech on unmount.
  useEffect(() => {
    autoSpeak(char);
    return () => stopSpeech();
  }, [char]);

  const advance = () => {
    if (!done) return;
    onScore(productionScore(strokes, done.mistakes));
  };

  return (
    <div className="card" onClick={done ? advance : undefined}>
      <div className="recall">
        <span className="py">{pinyin}</span>
        <Gloss defs={defs} limit={2} />
      </div>
      <HanziGlyph
        char={char}
        mode="quiz"
        maxSize={320}
        padding={6}
        className="trace"
        ariaLabel={`Trace ${char}`}
        onMistake={(_total, strokeNum) => {
          wrongStrokes.current.add(strokeNum);
          setMistakes(wrongStrokes.current.size);
        }}
        onComplete={() => setDone({ mistakes: wrongStrokes.current.size })}
        onError={(msg) => setError(msg)}
      />
      <div className="page-foot">
        {error ? (
          <p className="ask red">{error}</p>
        ) : !done ? (
          <p className="ask">{mistakes === 0 ? "Trace each stroke in order" : "Keep going"}</p>
        ) : (
          <>
            <p className={`ask ${done.mistakes === 0 ? "green" : "red"}`}>
              {done.mistakes === 0
                ? "No mistakes"
                : `${done.mistakes} wrong stroke${done.mistakes === 1 ? "" : "s"}`}
            </p>
            {onOpenEntity && (
              <button
                type="button"
                className="btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenEntity(char);
                }}
              >
                See the character
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
