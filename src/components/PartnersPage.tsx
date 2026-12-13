import { useEffect, useMemo, useRef, useState } from "react";
import { useCharsCtx, useDictCtx, useSavedCtx } from "../state/contexts";
import { autoSpeak, firstReading, prefetchSpeech, stopSpeech } from "../lib/speech";
import {
  isWordToken,
  makeKnown,
  tatoebaUrl,
  tokenPinyin,
  type SentenceBank,
} from "../lib/sentences";
import { buildPartnerRound, partnerBases, type PartnerCard } from "../lib/partners";
import { track } from "../lib/analytics";
import { DRILL_HELP } from "../lib/drillHelp";
import { useSentenceBank } from "../hooks/useSentenceBank";
import { PageHeader } from "./ui/PageHeader";
import { EmptyState } from "./ui/EmptyState";
import { GameRoundEnd } from "./GameRoundEnd";

const FAMILY_SHOWN = 4;

interface Props {
  // Candidate words, due-first (App builds it).
  words: string[];
  onClose: () => void;
  onOpenEntity?: (key: string) => void;
}

// Partners (v169, owner's idea — "coupled words"): a real sentence
// with the verb missing next to a noun the user knows; pick the verb.
// The noun's other partners are the wrong answers (打 / 接 / 回 电话).
// A game: nothing is graded.
export function PartnersPage({ words, onClose, onOpenEntity }: Props) {
  const { ensureCached } = useDictCtx();
  const { savedList } = useSavedCtx();
  const { bank, failed } = useSentenceBank();

  const isKnown = useMemo(() => makeKnown(savedList.map((s) => s.word)), [savedList]);
  const [round, setRound] = useState<PartnerCard[] | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [missed, setMissed] = useState<PartnerCard[]>([]);
  const played = useRef<Set<string>>(new Set());

  const deal = (b: SentenceBank) => {
    const bases = partnerBases(b, words, isKnown);
    let cards = buildPartnerRound(b, bases, isKnown, played.current);
    if (cards.length === 0 && played.current.size > 0) {
      played.current = new Set();
      cards = buildPartnerRound(b, bases, isKnown);
    }
    for (const c of cards) played.current.add(`${c.partner} ${c.base}`);
    setRound(cards);
    setIndex(0);
    setPicked(null);
    setMissed([]);
    void ensureCached([
      ...new Set(cards.flatMap((c) => [...c.sentence.tokens.filter(isWordToken), ...c.options])),
    ]);
    prefetchSpeech(cards.map((c) => c.partner + c.base));
  };

  useEffect(() => {
    if (bank && round === null) deal(bank);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bank]);
  useEffect(() => () => stopSpeech(), []);

  if (!bank || round === null || round.length === 0) {
    const title = failed
      ? "Couldn't load the sentences."
      : !bank || round === null
        ? "Loading sentences…"
        : "No partner words for your words yet.";
    const hint = failed
      ? "Check your connection and try again."
      : bank && round
        ? "Save a few everyday nouns — 电话, 衣服, 咖啡 — and their partners show up here."
        : "";
    return (
      <div className="review-root">
        <PageHeader onBack={onClose} tag="Partners" progress="" />
        <EmptyState variant="review" title={title} hint={hint} />
      </div>
    );
  }

  const card = index < round.length ? round[index] : null;

  if (!card) {
    const got = round.length - missed.length;
    return (
      <GameRoundEnd
        tag="Partners"
        title={`${got} of ${round.length} right`}
        hint={missed.length > 0 ? "Worth another look:" : "Every one. ✨"}
        onAgain={() => deal(bank)}
        onClose={onClose}
      >
        {missed.length > 0 && (
          <div className="pairs-review-row">
            {missed.map((c) => (
              <button
                key={`${c.partner} ${c.base}`}
                type="button"
                className="sort-pill"
                onClick={onOpenEntity ? () => onOpenEntity(c.base) : undefined}
              >
                {c.partner}
                {c.base}
              </button>
            ))}
          </div>
        )}
      </GameRoundEnd>
    );
  }

  const pick = (option: string) => {
    setPicked(option);
    // The verb is one of the options, so its sound waits for the pick.
    autoSpeak(card.partner + card.base, undefined, card.partner);
  };
  const next = () => {
    const nextMissed = picked === card.partner ? missed : [...missed, card];
    setMissed(nextMissed);
    setPicked(null);
    setIndex(index + 1);
    if (index + 1 === round.length) {
      track("game_round_end", {
        game: "partners",
        right: round.length - nextMissed.length,
        answered: round.length,
      });
    }
  };

  return (
    <div className="review-root">
      <PageHeader
        onBack={onClose}
        tag="Partners"
        progress={`${index + 1} / ${round.length}`}
        help={DRILL_HELP.partners}
      />
      <PartnerCardView
        key={index}
        card={card}
        picked={picked}
        onPick={pick}
        onNext={next}
        onOpenEntity={onOpenEntity}
      />
    </div>
  );
}

function PartnerCardView({
  card,
  picked,
  onPick,
  onNext,
  onOpenEntity,
}: {
  card: PartnerCard;
  picked: string | null;
  onPick: (option: string) => void;
  onNext: () => void;
  onOpenEntity?: (key: string) => void;
}) {
  const { findWord } = useDictCtx();
  const { chars } = useCharsCtx();
  const { base, partner, sentence, spot } = card;
  const answered = picked !== null;
  const correct = picked === partner;

  const pinyinOf = (tok: string) =>
    tokenPinyin(
      tok,
      findWord(tok)?.pinyin ?? [...tok].map((c) => firstReading(chars[c]?.pinyin ?? "")).join(" "),
    );
  const open = (key: string) =>
    answered && onOpenEntity
      ? (e: { stopPropagation: () => void }) => {
          e.stopPropagation();
          onOpenEntity(key);
        }
      : undefined;
  const word = (tok: string, key: string, extra = "") => (
    <span
      className={`context-token${extra}${answered && onOpenEntity ? " is-explorable" : ""}`}
      key={key}
      onClick={open(tok)}
    >
      <span className="context-token-pinyin">{answered ? pinyinOf(tok) : ""}</span>
      <span className="context-token-hanzi">{tok}</span>
    </span>
  );
  const gap = (key: string) =>
    answered ? (
      word(partner, key, correct ? " is-filled is-correct" : " is-filled is-reveal")
    ) : (
      <span className="context-token is-gap" key={key} aria-label="missing word">
        <span className="context-token-pinyin" />
        <span className="context-token-hanzi">▢</span>
      </span>
    );

  return (
    <div
      className={`combined-card-surface context-surface${answered ? "" : " is-static"}`}
      onClick={answered ? onNext : undefined}
      role={answered ? "button" : undefined}
      tabIndex={answered ? 0 : undefined}
      onKeyDown={(e) => {
        if (answered && (e.key === " " || e.key === "Enter")) {
          e.preventDefault();
          onNext();
        }
      }}
      aria-label={answered ? "Tap anywhere for the next one" : undefined}
    >
      <div className="combined-card-stack">
        <div className="phonetic-tap-prompt">Which word completes it?</div>
        <div className="partner-english">{sentence.english}</div>
        <div className="context-sentence" lang="zh-CN">
          {sentence.tokens.flatMap((tok, i) => {
            if (i === spot.index) {
              return spot.fused
                ? [gap(`${i}g`), word(base, `${i}b`, " is-target")]
                : [gap(`${i}g`)];
            }
            if (i === spot.baseIndex) return [word(tok, `${i}`, " is-target")];
            if (isWordToken(tok)) return [word(tok, `${i}`)];
            return [
              <span className="context-token is-punct" key={i}>
                <span className="context-token-pinyin" />
                <span className="context-token-hanzi">{tok}</span>
              </span>,
            ];
          })}
        </div>
        <div className="partner-options">
          {card.options.map((option) => {
            const state = !answered
              ? ""
              : option === partner
                ? correct
                  ? " is-correct"
                  : " is-reveal"
                : option === picked
                  ? " is-wrong"
                  : "";
            return (
              <button
                key={option}
                type="button"
                lang="zh-CN"
                className={`partner-option${state}`}
                onClick={
                  answered
                    ? open(option)
                    : (e) => {
                        e.stopPropagation();
                        onPick(option);
                      }
                }
              >
                {option}
              </button>
            );
          })}
        </div>
        {answered && (
          <>
            {card.family.length > 0 && (
              <div className="partner-family" lang="zh-CN">
                <span lang="en">Also: </span>
                {card.family
                  .slice(0, FAMILY_SHOWN)
                  .map((p) => p + base)
                  .join(" · ")}
              </div>
            )}
            <a
              className="context-source"
              href={tatoebaUrl(sentence)}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              Sentence from Tatoeba #{sentence.id} · CC BY 2.0 FR
            </a>
          </>
        )}
      </div>
    </div>
  );
}
