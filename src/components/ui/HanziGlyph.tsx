import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type HanziWriter from "hanzi-writer";
import { loadHanziWriter } from "../../lib/strokes";

// A character drawn stroke by stroke ("animate") or traced by the user
// ("quiz"). Without its stroke data, animate shows the plain character and
// quiz reports through onError.

export interface HanziGlyphHandle {
  replay: () => void;
}

interface Props {
  char: string;
  mode: "animate" | "quiz";
  maxSize?: number;
  padding?: number;
  className?: string;
  ariaLabel?: string;
  onMistake?: (totalMistakes: number, strokeNum: number) => void;
  onComplete?: (totalMistakes: number) => void;
  onError?: (message: string) => void;
}

function cssVar(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export const HanziGlyph = forwardRef<HanziGlyphHandle, Props>(function HanziGlyph(
  { char, mode, maxSize = 220, padding = 4, className, ariaLabel, onMistake, onComplete, onError },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const writerRef = useRef<HanziWriter | null>(null);

  useImperativeHandle(ref, () => ({
    replay: () => void writerRef.current?.animateCharacter(),
  }));

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let cancelled = false;
    const size = Math.min(maxSize, el.clientWidth || maxSize);

    const showPlain = () => {
      const plain = document.createElement("div");
      plain.className = "zh";
      plain.style.setProperty("--s", String(size));
      plain.textContent = char;
      el.replaceChildren(plain);
    };
    const fail = () => {
      if (cancelled) return;
      if (mode === "quiz") onError?.("Couldn't load the strokes. Tap Skip.");
      else showPlain();
    };

    if (mode === "animate") showPlain();
    loadHanziWriter()
      .then((HW) => {
        if (cancelled) return;
        el.replaceChildren();
        const writer = HW.create(el, char, {
          width: size,
          height: size,
          padding,
          showOutline: true,
          strokeColor: cssVar("--ink", "#222"),
          outlineColor: cssVar("--line", "#ddd"),
          onLoadCharDataError: fail,
          ...(mode === "animate"
            ? { strokeAnimationSpeed: 1, delayBetweenStrokes: 110 }
            : { showCharacter: false, showHintAfterMisses: 1, highlightOnComplete: true }),
        });
        writerRef.current = writer;
        if (mode === "animate") void writer.animateCharacter();
        else {
          void writer.quiz({
            onMistake: (s) => onMistake?.(s.totalMistakes, s.strokeNum),
            onComplete: (s) => onComplete?.(s.totalMistakes),
          });
        }
      })
      .catch(fail);

    return () => {
      cancelled = true;
      if (mode === "quiz") writerRef.current?.cancelQuiz();
      writerRef.current = null;
      el.replaceChildren();
    };
    // The writer lives as long as the character, not as the callbacks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [char, mode, maxSize, padding]);

  return <div ref={containerRef} className={className} aria-label={ariaLabel} />;
});
