import { useEffect, useMemo, useRef, useState } from "react";
import { useCharsCtx, useDictCtx, useSavedCtx } from "../state/contexts";
import { autoSpeak, firstReading, prefetchSpeech, stopSpeech } from "../lib/speech";
import {
  buildContextRound,
  isWordToken,
  makeKnown,
  sentenceText,
  tatoebaUrl,
  tokenPinyin,
  type ContextCard,
  type SentenceBank,
} from "../lib/sentences";
import { track } from "../lib/analytics";
import { DRILL_HELP } from "../lib/drillHelp";
import { useSentenceBank } from "../hooks/useSentenceBank";
import { useResolvedDefs } from "../hooks/useResolvedDefs";
import { PageHeader } from "./ui/PageHeader";
import { EmptyState } from "./ui/EmptyState";
import { GradeButtons } from "./ui/GradeButtons";
import { SpeakButton } from "./ui/SpeakButton";
import { GameRoundEnd } from "./GameRoundEnd";

interface Props {
  // Candidate words, due-first (App builds it).
  words: string[];
  onClose: () => void;
  onOpenEntity?: (key: string) => void;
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
      <div className="review-root">
        <PageHeader onBack={onClose} tag="Context" progress="" />
        <EmptyState variant="review" title={title} hint={hint} />
      </div>
    );
  }

  if (!card) {
    const got = round.length - missed.length;
    return (
      <GameRoundEnd
        tag="Context"
        title={`${got} of ${round.length} recalled`}
        hint={missed.length > 0 ? "Worth another look:" : "Every one. ✨"}
        onAgain={() => deal(bank)}
        onClose={onClose}
      >
        {missed.length > 0 && (
          <div className="pairs-review-row">
            {missed.map((w) => (
              <button
                key={w}
                type="button"
                className="sort-pill"
                onClick={onOpenEntity ? () => onOpenEntity(w) : undefined}
              >
                {w}
              </button>
            ))}
          </div>
        )}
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
    <div className="review-root">
      <PageHeader
        onBack={onClose}
        tag="Context"
        progress={`${index + 1} / ${round.length}`}
        help={DRILL_HELP.context}
      />
      <ContextCardView
        key={index}
        card={card}
        revealed={revealed}
        onReveal={() => setRevealed(true)}
        onMark={next}
        onOpenEntity={onOpenEntity}
      />
    </div>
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
  onOpenEntity?: (key: string) => void;
}) {
  const { findWord } = useDictCtx();
  const { chars } = useCharsCtx();
  const { word, sentence } = card;

  const pinyinOf = (tok: string) =>
    tokenPinyin(
      tok,
      findWord(tok)?.pinyin ?? [...tok].map((c) => firstReading(chars[c]?.pinyin ?? "")).join(" "),
    );
  const row = findWord(word);
  const defs = useResolvedDefs(row?.definitions ?? chars[word]?.definitions ?? []);
  const gloss = defs.slice(0, 3).join("; ");

  return (
    <div
      className={`combined-card-surface context-surface${revealed ? " is-static" : ""}`}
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
      <div className="combined-card-stack">
        <div className="phonetic-tap-prompt">What does the marked word mean here?</div>
        <div className="context-sentence" lang="zh-CN">
          {sentence.tokens.map((tok, i) => {
            if (!isWordToken(tok)) {
              return (
                <span className="context-token is-punct" key={i}>
                  <span className="context-token-pinyin" />
                  <span className="context-token-hanzi">{tok}</span>
                </span>
              );
            }
            const cls = `context-token${tok === word ? " is-target" : ""}${
              revealed && onOpenEntity ? " is-explorable" : ""
            }`;
            return (
              <span
                className={cls}
                key={i}
                onClick={revealed && onOpenEntity ? () => onOpenEntity(tok) : undefined}
              >
                <span className="context-token-pinyin">{revealed ? pinyinOf(tok) : ""}</span>
                <span className="context-token-hanzi">{tok}</span>
              </span>
            );
          })}
        </div>
        {revealed && (
          <>
            <div className="context-answer">
              <span className="context-answer-word" lang="zh-CN">
                {word}
              </span>
              <span className="review-gloss">{gloss || "(no dictionary entry)"}</span>
            </div>
            <div className="context-english">{sentence.english}</div>
            <SpeakButton
              text={sentenceText(sentence)}
              className="review-tap-replay combined-replay"
              label="🔊 sentence"
            />
            <div className="combined-grade-block">
              <div className="combined-grade-row">
                <GradeButtons
                  ratings={["Again", "Good"]}
                  labels={{ Again: "Missed it", Good: "Had it" }}
                  onPick={(r) => onMark(r === "Good")}
                />
              </div>
            </div>
            <a
              className="context-source"
              href={tatoebaUrl(sentence)}
              target="_blank"
              rel="noreferrer"
            >
              Sentence from Tatoeba #{sentence.id} · CC BY 2.0 FR
            </a>
          </>
        )}
      </div>
    </div>
  );
}
