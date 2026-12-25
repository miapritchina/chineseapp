import { useEffect, useState } from "react";
import type { Word } from "../lib/types";
import { autoSpeak, stopSpeech } from "../lib/speech";
import { pickGlossOptions } from "../lib/drillGen";
import { fitSize } from "../lib/hanzi";
import { Entity } from "./Entity";

interface Props {
  word: Word;
  // Distractor glosses (other inference words + saved words). The card
  // shows 4 meaning options; picking the right one credits the chars.
  glossPool: string[];
  onGotIt: () => void;
  onMissed: () => void;
  // Open the EntitySheet for a tapped character (post-answer).
  onOpenEntity?: (key: string) => void;
}

// Drill 1 (owner's idea): a real word the user has NOT saved, built
// entirely from characters inside their saved words. v103: pick the
// meaning among 4 options; the reveal shows each character as a
// pinyin → hanzi → meaning stack (the sheet treatment).
export function WordInferenceCard({ word, glossPool, onGotIt, onMissed, onOpenEntity }: Props) {
  const gloss = (word.definitions || []).slice(0, 2).join("; ") || "(no dictionary entry)";
  const [options] = useState(() => pickGlossOptions(gloss, glossPool));
  const [picked, setPicked] = useState<string | null>(null);
  const isCorrect = picked !== null && picked === gloss;

  // The prompt IS the hanzi and the answer is a meaning, so the sound
  // gives nothing away — it arrives with the character (v154).
  useEffect(() => {
    autoSpeak(word.word);
  }, [word.word]);
  useEffect(() => () => stopSpeech(), []);

  const advance = () => {
    if (picked === null) return;
    if (isCorrect) onGotIt();
    else onMissed();
  };

  const glyphs = [...word.word];

  return (
    <div className="card is-left" onClick={picked !== null ? advance : undefined}>
      <div className="gap-word">
        {glyphs.map((c, i) => (
          <Entity
            key={`${c}-${i}`}
            itemKey={c}
            size={fitSize(word.word, 160, 341)}
            meaning={picked !== null}
            onTap={picked !== null ? onOpenEntity : undefined}
          />
        ))}
      </div>
      {options ? (
        <div className="choices">
          {options.map((g) => (
            <button
              key={g}
              type="button"
              disabled={picked !== null}
              className={
                picked === null ? "" : g === gloss ? "is-right" : g === picked ? "is-wrong" : "dim"
              }
              onClick={(e) => {
                e.stopPropagation();
                setPicked(g);
              }}
            >
              {g}
            </button>
          ))}
        </div>
      ) : picked === null ? (
        // Pool too small for multiple choice.
        <button
          type="button"
          className="btn red"
          onClick={(e) => {
            e.stopPropagation();
            setPicked(gloss);
          }}
        >
          Show the meaning
        </button>
      ) : (
        <p className="answer is-long">{gloss}</p>
      )}
    </div>
  );
}
