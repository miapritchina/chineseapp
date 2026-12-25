import { useEffect, useState } from "react";
import type { PhoneticComponent } from "../hooks/usePhoneticComponents";
import { useCharsCtx, useDictCtx, useSavedCtx } from "../state/contexts";
import { buildFocusQueue } from "../lib/focus";
import { pickDrillFontStack } from "../lib/fonts";
import { scoreToRating, type RatingName } from "../lib/fsrs";
import { crossRefTargets, resolveCrossRefs } from "../lib/gloss";
import type { Facet, ItemKind } from "../lib/types";
import { DrillShell } from "./ui/DrillShell";
import { EmptyState } from "./ui/EmptyState";
import { LearnActions, LearnCard } from "./LearnCard";
import { ReverseRecognitionCard } from "./ReverseRecognitionCard";
import { ClozeCharCard } from "./ClozeCharCard";

interface Props {
  // The session's problem words, worst first, already capped.
  words: string[];
  onClose: () => void;
  // Real FSRS grade — only the final test round writes one.
  onGrade: (
    itemKey: string,
    rating: RatingName,
    kind: ItemKind,
    facet: Facet,
    score: number,
  ) => void;
  onOpenEntity: (key: string) => void;
  phonetics: Map<string, PhoneticComponent>;
  // Cloze knows which character failed — attribute it automatically
  // (v136), feeding the problem-character pool.
  onAttributeFailure?: (childKey: string) => void;
  // Counts toward the daily goal (v137) — one per graded test.
  onCardDone?: () => void;
  // Random font per card (v133) — practice/test steps only; lessons
  // stay in the chosen reading font.
  randomFont?: boolean;
}

// Focus mode (v127): attention for problem words — high exposure,
// persistent failure. Each word gets its lesson, then a practice
// re-test, then a graded test, with rounds interleaved across the
// deck so repetitions are spaced within the session (ADR-0015).
// Practice answers write nothing; only the test round grades.
export function FocusPage({
  words,
  onClose,
  onGrade,
  onOpenEntity,
  phonetics,
  onAttributeFailure,
  onCardDone,
  randomFont,
}: Props) {
  const { chars } = useCharsCtx();
  const { findWord, ensureCached } = useDictCtx();
  const { savedList, saved } = useSavedCtx();
  const [queue] = useState(() => buildFocusQueue(words));
  const [index, setIndex] = useState(0);

  const current = queue[index];

  useEffect(() => {
    void ensureCached(words).then(() => {
      const targets = words.flatMap((w) => crossRefTargets(findWord(w)?.definitions ?? []));
      if (targets.length > 0) void ensureCached(targets);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words]);

  if (!current) {
    return (
      <DrillShell label="Focus" onClose={onClose}>
        <EmptyState
          title="Focus session done."
          hint="Each word got a lesson, a practice and one test, which sets its next review."
        />
      </DrillShell>
    );
  }

  const glossOf = (key: string) => {
    const w = findWord(key);
    const cd = chars?.[key];
    return resolveCrossRefs(w ? w.definitions || [] : cd?.definitions || [], findWord)
      .slice(0, 3)
      .join("; ");
  };
  const savedWords = savedList.map((s) => s.word);
  const advance = () => setIndex((i) => i + 1);

  const stepKey = `${current.kind}|${current.word}`;
  const isMulti = [...current.word].length > 1;
  const fontStyle =
    randomFont && current.kind !== "lesson"
      ? ({ "--font-hanzi": pickDrillFontStack(stepKey, current.word) } as React.CSSProperties)
      : undefined;

  return (
    <DrillShell
      key={current.kind === "lesson" ? stepKey : "drill"}
      style={fontStyle}
      label="Focus"
      onClose={onClose}
      onSkip={advance}
      actions={current.kind === "lesson" ? <LearnActions word={current.word} /> : undefined}
    >
      {current.kind === "lesson" ? (
        <LearnCard
          key={stepKey}
          word={current.word}
          phonetics={phonetics}
          continueLabel="Next"
          onContinue={advance}
          onOpenEntity={onOpenEntity}
        />
      ) : current.kind === "practice" ? (
        // Practice round: objective re-test, nothing written.
        <ReverseRecognitionCard
          key={stepKey}
          answer={current.word}
          gloss={glossOf(current.word)}
          savedWords={savedWords}
          onScore={advance}
          onOpenEntity={onOpenEntity}
        />
      ) : isMulti ? (
        // Graded test: a DIFFERENT format from practice where possible.
        <ClozeCharCard
          key={stepKey}
          word={current.word}
          gloss={glossOf(current.word)}
          savedWords={savedWords}
          onScore={(score, failedChar) => {
            onGrade(current.word, scoreToRating(score), "word", "clozeChar", score);
            onCardDone?.();
            if (score < 1 && failedChar) onAttributeFailure?.(failedChar);
            advance();
          }}
          onOpenEntity={onOpenEntity}
        />
      ) : (
        <ReverseRecognitionCard
          key={stepKey}
          answer={current.word}
          gloss={glossOf(current.word)}
          savedWords={savedWords}
          onScore={(score) => {
            // Problem CHARACTERS (v136) aren't saved as words — their
            // grade lands on the char-kind row that made them a
            // problem, so Focus progress clears them from the pool.
            if (saved?.has(current.word)) {
              onGrade(current.word, scoreToRating(score), "word", "reverseRecognition", score);
            } else {
              onGrade(current.word, scoreToRating(score), "char", "meaningRecognition", score);
            }
            onCardDone?.();
            advance();
          }}
          onOpenEntity={onOpenEntity}
        />
      )}
    </DrillShell>
  );
}
