import type { ReactNode } from "react";
import { DrillShell } from "./ui/DrillShell";
import { EmptyState } from "./ui/EmptyState";

interface Props {
  label: string;
  title: string;
  hint?: string;
  children?: ReactNode;
  // Absent when there is nothing left to play.
  onAgain?: () => void;
  onClose: () => void;
}

// End of a short game round (v166): the result, then one more round or
// home. Rounds end on purpose — a finite game is easier to start.
export function GameRoundEnd({ label, title, hint, children, onAgain, onClose }: Props) {
  return (
    <DrillShell label={label} onClose={onClose}>
      <EmptyState title={title} hint={hint} />
      {children}
      <div className="page-foot">
        {onAgain && (
          <button type="button" className="btn red" onClick={onAgain}>
            Another round
          </button>
        )}
      </div>
    </DrillShell>
  );
}
