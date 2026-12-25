import { useEffect, useMemo, useRef, useState } from "react";
import { useCharsCtx, useDictCtx, useSavedCtx } from "../state/contexts";
import { autoSpeak, prefetchSpeech, stopSpeech } from "../lib/speech";
import {
  buildContextRound,
  isWordToken,
  makeKnown,
  sentenceText,
  tatoebaUrl,
  type ContextCard,
  type SentenceBank,
} from "../lib/sentences";
import { track } from "../lib/analytics";
import { DRILL_HELP } from "../lib/drillHelp";
import { useSentenceBank } from "../hooks/useSentenceBank";
import { useResolvedDefs } from "../hooks/useResolvedDefs";
import { DrillShell } from "./ui/DrillShell";
import { EmptyState } from "./ui/EmptyState";
import { GradeButtons } from "./ui/GradeButtons";
import { SpeakButton } from "./ui/SpeakButton";
import { Gloss } from "./ui/Gloss";
import { SentenceLine } from "./SentenceLine";
import { WordList } from "./WordList";
import { GameRoundEnd } from "./GameRoundEnd";

interface Props {
  // Candidate words, due-first (App builds it).
  words: string[];
  onClose: () => void;
  onOpenEntity: (key: string) => void;
}

// Context (v168, owner's idea): a saved word shown inside a real
// sentence — recall what it means there, reveal, mark yourself. A
// game: nothing is graded, the review schedule is untouched.
export function ContextPage({ words, onClose, onOpenEntity }: Props) {
  const { ensureCached } = useDictCtx();
  const { savedList } = useSavedCtx();
  const { bank, failed } = useSentenceBank();

  const isKnown = useMemo(() => makeKnown(savedList.map((s) => s.word)), [savedList]);
  const [round, setRound] = useState<ContextCard[] | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [missed, setMissed] = useState<string[]>([]);
  const played = useRef<Set<string>>(new Set());

  const deal = (b: SentenceBank) => {
    let cards = buildContextRound(b, words, isKnown, played.current);
    if (cards.length === 0 && played.current.size > 0) {
      played.current = new Set();
      cards = buildContextRound(b, words, isKnown);
    }
    for (const c of cards) played.current.add(c.word);
    setRound(cards);
    setIndex(0);
    setRevealed(false);
    setMissed([]);
    void ensureCached([...new Set(cards.flatMap((c) => c.sentence.tokens.filter(isWordToken)))]);
    prefetchSpeech(cards.map((c) => c.word));
  };

  useEffect(() => {
    if (bank && round === null) deal(bank);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bank]);
  useEffect(() => () => stopSpeech(), []);

  const card = round && index < round.length ? round[index] : null;
  const spoken = card?.word;
  // The word is the stimulus and the answer is a meaning, so its audio
  // arrives with the card (ARCHITECTURE → "When a drill speaks"). Only
  // the word: Youdao has no recording for most whole sentences, and the
  // device voice is not something to autoplay.
  useEffect(() => {
    if (spoken) autoSpeak(spoken);
  }, [spoken, index]);

  if (!bank || round === null || round.length === 0) {
    const title = failed
      ? "Couldn't load the sentences."
      : !bank || round === null
        ? "Loading sentences…"
        : "No sentences for your words yet.";
    const hint = failed
      ? "Check your connection and try again."
      : bank && round
        ? "Save a few more words — common ones come with plenty of sentences."
        : "";
    return (
      <DrillShell label="Context" onClose={onClose}>
        <EmptyState title={title} hint={hint} />
      </DrillShell>
    );
  }

  if (!card) {
    const got = round.length - missed.length;
    return (
      <GameRoundEnd
        label="Context"
        title={`${got} of ${round.length} recalled`}
        onAgain={() => deal(bank)}
        onClose={onClose}
      >
        <WordList title="Worth another look" words={missed} onOpen={onOpenEntity} />
      </GameRoundEnd>
    );
  }

  const next = (gotIt: boolean) => {
    const nextMissed = gotIt ? missed : [...missed, card.word];
    setMissed(nextMissed);
    setRevealed(false);
    setIndex(index + 1);
    if (index + 1 === round.length) {
      track("game_round_end", {
        game: "context",
        right: round.length - nextMissed.length,
        answered: round.length,
      });
    }
  };

  return (
    <DrillShell
      key={index}
      label="Context"
      onClose={onClose}
      help={DRILL_HELP.context}
      actions={revealed ? <SpeakButton text={sentenceText(card.sentence)} /> : undefined}
    >
      <ContextCardView
        card={card}
        revealed={revealed}
        onReveal={() => setRevealed(true)}
        onMark={next}
        onOpenEntity={onOpenEntity}
      />
    </DrillShell>
  );
}

function ContextCardView({
  card,
  revealed,
  onReveal,
  onMark,
  onOpenEntity,
}: {
  card: ContextCard;
  revealed: boolean;
  onReveal: () => void;
  onMark: (gotIt: boolean) => void;
  onOpenEntity: (key: string) => void;
}) {
  const { findWord } = useDictCtx();
  const { chars } = useCharsCtx();
  const { word, sentence } = card;
  const defs = useResolvedDefs(findWord(word)?.definitions ?? chars[word]?.definitions ?? []);

  return (
    <div
      className="card is-left"
      onClick={revealed ? undefined : onReveal}
      role={revealed ? undefined : "button"}
      tabIndex={revealed ? undefined : 0}
      onKeyDown={(e) => {
        if (!revealed && (e.key === " " || e.key === "Enter")) {
          e.preventDefault();
          onReveal();
        }
      }}
      aria-label={revealed ? undefined : "Tap anywhere to check"}
    >
      <SentenceLine
        pieces={sentence.tokens.map((text) => ({
          text,
          kind: isWordToken(text) ? "word" : "punct",
          tone: text === word ? "gold" : undefined,
        }))}
        max={112}
        revealed={revealed}
        onOpen={onOpenEntity}
      />
      {revealed && (
        <>
          <div className="after">
            <Gloss defs={defs} limit={3} />
            <p className="verse-en">{sentence.english}</p>
            <a className="source" href={tatoebaUrl(sentence)} target="_blank" rel="noreferrer">
              Tatoeba, CC BY 2.0
            </a>
          </div>
          <div className="page-foot">
            <GradeButtons two onPick={(r) => onMark(r === "Good")} />
          </div>
        </>
      )}
    </div>
  );
}
