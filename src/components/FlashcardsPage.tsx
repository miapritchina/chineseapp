import { useEffect, useState } from "react";
import { useCharsCtx, useDictCtx } from "../state/contexts";
import { autoSpeak, firstReading, prefetchSpeech, stopSpeech } from "../lib/speech";
import { useResolvedDefs } from "../hooks/useResolvedDefs";
import type { RatingName } from "../lib/fsrs";
import { DrillShell } from "./ui/DrillShell";
import { EmptyState } from "./ui/EmptyState";
import { Gloss } from "./ui/Gloss";
import { SpeakButton } from "./ui/SpeakButton";
import { tidyGloss } from "../lib/gloss";
import { zhSize } from "../lib/hanzi";
import { splitPinyin } from "../lib/pinyin";
import { wordType } from "../lib/pos";
import type { Word } from "../lib/types";
import { GradeButtons } from "./ui/GradeButtons";
import { DRILL_HELP } from "../lib/drillHelp";

// Cards whose audio is fetched ahead of the one on screen, so a flip
// to the next card never waits on the network (v153).
const AUDIO_LOOKAHEAD = 5;

interface Props {
  // The deck, pre-ordered by the caller (lib/flashcards.ts).
  words: string[];
  onClose: () => void;
  // Optional self-grade on flip → a real FSRS grade on the word's
  // recognition rows. Skipping it keeps the mode pressure-free.
  onGrade: (word: string, rating: RatingName) => void;
  // Advancing without grading still counts as a light look — the small
  // passive-view nudge (useReview.creditPassiveView).
  onBrowse: (word: string) => void;
}

// Flashcards (v143, owner request): a low-pressure counterpart to the
// graded review workout. Flip a card to see pinyin + meaning; grading is
// optional. The deck is spaced-repetition ordered (lib/flashcards.ts) so
// it leads with what's worth seeing instead of well-known words.
export function FlashcardsPage({ words, onClose, onGrade, onBrowse }: Props) {
  const { ensureCached } = useDictCtx();
  const [index, setIndex] = useState(0);
  const current = words[index];

  useEffect(() => {
    void ensureCached(words.slice(index, index + 6));
    prefetchSpeech(words.slice(index, index + AUDIO_LOOKAHEAD));
  }, [words, index, ensureCached]);
  useEffect(() => () => stopSpeech(), []);

  if (!current) {
    return (
      <DrillShell label="Flashcards" onClose={onClose}>
        <EmptyState
          title="That's the deck."
          hint={
            words.length === 0
              ? "Save a word to start a flashcard deck."
              : "New cards come up as they are due."
          }
        />
      </DrillShell>
    );
  }

  const advance = () => setIndex((i) => i + 1);

  return (
    <DrillShell
      label="Flashcards"
      onClose={onClose}
      onSkip={advance}
      help={DRILL_HELP.flashcards}
      actions={<SpeakButton text={current} />}
    >
      <FlashcardFace
        key={current}
        itemKey={current}
        onGrade={(rating) => {
          onGrade(current, rating);
          advance();
        }}
        onNext={() => {
          onBrowse(current);
          advance();
        }}
      />
    </DrillShell>
  );
}

function FlashcardFace({
  itemKey,
  onGrade,
  onNext,
}: {
  itemKey: string;
  onGrade: (rating: RatingName) => void;
  onNext: () => void;
}) {
  const { findWord } = useDictCtx();
  const { chars } = useCharsCtx();
  const [revealed, setRevealed] = useState(false);

  const word = findWord(itemKey);
  const charData = chars[itemKey];
  const defs = useResolvedDefs(word ? word.definitions || [] : charData?.definitions || []);
  const glyphs = [...itemKey];
  const syllables = splitPinyin(
    word?.pinyin ?? charData?.pinyin ?? "",
    glyphs.map((c) => firstReading(chars[c]?.pinyin ?? "")),
  );
  const type = defs.length > 0 ? wordType({ word: itemKey, definitions: defs } as Word) : null;
  // The characters stand one under another, as tall as the phone allows.
  const sized = (units: number, reserved: number) => ({
    ...zhSize(units),
    ["--vmax" as string]: `calc((100dvh - ${reserved}px) / ${glyphs.length} - 2vh)`,
  });

  // Unlike the graded drills, flashcards speak on the front — hearing
  // the word alongside the hanzi is the point of the low-pressure deck,
  // and there's no answer to give away.
  useEffect(() => {
    autoSpeak(itemKey);
  }, [itemKey]);

  return (
    <div
      className="card is-left"
      onClick={() => (revealed ? onNext() : setRevealed(true))}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          if (revealed) onNext();
          else setRevealed(true);
        }
      }}
      aria-label={revealed ? "Tap anywhere for the next card" : "Tap anywhere to reveal"}
    >
      {!revealed ? (
        <div className="vertical">
          {glyphs.map((c, i) => (
            <span key={i} className="zh" lang="zh-Hans" style={sized(330, 90)}>
              {c}
            </span>
          ))}
        </div>
      ) : (
        <>
          <div className="vertical-back">
            {glyphs.map((c, i) => (
              <div key={i} className="vertical-row">
                <span className="zh" lang="zh-Hans" style={sized(218, 390)}>
                  {c}
                </span>
                <span className="cluster-text">
                  <span className="py">{syllables[i] ?? ""}</span>
                  {glyphs.length > 1 && (
                    <span className="mut">{tidyGloss(chars[c]?.definitions?.[0] ?? "")}</span>
                  )}
                </span>
              </div>
            ))}
          </div>
          <div className="card-meaning">
            {type && <span className="word-type">{type}</span>}
            <Gloss defs={defs} />
          </div>
          <div className="page-foot">
            <GradeButtons two onPick={onGrade} />
          </div>
        </>
      )}
    </div>
  );
}
