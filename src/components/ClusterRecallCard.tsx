import { useEffect, useState } from "react";
import { autoSpeak, prefetchSpeech, stopSpeech } from "../lib/speech";
import type { ClusterMemberResult } from "../lib/drillGen";
import { useDictCtx } from "../state/contexts";
import { resolveCrossRefs, tidyGloss } from "../lib/gloss";
import { fitSize } from "../lib/hanzi";
import { Entity } from "./Entity";
import { Icon } from "./ui/Icon";

interface Props {
  // 3–4 related saved words (see buildClusters). Each member is graded
  // from what the user reports — missed members get Again, the rest
  // Good (useReview.gradeCluster; only rows due now are touched).
  cluster: string[];
  onGraded: (results: ClusterMemberResult[]) => void;
  // Open the EntitySheet for a revealed word (tap on the card itself).
  onOpenEntity?: (key: string) => void;
}

// Whole-cluster recall (Stern & Halamish 2023: recalling a small group
// of related words together beats reviewing them in isolation). v107:
// one cluster per card, mixed into the regular session queue like any
// other drill. Rebalance stage 1: the single group grade is gone —
// mark the words you missed with ×, Continue grades each
// member individually.
export function ClusterRecallCard({ cluster, onGraded, onOpenEntity }: Props) {
  const { findWord } = useDictCtx();
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  // Every member speaks when it's tapped open — warm them all up front.
  useEffect(() => {
    prefetchSpeech(cluster);
  }, [cluster]);
  const [missed, setMissed] = useState<Set<string>>(() => new Set());
  const allRevealed = cluster.every((w) => revealed.has(w));

  const toggleMissed = (w: string) => {
    setMissed((prev) => {
      const n = new Set(prev);
      if (n.has(w)) n.delete(w);
      else n.add(w);
      return n;
    });
  };

  const size = Math.min(...cluster.map((w) => fitSize(w, 84, 190)));

  return (
    <div className="card is-left">
      <div className="cluster">
        {cluster.map((w) => {
          const isRevealed = revealed.has(w);
          const isMissed = missed.has(w);
          const row = findWord(w);
          return (
            <div key={w} className="cluster-row">
              <Entity
                itemKey={w}
                size={size}
                pinyin={isRevealed ? "show" : "hide"}
                tone={isMissed ? "wrong" : undefined}
                ariaLabel={isRevealed ? w : `Reveal ${w}`}
                // First tap reveals; a tap on a revealed word opens it.
                onTap={() => {
                  if (isRevealed) {
                    onOpenEntity?.(w);
                    return;
                  }
                  setRevealed((prev) => new Set(prev).add(w));
                  autoSpeak(w);
                }}
              />
              <span className="cluster-text">
                {isRevealed &&
                  resolveCrossRefs((row?.definitions ?? []).slice(0, 2), findWord)
                    .map(tidyGloss)
                    .join("; ")}
              </span>
              {isRevealed && (
                <button
                  type="button"
                  className={`icon${isMissed ? " red" : ""}`}
                  aria-label={`Forgot ${w}`}
                  aria-pressed={isMissed}
                  onClick={() => toggleMissed(w)}
                >
                  <Icon name="close" />
                </button>
              )}
            </div>
          );
        })}
      </div>
      <div className="page-foot">
        {allRevealed ? (
          <button
            type="button"
            className={`btn ${missed.size === 0 ? "green" : "red"}`}
            onClick={() => {
              stopSpeech();
              onGraded(cluster.map((w) => ({ word: w, missed: missed.has(w) })));
            }}
          >
            {missed.size === 0 ? "Knew all" : "Continue"}
          </button>
        ) : (
          <p className="ask">Recall each one, then tap to check</p>
        )}
      </div>
    </div>
  );
}
