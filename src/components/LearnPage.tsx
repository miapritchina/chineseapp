import { useEffect, useState } from "react";
import { useDictCtx } from "../state/contexts";
import { prefetchSpeech, stopSpeech } from "../lib/speech";
import { DrillShell } from "./ui/DrillShell";
import { EmptyState } from "./ui/EmptyState";
import { LearnActions, LearnCard } from "./LearnCard";
import type { PhoneticComponent } from "../hooks/usePhoneticComponents";

// Lesson words whose audio is fetched up front (v154) — each card
// speaks on mount.
const AUDIO_WARM = 5;

interface Props {
  // The lesson's words, already ordered and capped by the caller.
  words: string[];
  onClose: () => void;
  // Open the page of a tapped glyph.
  onOpenEntity: (key: string) => void;
  phonetics: Map<string, PhoneticComponent>;
  // Called once per finished lesson card — applies the small
  // passive-style schedule nudge ("introduced", not "answered").
  onIntroduced: (word: string) => void;
  // Flow mode (v114): called when the lesson is exhausted, instead of
  // showing the end state — the parent advances to the next stage.
  onComplete?: () => void;
}

// Learn mode (v110, owner request): an "exercise" that TEACHES
// instead of testing. Each card (LearnCard) walks one word through
// sound, what it is made of, and related words, then a Continue
// tap. No grading anywhere; finishing a card marks the word
// introduced so tomorrow's review is its first real test.
export function LearnPage({
  words,
  onClose,
  onOpenEntity,
  phonetics,
  onIntroduced,
  onComplete,
}: Props) {
  const { ensureCached } = useDictCtx();
  const [index, setIndex] = useState(0);
  const current = words[index];

  useEffect(() => {
    void ensureCached(words);
    prefetchSpeech(words.slice(0, AUDIO_WARM));
  }, [words, ensureCached]);
  useEffect(() => () => stopSpeech(), []);

  useEffect(() => {
    if (!current && onComplete) onComplete();
  }, [current, onComplete]);

  if (!current) {
    return (
      <DrillShell label="Learn" onClose={onClose}>
        <EmptyState title="Lesson complete." hint="These words will come up for review soon." />
      </DrillShell>
    );
  }

  return (
    <DrillShell
      key={current}
      label="Learn"
      onClose={onClose}
      onSkip={() => setIndex((i) => i + 1)}
      actions={<LearnActions word={current} />}
    >
      <LearnCard
        word={current}
        phonetics={phonetics}
        continueLabel={index + 1 < words.length ? "Next word" : "Finish"}
        onContinue={() => {
          onIntroduced(current);
          setIndex((i) => i + 1);
        }}
        onOpenEntity={onOpenEntity}
      />
    </DrillShell>
  );
}
