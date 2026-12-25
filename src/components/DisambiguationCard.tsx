import { useEffect } from "react";
import { autoSpeak, stopSpeech } from "../lib/speech";
import { Entity } from "./Entity";

interface Props {
  // The character that just failed (or is about to surface) and triggered
  // the cluster check.
  focus: string;
  // Other cluster members to compare against.
  neighbors: string[];
  onContinue: () => void;
  // Open the EntitySheet for a tapped cluster member.
  onOpenEntity?: (key: string) => void;
}

// Side-by-side compare view. Shown once per session when a card hits the
// leech threshold AND is in a known confusion cluster (see
// src/lib/confusionClusters.mjs). The contract is just informational —
// the user reads the contrast, then taps Continue and lands on the
// regular review prompt for the focus char. No grading happens here.
export function DisambiguationCard({ focus, neighbors, onContinue, onOpenEntity }: Props) {
  const all = [focus, ...neighbors];

  // Nothing is graded here, so the focus character speaks as it appears
  // (v154) — half of what makes a cluster confusable is whether the
  // members sound alike. Keyed on the focus alone: `neighbors` is a
  // fresh array each render and would re-fire the audio.
  useEffect(() => {
    autoSpeak(focus);
    return () => stopSpeech();
  }, [focus]);

  return (
    <div className="card">
      <p className="ask">Easily confused</p>
      <div className="grid options" style={{ ["--rg" as string]: 34 }}>
        {all.map((c, i) => (
          <Entity
            key={c}
            itemKey={c}
            size={130}
            meaning
            tone={i === 0 ? "gold" : undefined}
            onTap={onOpenEntity}
          />
        ))}
      </div>
      <div className="page-foot">
        <button type="button" className="btn red" onClick={onContinue}>
          Continue
        </button>
      </div>
    </div>
  );
}
