import { useEffect, useRef, useState } from "react";
import type { Word, Char } from "../lib/types";
import type { RatingName } from "../lib/fsrs";
import { autoSpeak, stopSpeech } from "../lib/speech";
import { useResolvedDefs } from "../hooks/useResolvedDefs";
import { GradeButtons } from "./ui/GradeButtons";
import { fitSize } from "../lib/hanzi";
import { Gloss } from "./ui/Gloss";
import { Entity } from "./Entity";

interface Props {
  itemKey: string;
  itemKind: "word" | "char" | "component";
  word: Word | null;
  charData: Char | undefined;
  // ONE card, TWO answers (v105): the user grades meaning and sound
  // separately on the same reveal. Reported together once both are
  // picked; the parent applies each to its FSRS row.
  onGraded: (meaning: RatingName, sound: RatingName) => void;
  // Open the EntitySheet for the focal item (post-reveal).
  onOpenEntity?: (key: string) => void;
}

// Recognition card. Tap anywhere to reveal (pinyin + meaning + audio),
// then grade Meaning and Sound in either order — the card advances the
// moment the second row is picked, no extra tap. A horizontal swipe is
// the fast path: it applies one rating to BOTH rows (right → Good,
// left → Again).
export function CombinedRecognitionCard({
  itemKey,
  word,
  charData,
  onGraded,
  onOpenEntity,
}: Props) {
  const [revealed, setRevealed] = useState(false);
  const [meaningGrade, setMeaningGrade] = useState<RatingName | null>(null);
  const [soundGrade, setSoundGrade] = useState<RatingName | null>(null);
  // Guard against double-taps firing two advances for the same card.
  const gradedRef = useRef(false);

  const pinyin = word?.pinyin ?? charData?.pinyin ?? "";
  const defs = useResolvedDefs(word ? word.definitions || [] : charData?.definitions || []);

  // Speak the answer on reveal. Stop pending speech on unmount.
  useEffect(() => {
    if (!revealed) return;
    autoSpeak(itemKey);
  }, [revealed, itemKey]);
  useEffect(() => () => stopSpeech(), []);

  const finish = (meaning: RatingName, sound: RatingName) => {
    if (gradedRef.current) return;
    gradedRef.current = true;
    onGraded(meaning, sound);
  };
  const pickMeaning = (r: RatingName) => {
    setMeaningGrade(r);
    if (soundGrade) finish(r, soundGrade);
  };
  const pickSound = (r: RatingName) => {
    setSoundGrade(r);
    if (meaningGrade) finish(meaningGrade, r);
  };

  // Swipe-to-grade (2B): after reveal, a horizontal swipe grades both
  // rows at once — right → Good, left → Again. Buttons let you split.
  const SWIPE_MIN = 60;
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    if (!revealed) {
      swipeStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || !revealed) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const rating: RatingName = dx > 0 ? "Good" : "Again";
    setMeaningGrade(rating);
    setSoundGrade(rating);
    finish(rating, rating);
  };

  return (
    <div
      className="card"
      onClick={!revealed ? () => setRevealed(true) : undefined}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      role={revealed ? undefined : "button"}
      tabIndex={revealed ? undefined : 0}
      onKeyDown={(e) => {
        if (!revealed && (e.key === " " || e.key === "Enter")) {
          e.preventDefault();
          setRevealed(true);
        }
      }}
      aria-label={revealed ? undefined : "Tap anywhere to reveal"}
    >
      <Entity
        itemKey={itemKey}
        size={fitSize(itemKey, 330)}
        pinyin="none"
        // Until the answer is out a tap on the character is a tap on the
        // card.
        onTap={revealed ? onOpenEntity : undefined}
      />
      {revealed && (
        <>
          <div className="recall">
            <span className="py">{pinyin}</span>
            <Gloss defs={defs} limit={4} />
          </div>
          <div className="page-foot recall-grades">
            <p className="grade-label" aria-hidden="true">
              Sound
            </p>
            <GradeButtons label="Sound" picked={soundGrade} onPick={pickSound} />
            <p className="grade-label" aria-hidden="true">
              Meaning
            </p>
            <GradeButtons label="Meaning" picked={meaningGrade} onPick={pickMeaning} />
          </div>
        </>
      )}
    </div>
  );
}
