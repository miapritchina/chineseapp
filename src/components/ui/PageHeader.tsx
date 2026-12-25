import type { ReactNode } from "react";
import { DrillHelp } from "./DrillHelp";
import { Icon } from "./Icon";

interface Props {
  onBack: () => void;
  actions?: ReactNode;
  onSkip?: () => void;
  help?: ReactNode;
}

// Top of every full-screen page: back on the left, a few quiet controls
// on the right. No title and no counter (ADR-0024).
export function PageHeader({ onBack, actions, onSkip, help }: Props) {
  return (
    <header className="page-head">
      <button className="icon" type="button" aria-label="Back" onClick={onBack}>
        <Icon name="back" />
      </button>
      <div className="row-right">
        {actions}
        {help != null && <DrillHelp>{help}</DrillHelp>}
        {onSkip && (
          <button type="button" className="btn small mut" onClick={onSkip}>
            Skip
          </button>
        )}
      </div>
    </header>
  );
}
