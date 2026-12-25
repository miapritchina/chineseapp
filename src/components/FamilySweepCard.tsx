import { useEffect, useState } from "react";
import { autoSpeak, stopSpeech } from "../lib/speech";
import { buildFamilySweep, familySweepScore } from "../lib/drillGen";
import type { PhoneticComponent } from "../hooks/usePhoneticComponents";
import { Entity } from "./Entity";
import { EmptyState } from "./ui/EmptyState";

interface Props {
  component: PhoneticComponent;
  pool: PhoneticComponent[];
  charExists: (char: string) => boolean;
  // 0–1 performance score: hits / (members + wrong taps), so a near-
  // miss earns partial credit instead of a full lapse (rebalance
  // stage 3).
  onScore: (score: number) => void;
  // Open the EntitySheet for a tapped character (post-confirm).
  onOpenEntity?: (key: string) => void;
}

// Drill 4: spot the component — tap every character built with it;
// decoys come from other components' families.
export function FamilySweepCard({ component, pool, charExists, onScore, onOpenEntity }: Props) {
  const [task] = useState(() => buildFamilySweep(component, pool, charExists));
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    autoSpeak(component.char);
    return () => stopSpeech();
  }, [component.char]);

  if (!task) return <EmptyState title={`Not enough characters with ${component.char}.`} />;

  const memberSet = new Set(task.members);
  const toggle = (c: string) => {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(c)) n.delete(c);
      else n.add(c);
      return n;
    });
  };

  const advance = () => {
    if (!confirmed) return;
    onScore(familySweepScore(task.members, selected));
  };

  return (
    <div className="card" onClick={confirmed ? advance : undefined}>
      <div className="sweep-head">
        <Entity itemKey={component.char} size={180} pinyin="none" onTap={onOpenEntity} />
        <div>
          <span className="py" style={{ ["--p" as string]: 36 }}>
            {component.pinyinTones || component.pinyin}
          </span>
          <span className="mut">find it inside</span>
        </div>
      </div>
      <div className="grid" style={{ ["--gap" as string]: "30px" }}>
        {task.grid.map((c) => {
          const isMember = memberSet.has(c);
          const isSelected = selected.has(c);
          return (
            <Entity
              key={c}
              itemKey={c}
              size={70}
              pinyin={confirmed ? "show" : "hide"}
              ariaLabel={c}
              tone={
                !confirmed
                  ? isSelected
                    ? "gold"
                    : undefined
                  : isMember
                    ? isSelected
                      ? "right"
                      : "gold"
                    : isSelected
                      ? "wrong"
                      : undefined
              }
              onTap={!confirmed ? toggle : onOpenEntity}
            />
          );
        })}
      </div>
      <div className="page-foot">
        {!confirmed ? (
          <button
            type="button"
            className="btn red"
            disabled={selected.size === 0}
            onClick={(e) => {
              e.stopPropagation();
              setConfirmed(true);
            }}
          >
            Check
          </button>
        ) : (
          <p className="ask">
            {task.members.some((c) => !selected.has(c)) ? "Gold: the ones you missed" : " "}
          </p>
        )}
      </div>
    </div>
  );
}
