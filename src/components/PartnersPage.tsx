import { useEffect, useMemo, useRef, useState } from "react";
import { useDictCtx, useSavedCtx } from "../state/contexts";
import { autoSpeak, prefetchSpeech, stopSpeech } from "../lib/speech";
import { isWordToken, makeKnown, tatoebaUrl, type SentenceBank } from "../lib/sentences";
import { buildPartnerRound, partnerBases, type PartnerCard } from "../lib/partners";
import { track } from "../lib/analytics";
import { DRILL_HELP } from "../lib/drillHelp";
import { useSentenceBank } from "../hooks/useSentenceBank";
import { fitSize } from "../lib/hanzi";
import { DrillShell } from "./ui/DrillShell";
import { EmptyState } from "./ui/EmptyState";
import { Entity } from "./Entity";
import { SentenceLine, type SentencePiece } from "./SentenceLine";
import { WordList } from "./WordList";
import { GameRoundEnd } from "./GameRoundEnd";

const FAMILY_SHOWN = 4;

interface Props {
  // Candidate words, due-first (App builds it).
  words: string[];
  onClose: () => void;
  onOpenEntity: (key: string) => void;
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
      <DrillShell label="Partners" onClose={onClose}>
        <EmptyState title={title} hint={hint} />
      </DrillShell>
    );
  }

  const card = index < round.length ? round[index] : null;

  if (!card) {
    const got = round.length - missed.length;
    return (
      <GameRoundEnd
        label="Partners"
        title={`${got} of ${round.length} right`}
        onAgain={() => deal(bank)}
        onClose={onClose}
      >
        <WordList
          title="Worth another look"
          words={[...new Set(missed.map((c) => c.base))]}
          onOpen={onOpenEntity}
        />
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
    <DrillShell key={index} label="Partners" onClose={onClose} help={DRILL_HELP.partners}>
      <PartnerCardView
        card={card}
        picked={picked}
        onPick={pick}
        onNext={next}
        onOpenEntity={onOpenEntity}
      />
    </DrillShell>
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
  onOpenEntity: (key: string) => void;
}) {
  const { base, partner, sentence, spot } = card;
  const answered = picked !== null;

  const filled: SentencePiece = answered
    ? { text: partner, kind: "word", tone: "right" }
    : { text: "", answer: partner, kind: "gap" };
  const noun: SentencePiece = { text: base, kind: "word", tone: "gold" };
  const pieces = sentence.tokens.flatMap((tok, i): SentencePiece[] => {
    if (i === spot.index) return spot.fused ? [filled, noun] : [filled];
    if (i === spot.baseIndex) return [noun];
    return [{ text: tok, kind: isWordToken(tok) ? "word" : "punct" }];
  });
  const column = card.options.some((o) => [...o].length > 1);
  const size = column ? Math.min(...card.options.map((o) => fitSize(o, 64))) : 84;

  return (
    <div
      className="card is-left"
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
      <p className="partner-en">{sentence.english}</p>
      <SentenceLine pieces={pieces} max={84} revealed={answered} onOpen={onOpenEntity} />
      <div className={`grid options${column ? " is-column" : ""}`}>
        {card.options.map((option) => (
          <Entity
            key={option}
            itemKey={option}
            size={size}
            pinyin={answered ? "show" : "hide"}
            ariaLabel={option}
            tone={
              !answered
                ? undefined
                : option === partner
                  ? "right"
                  : option === picked
                    ? "wrong"
                    : undefined
            }
            onTap={answered ? onOpenEntity : onPick}
          />
        ))}
      </div>
      {answered && (
        <div className="page-foot after">
          {card.family.length > 0 && (
            <p className="mut">
              Also{" "}
              {card.family.slice(0, FAMILY_SHOWN).map((p) => (
                <span key={p} className="zh also-word" lang="zh-Hans">
                  {p + base}
                </span>
              ))}
            </p>
          )}
          <a
            className="source"
            href={tatoebaUrl(sentence)}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
          >
            Tatoeba, CC BY 2.0
          </a>
        </div>
      )}
    </div>
  );
}
