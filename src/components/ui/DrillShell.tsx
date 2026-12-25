import type { CSSProperties, ReactNode } from "react";
import { PageHeader } from "./PageHeader";

interface Props {
  // Names the page for screen readers; nothing on screen repeats it.
  label: string;
  onClose: () => void;
  onSkip?: () => void;
  help?: ReactNode;
  actions?: ReactNode;
  // Per-card CSS vars (random typeface sets --font-hanzi here).
  style?: CSSProperties;
  children: ReactNode;
}

// Shared frame of every drill, game and lesson.
export function DrillShell({ label, onClose, onSkip, help, actions, style, children }: Props) {
  return (
    <section className="page" aria-label={label} style={style}>
      <PageHeader onBack={onClose} onSkip={onSkip} help={help} actions={actions} />
      <div className="page-fill">{children}</div>
    </section>
  );
}
