import { useEffect, useRef, useState } from "react";
import { useDictCtx } from "../state/contexts";
import { autoSpeak, stopSpeech } from "../lib/speech";
import { buildPairsBoard, tilesMatch, PAIRS_PER_BOARD, type PairTile } from "../lib/pairs";
import { resolveCrossRefs } from "../lib/gloss";
import { fitSize, zhSize } from "../lib/hanzi";
import { Entity } from "./Entity";
import { GameRoundEnd } from "./GameRoundEnd";
import { WordList } from "./WordList";
import { DrillShell } from "./ui/DrillShell";
import { EmptyState } from "./ui/EmptyState";

interface Props {
  // Candidate words, due-first (App builds it).
  words: string[];
  onClose: () => void;
  onOpenEntity: (key: string) => void;
}

const GLOSS_MAX = 40;

// Pairs board (v116): memory match, hanzi against meanings, material
// from the due queue so the exposure still counts for something —
// but nothing is graded.
export function PairsPage({ words, onClose, onOpenEntity }: Props) {
  const { findWord, ensureCached } = useDictCtx();
  const [board, setBoard] = useState<PairTile[] | null>(null);
  const [ready, setReady] = useState(false);
  const [faceUp, setFaceUp] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(() => new Set());
  const flipTimer = useRef<number | null>(null);

  const glossOf = (w: string) => {
    const defs = resolveCrossRefs(findWord(w)?.definitions ?? [], findWord);
    const g = defs[0] ?? "";
    return g.length > GLOSS_MAX ? g.slice(0, GLOSS_MAX - 1) + "…" : g;
  };

  // Hydrate the pool, then deal a board from whatever resolved.
  useEffect(() => {
    let cancelled = false;
    void ensureCached(words.slice(0, 60)).then(() => {
      if (cancelled) return;
      setBoard((prev) => prev ?? buildPairsBoard(words.slice(0, 60), glossOf));
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, ensureCached]);
  useEffect(() => () => stopSpeech(), []);

  const dealAgain = () => {
    setBoard(buildPairsBoard(words.slice(0, 60), glossOf));
    setFaceUp([]);
    setMatched(new Set());
  };

  if (board === null) {
    return (
      <DrillShell label="Pairs" onClose={onClose}>
        <EmptyState
          title={ready ? "Not enough words yet." : "Dealing…"}
          hint={ready ? `Pairs needs ${PAIRS_PER_BOARD} words with dictionary meanings.` : ""}
        />
      </DrillShell>
    );
  }

  const done = matched.size === board.length;

  const tapTile = (t: PairTile) => {
    if (matched.has(t.id) || faceUp.includes(t.id) || faceUp.length >= 2) return;
    const next = [...faceUp, t.id];
    setFaceUp(next);
    if (next.length < 2) return;
    const [a, b] = next.map((id) => board.find((x) => x.id === id)!);
    if (tilesMatch(a, b)) {
      setMatched((prev) => new Set(prev).add(a.id).add(b.id));
      setFaceUp([]);
      autoSpeak(a.word);
    } else {
      if (flipTimer.current) window.clearTimeout(flipTimer.current);
      flipTimer.current = window.setTimeout(() => setFaceUp([]), 750);
    }
  };

  if (done) {
    return (
      <GameRoundEnd label="Pairs" title="All matched" onAgain={dealAgain} onClose={onClose}>
        <WordList
          title="On this board"
          words={[...new Set(board.map((t) => t.word))]}
          onOpen={onOpenEntity}
        />
      </GameRoundEnd>
    );
  }

  return (
    <DrillShell label="Pairs" onClose={onClose}>
      <div className="grid pairs">
        {board.map((t) => {
          const isDone = matched.has(t.id);
          const up = isDone || faceUp.includes(t.id);
          return (
            <button
              key={t.id}
              type="button"
              className={`pair${isDone ? " is-done" : ""}${up ? "" : " is-down"}`}
              onClick={() => tapTile(t)}
              aria-label={up ? t.text : "Face-down tile"}
            >
              {!up ? (
                <span className="zh" style={zhSize(104)}>
                  〇
                </span>
              ) : t.kind === "hanzi" ? (
                <Entity itemKey={t.text} size={fitSize(t.text, 112, 109)} />
              ) : (
                t.text
              )}
            </button>
          );
        })}
      </div>
    </DrillShell>
  );
}
