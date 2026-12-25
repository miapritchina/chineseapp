import { useEffect, useMemo, useRef, useState } from "react";
import { useDictCtx, useSavedCtx } from "../state/contexts";
import { autoSpeak, stopSpeech } from "../lib/speech";
import {
  CHAIN_LIVES,
  chainBuildState,
  chainPool,
  nextChainStep,
  pickChainStart,
  type ChainStep,
} from "../lib/chain";
import { fitSize, zhSize } from "../lib/hanzi";
import { Entity } from "./Entity";
import { GameRoundEnd } from "./GameRoundEnd";
import { WordList } from "./WordList";
import { DrillShell } from "./ui/DrillShell";
import { EmptyState } from "./ui/EmptyState";
import { Icon } from "./ui/Icon";

interface Props {
  onClose: () => void;
  onOpenEntity: (key: string) => void;
}

// 词语接龙 (v117): grow a chain of the user's words, each linked by
// a character of the previous word.
//
// v121 (owner: "give a bunch of characters from which I can build the
// next word"): nothing is offered to recognize — no candidate words,
// no meanings. The link character is on the board and you build the
// continuation from a tray of loose characters. Any of your unused
// words starting with the link counts; a character that leads nowhere
// breaks the chain. Still a game — nothing is graded.
//
// v156: any unused word CONTAINING the link counts, in any position —
// the link is a highlighted tray tile and you build the whole word.
// v157: the next link is the word's new character, not its last one.
// v161: three lives — a wrong tile costs one and resets the word.
export function ChainPage({ onClose, onOpenEntity }: Props) {
  const { savedList } = useSavedCtx();
  const { ensureCached } = useDictCtx();
  const pool = useMemo(() => chainPool(savedList.map((s) => s.word)), [savedList]);

  const [chain, setChain] = useState<string[]>([]);
  const [step, setStep] = useState<ChainStep | null>(null);
  // Characters tapped so far for the word in progress.
  const [built, setBuilt] = useState("");
  const [usedTiles, setUsedTiles] = useState<number[]>([]);
  const [wrongTile, setWrongTile] = useState<number | null>(null);
  const [lives, setLives] = useState(CHAIN_LIVES);
  // What the last wrong tap spelled.
  const [missed, setMissed] = useState<string | null>(null);
  const [best, setBest] = useState(0);

  // Glosses are only shown for words already in the chain, so this is
  // a background nicety, not gating.
  useEffect(() => {
    void ensureCached(pool.slice(0, 60));
  }, [pool, ensureCached]);

  const startRun = () => {
    const start = pickChainStart(pool);
    setBuilt("");
    setUsedTiles([]);
    setWrongTile(null);
    setLives(CHAIN_LIVES);
    setMissed(null);
    setChain(start ? [start] : []);
    setStep(start ? nextChainStep(start, pool, new Set([start])) : null);
    if (start) autoSpeak(start);
  };

  const dealtRef = useRef(false);
  useEffect(() => {
    if (dealtRef.current || pool.length < 5) return;
    dealtRef.current = true;
    startRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool]);
  useEffect(() => () => stopSpeech(), []);

  const score = Math.max(0, chain.length - 1);
  useEffect(() => {
    if (score > best) setBest(score);
  }, [score, best]);

  if (pool.length < 5 || (chain.length === 0 && !step)) {
    return (
      <DrillShell label="Chain" onClose={onClose}>
        <EmptyState
          title="Not enough words yet."
          hint="Chain needs a few saved words that share characters."
        />
      </DrillShell>
    );
  }

  const broken = lives === 0;
  const deadEnd = !broken && step === null && chain.length > 0;
  const over = broken || deadEnd;

  const tapTile = (i: number) => {
    if (!step || over) return;
    const next = built + step.tray[i];
    const state = chainBuildState(next, step.answers);
    if (state === "dead") {
      setWrongTile(i);
      setMissed(next);
      setLives((l) => l - 1);
      setBuilt("");
      setUsedTiles([]);
      return;
    }
    setWrongTile(null);
    if (state === "building") {
      setBuilt(next);
      setUsedTiles((prev) => [...prev, i]);
      return;
    }
    const word = next;
    const nextChain = [...chain, word];
    setChain(nextChain);
    setBuilt("");
    setUsedTiles([]);
    setMissed(null);
    setStep(nextChainStep(word, pool, new Set(nextChain), Math.random, step.link));
    autoSpeak(word);
  };

  const clearBuild = () => {
    setBuilt("");
    setUsedTiles([]);
  };

  const head = chain[chain.length - 1];

  if (over) {
    return (
      <GameRoundEnd
        label="Chain"
        title={deadEnd ? `All ${score} links. Nothing left to add.` : `${score} in a row`}
        hint={score < best ? `Best this visit: ${best}` : undefined}
        onAgain={startRun}
        onClose={onClose}
      >
        {step && <WordList title="It could have been" words={step.answers} onOpen={onOpenEntity} />}
        <WordList title="Your chain" words={chain} onOpen={onOpenEntity} />
      </GameRoundEnd>
    );
  }

  return (
    <DrillShell
      label="Chain"
      onClose={onClose}
      actions={
        <span className="hearts" role="img" aria-label={`${lives} of ${CHAIN_LIVES} lives left`}>
          {Array.from({ length: CHAIN_LIVES }, (_, i) => (
            <span key={i} className={i < lives ? undefined : "is-lost"}>
              <Icon name="heart" size={18} filled />
            </span>
          ))}
        </span>
      }
    >
      <div className="chain-word">
        {[...head].map((c, i) => (
          <Entity
            key={`${c}-${i}`}
            itemKey={c}
            size={fitSize(head, 172)}
            tone={c === step?.link ? "gold" : undefined}
            onTap={() => onOpenEntity(head)}
          />
        ))}
      </div>
      <div className="built">
        {built ? (
          <button type="button" aria-label="Clear" onClick={clearBuild}>
            <span className="zh" lang="zh-Hans" style={zhSize(60)}>
              {built}
            </span>
          </button>
        ) : (
          <p className="ask">
            {missed ? (
              <>
                <span className="zh red">{missed}</span> starts none of your words
              </>
            ) : (
              <>
                Next word with <span className="zh">{step?.link}</span>
              </>
            )}
          </p>
        )}
      </div>
      <div className="grid chain-tray">
        {step?.tray.map((c, i) => (
          <Entity
            key={`${c}-${i}`}
            itemKey={c}
            size={60}
            className={`tile${wrongTile === i ? " is-shaking" : ""}`}
            tone={
              usedTiles.includes(i)
                ? "off"
                : wrongTile === i
                  ? "wrong"
                  : c === step.link
                    ? "gold"
                    : undefined
            }
            onTap={() => tapTile(i)}
          />
        ))}
      </div>
    </DrillShell>
  );
}
