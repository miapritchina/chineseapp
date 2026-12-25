import { useEffect, useRef, useState } from "react";
import type { PhoneticComponent } from "../hooks/usePhoneticComponents";
import { useCharsCtx, useDictCtx } from "../state/contexts";
import { autoSpeak, prefetchSpeech, stopSpeech } from "../lib/speech";
import { fitSize } from "../lib/hanzi";
import { useResolvedDefs } from "../hooks/useResolvedDefs";
import { DRILL_HELP } from "../lib/drillHelp";
import { DrillShell } from "./ui/DrillShell";
import { EmptyState } from "./ui/EmptyState";
import { Gloss } from "./ui/Gloss";
import { SpeakButton } from "./ui/SpeakButton";
import { Entity } from "./Entity";
import { LearnActions, LearnCard } from "./LearnCard";

// Words whose audio is warmed ahead of the card on screen (v154).
const AUDIO_LOOKAHEAD = 5;

interface Props {
  // Words with something due today, strongest-first (App builds it).
  words: string[];
  onClose: () => void;
  // Swipe right: "I know this" — the parent grades Good on every due
  // facet except production (a recognition self-report can't clear a
  // writing card), clearing the word from today's other workouts.
  onKnow: (word: string) => void;
  // Swipe left: keep for practice — hidden from Sift until tomorrow
  // (persisted by the parent). A left-swipe also opens the word's
  // lesson (v125, owner request): "I don't know this" is exactly the
  // moment to teach it.
  onKeep: (word: string) => void;
  // Finished the lesson (v126): the parent credits the exposure and
  // snoozes the word to tomorrow — having just studied it, re-testing
  // minutes later would measure nothing.
  onLessonDone?: (word: string) => void;
  // Counts toward the daily goal (v137) — one per decided card.
  onCardDone?: () => void;
  onOpenEntity: (key: string) => void;
  phonetics: Map<string, PhoneticComponent>;
  // Flow mode (v114): called when the deck is exhausted, instead of
  // showing the end state — the parent advances to the next stage.
  onComplete?: () => void;
}

// Tinder-style triage (v113, owner request): the drills backlog holds
// 1000+ words, many already well-known — Sift is the fast pass that
// clears those and leaves the drills for the words that need work.
// Everything is visible up front (word + pinyin + meaning): this is a
// self-judgement, not a test.
export function SiftPage({
  words,
  onClose,
  onKnow,
  onKeep,
  onLessonDone,
  onCardDone,
  onOpenEntity,
  phonetics,
  onComplete,
}: Props) {
  const { chars } = useCharsCtx();
  const { findWord } = useDictCtx();
  const [index, setIndex] = useState(0);
  // A left-swiped word's lesson, shown before the next sift card.
  const [lesson, setLesson] = useState<string | null>(null);
  // The choice, lit up for a moment before the next card.
  const [flash, setFlash] = useState<"know" | "keep" | null>(null);
  const decidedRef = useRef(false);

  const current = words[index];

  useEffect(() => {
    if (current && !lesson) autoSpeak(current);
  }, [current, lesson]);
  useEffect(() => {
    prefetchSpeech(words.slice(index, index + AUDIO_LOOKAHEAD));
  }, [words, index]);
  useEffect(() => () => stopSpeech(), []);

  useEffect(() => {
    if (!current && !lesson && onComplete) onComplete();
  }, [current, lesson, onComplete]);

  const word = current ? findWord(current) : null;
  const cd = current ? chars?.[current] : undefined;
  const defs = useResolvedDefs(word?.definitions ?? cd?.definitions ?? []);

  const decide = (verdict: "know" | "keep") => {
    if (!current || decidedRef.current) return;
    decidedRef.current = true;
    stopSpeech();
    const w = current;
    if (verdict === "know") onKnow(w);
    else onKeep(w);
    onCardDone?.();
    setFlash(verdict);
    window.setTimeout(() => {
      decidedRef.current = false;
      setFlash(null);
      if (verdict === "keep") setLesson(w);
      setIndex((i) => i + 1);
    }, 160);
  };

  // Swipe right = know, left = keep. Same thresholds as the
  // recognition card's swipe-to-grade.
  const SWIPE_MIN = 60;
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    startRef.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = startRef.current;
    startRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    decide(dx > 0 ? "know" : "keep");
  };

  // The lesson interlude for a just-left-swiped word — same card Learn
  // mode uses. Rendered before the end state so the deck's last word
  // still gets its lesson.
  if (lesson) {
    return (
      <DrillShell
        key={`lesson-${lesson}`}
        label="Learn"
        onClose={onClose}
        onSkip={() => setLesson(null)}
        actions={<LearnActions word={lesson} />}
      >
        <LearnCard
          word={lesson}
          phonetics={phonetics}
          continueLabel={current ? "Back to Sift" : "Finish"}
          onContinue={() => {
            onLessonDone?.(lesson);
            setLesson(null);
          }}
          onOpenEntity={onOpenEntity}
        />
      </DrillShell>
    );
  }

  if (!current) {
    return (
      <DrillShell label="Sift" onClose={onClose}>
        <EmptyState
          title="Sifted through."
          hint="The words you know are done for today, except for writing. The rest stay in the drills."
        />
      </DrillShell>
    );
  }

  return (
    <DrillShell
      label="Sift"
      onClose={onClose}
      onSkip={() => setIndex((i) => i + 1)}
      help={DRILL_HELP.sift}
      actions={<SpeakButton text={current} />}
    >
      <div className="card" key={current} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <Entity itemKey={current} size={fitSize(current, 300)} onTap={onOpenEntity} />
        <div className="after">
          <Gloss defs={defs} />
        </div>
        <div className="page-foot">
          <div className={`grades is-two${flash ? " has-pick" : ""}`}>
            <button
              type="button"
              className={`btn red${flash === "keep" ? " is-picked" : ""}`}
              onClick={() => decide("keep")}
            >
              Practice
            </button>
            <button
              type="button"
              className={`btn green${flash === "know" ? " is-picked" : ""}`}
              onClick={() => decide("know")}
            >
              Know it
            </button>
          </div>
        </div>
      </div>
    </DrillShell>
  );
}
