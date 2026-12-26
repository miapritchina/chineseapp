import { useCallback, useState } from "react";
import type { GameId, WordDeck } from "../components/PracticePage";
import { track } from "../lib/analytics";
import { shuffle } from "../lib/drillGen";
import { LEARN_STAGE_COUNT, planFlow, type FlowStage } from "../lib/flow";
import { FOCUS_POOL } from "../lib/focus";
import { loadStartSettings, type ReviewSettings } from "../lib/reviewSettings";
import type { PhoneticComponent } from "./usePhoneticComponents";
import type { PracticeMaterial } from "./usePracticeMaterial";

const SWEEP_SIZE = 12;
const NEW_WORDS_ROUND = 15;
const LEARN_WORD_COUNT = 30;

type PlainGame = Exclude<GameId, "newWords" | "sweep">;

// What is open over the Practice page. New words and Family sweep are games
// that run on the review screen.
export type PracticeSession =
  | { kind: "review"; settings: ReviewSettings }
  | {
      kind: "newWords";
      settings: ReviewSettings;
      round: number;
      right: number;
      answered: number;
      over: boolean;
    }
  | { kind: "sweep"; settings: ReviewSettings; components: PhoneticComponent[] }
  | { kind: "learn" | "sift" | "focus"; words: string[] }
  | { kind: "game"; game: PlainGame };

// The name usage is measured under.
export function sessionSurface(session: PracticeSession): string {
  if (session.kind === "game") return `game:${session.game}`;
  if (session.kind === "newWords" || session.kind === "sweep") return `game:${session.kind}`;
  return session.kind;
}

export function usePracticeSession(material: PracticeMaterial) {
  const [session, setSession] = useState<PracticeSession | null>(null);
  // "Just start": the stages after the open one.
  const [ahead, setAhead] = useState<FlowStage[]>([]);

  const close = useCallback(() => {
    setSession(null);
    setAhead([]);
  }, []);

  const openStage = (stage: FlowStage) => {
    if (stage === "review") setSession({ kind: "review", settings: loadStartSettings() });
    else setSession({ kind: "learn", words: material.learnable.slice(0, LEARN_STAGE_COUNT) });
  };

  const justStart = () => {
    const [first, ...rest] = planFlow(material.learnable.length);
    setAhead(rest);
    openStage(first);
  };

  // Absent on the last stage, which then shows its own end.
  const nextStage =
    ahead.length > 0
      ? () => {
          setAhead(ahead.slice(1));
          openStage(ahead[0]);
        }
      : undefined;

  const openDeck = (deck: Exclude<WordDeck, "flashcards">) => {
    const words = {
      learn: material.learnable.slice(0, LEARN_WORD_COUNT),
      sift: material.siftable,
      focus: material.problems.slice(0, FOCUS_POOL),
    }[deck];
    setSession({ kind: deck, words });
  };

  const play = (game: GameId) => {
    if (game === "newWords") {
      setSession((prev) => ({
        kind: "newWords",
        settings: {
          ...loadStartSettings(),
          enabledFacets: ["wordInference"],
          sessionSize: NEW_WORDS_ROUND,
        },
        round: prev?.kind === "newWords" ? prev.round + 1 : 1,
        right: 0,
        answered: 0,
        over: false,
      }));
    } else if (game === "sweep") {
      setSession({
        kind: "sweep",
        settings: { ...loadStartSettings(), enabledFacets: ["familySweep"], sessionSize: null },
        components: shuffle(material.sweepable).slice(0, SWEEP_SIZE),
      });
    } else setSession({ kind: "game", game });
  };

  const countNewWord = (gotIt: boolean) =>
    setSession((s) =>
      s?.kind === "newWords"
        ? { ...s, right: s.right + (gotIt ? 1 : 0), answered: s.answered + 1 }
        : s,
    );

  const endNewWordsRound = () => {
    if (session?.kind !== "newWords") return;
    const { right, answered } = session;
    track("game_round_end", { game: "newWords", right, answered });
    setSession({ ...session, over: true });
  };

  return {
    session,
    startReview: (settings: ReviewSettings) => setSession({ kind: "review", settings }),
    justStart,
    nextStage,
    openDeck,
    play,
    countNewWord,
    endNewWordsRound,
    close,
  };
}
