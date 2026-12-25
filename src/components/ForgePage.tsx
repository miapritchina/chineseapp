import { useEffect, useMemo, useRef, useState } from "react";
import { useSavedCtx } from "../state/contexts";
import { autoSpeak, stopSpeech } from "../lib/speech";
import { anySmushLeft, buildWordForgeRound, forgeWordPool, smush } from "../lib/forge";
import { Entity } from "./Entity";
import { GameRoundEnd } from "./GameRoundEnd";
import { WordList } from "./WordList";
import { DrillShell } from "./ui/DrillShell";
import { EmptyState } from "./ui/EmptyState";

interface Props {
  onClose: () => void;
  onOpenEntity: (key: string) => void;
}

// Word forge (v118, Smush-style — replaced the component forge): the
// tray scatters characters from the user's words; tap two to smush
// them into any saved word. Round ends when nothing combines; an
// empty tray is a perfect clear. A game — nothing is graded.
// v159 (owner): each tile shows its character's pinyin.
export function ForgePage({ onClose, onOpenEntity }: Props) {
  const { savedList } = useSavedCtx();

  const pool = useMemo(() => forgeWordPool(savedList.map((s) => s.word)), [savedList]);
  const [roundSeed, setRoundSeed] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const round = useMemo(() => buildWordForgeRound(pool), [pool, roundSeed]);

  const [selected, setSelected] = useState<number | null>(null);
  const [consumed, setConsumed] = useState<Set<number>>(() => new Set());
  const [formed, setFormed] = useState<string[]>([]);
  const [shake, setShake] = useState<[number, number] | null>(null);
  const shakeTimer = useRef<number | null>(null);

  useEffect(() => () => stopSpeech(), []);

  const newRound = () => {
    setRoundSeed((n) => n + 1);
    setSelected(null);
    setConsumed(new Set());
    setFormed([]);
    setShake(null);
  };

  if (!round) {
    return (
      <DrillShell label="Forge" onClose={onClose}>
        <EmptyState
          title="Not enough words yet."
          hint="Forge needs a handful of saved two-character words."
        />
      </DrillShell>
    );
  }

  const remaining = round.tiles.filter((_, i) => !consumed.has(i));
  const done = remaining.length === 0 || !anySmushLeft(remaining, round.wordSet);
  const perfect = remaining.length === 0;

  const tapTile = (i: number) => {
    if (consumed.has(i) || shake || done) return;
    if (selected === i) {
      setSelected(null);
      return;
    }
    if (selected === null) {
      setSelected(i);
      return;
    }
    const word = smush(round.tiles[selected], round.tiles[i], round.wordSet);
    if (word) {
      setConsumed((prev) => new Set(prev).add(selected).add(i));
      setFormed((prev) => [...prev, word]);
      setSelected(null);
      autoSpeak(word);
    } else {
      setShake([selected, i]);
      setSelected(null);
      if (shakeTimer.current) window.clearTimeout(shakeTimer.current);
      shakeTimer.current = window.setTimeout(() => setShake(null), 450);
    }
  };

  const formedWords = <WordList title="Made" words={formed} limit={20} onOpen={onOpenEntity} />;

  if (done) {
    return (
      <GameRoundEnd
        label="Forge"
        title={perfect ? "Every character used" : "Nothing left to join"}
        onAgain={newRound}
        onClose={onClose}
      >
        {formedWords}
      </GameRoundEnd>
    );
  }

  return (
    <DrillShell label="Forge" onClose={onClose}>
      <p className="ask game-ask">Join two into a word you know</p>
      <div className="grid forge-tray">
        {round.tiles.map((c, i) => {
          const wrong = shake !== null && shake.includes(i);
          return (
            <Entity
              key={`${c}-${i}`}
              itemKey={c}
              size={72}
              className={`tile${wrong ? " is-shaking" : ""}`}
              tone={consumed.has(i) ? "off" : wrong ? "wrong" : selected === i ? "gold" : undefined}
              onTap={() => tapTile(i)}
            />
          );
        })}
      </div>
      {formedWords}
    </DrillShell>
  );
}
