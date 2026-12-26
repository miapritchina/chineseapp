import { useEffect, useMemo } from "react";
import { chainPool, pickChainStart } from "../lib/chain";
import { buildClusters } from "../lib/drillGen";
import { flashcardDeck } from "../lib/flashcards";
import { forgeWordPool } from "../lib/forge";
import { learnPool } from "../lib/learn";
import {
  drillCounts,
  meaningStability,
  problemItems,
  wordsDue,
  wordStrengths,
} from "../lib/practice";
import type { Cards, ReviewCard } from "../lib/reviewCards";
import { siftPool } from "../lib/sift";
import { prefetchSpeech } from "../lib/speech";
import type { Char } from "../lib/types";
import type { PhoneticComponent } from "./usePhoneticComponents";
import type { SavedEntry } from "./useSaved";
import { useSiftKept } from "./useSiftKept";

const FLASHCARD_AUDIO_WARM = 3;
const FORGE_MIN_WORDS = 4;
const CHAIN_MIN_WORDS = 5;
const SWEEP_MIN_FAMILY = 3;

interface Opts {
  savedList: SavedEntry[];
  saved: Set<string>;
  cards: Cards;
  dueCards: ReviewCard[];
  components: PhoneticComponent[];
  componentsByChar: Map<string, PhoneticComponent>;
  chars: Record<string, Char>;
}

// The words, groups and components every drill, deck and game draws from.
export function usePracticeMaterial({
  savedList,
  saved,
  cards,
  dueCards,
  components,
  componentsByChar,
  chars,
}: Opts) {
  const { kept, keep } = useSiftKept();
  const words = useMemo(() => savedList.map((s) => s.word), [savedList]);

  const strengths = useMemo(() => wordStrengths(words, cards), [words, cards]);
  const due = useMemo(() => wordsDue(cards), [cards]);
  const learnable = useMemo(
    () => learnPool(savedList, (w) => meaningStability(w, cards)),
    [savedList, cards],
  );
  const siftable = useMemo(
    () => siftPool(words, due, (w) => strengths.get(w) ?? 0, kept),
    [words, due, strengths, kept],
  );
  const flashcards = useMemo(
    () =>
      flashcardDeck(
        words,
        (w) => due.has(w),
        (w) => strengths.get(w) ?? 0,
      ),
    [words, due, strengths],
  );
  const problems = useMemo(() => problemItems(words, cards), [words, cards]);
  const clusters = useMemo(() => buildClusters(words, componentsByChar), [words, componentsByChar]);
  const counts = useMemo(
    () => drillCounts(dueCards, clusters.length, saved),
    [dueCards, clusters.length, saved],
  );
  // Due words first, the rest after.
  const gameWords = useMemo(() => [...new Set([...siftable, ...words])], [siftable, words]);
  const sweepable = useMemo(
    () =>
      components.filter(
        (c) => c.family.filter((f) => f && f !== c.char && chars[f]).length >= SWEEP_MIN_FAMILY,
      ),
    [components, chars],
  );
  const forgeReady = useMemo(() => forgeWordPool(words).length >= FORGE_MIN_WORDS, [words]);
  const chainReady = useMemo(() => {
    const pool = chainPool(words);
    return pool.length >= CHAIN_MIN_WORDS && pickChainStart(pool, () => 0) !== null;
  }, [words]);

  // The first cards speak as soon as the deck opens, so their audio is
  // fetched before that.
  const firstCards = flashcards.slice(0, FLASHCARD_AUDIO_WARM).join("+");
  useEffect(() => {
    if (firstCards) prefetchSpeech(firstCards.split("+"));
  }, [firstCards]);

  return {
    strengths,
    learnable,
    siftable,
    flashcards,
    problems,
    clusters,
    counts,
    gameWords,
    sweepable,
    forgeReady,
    chainReady,
    keepInSift: keep,
  };
}

export type PracticeMaterial = ReturnType<typeof usePracticeMaterial>;
