import type { ReactNode } from "react";
import { usePopover } from "../../hooks/usePopover";
import { useUIStore } from "../../state/uiStore";

// The "?" in a drill's header: how it works, and the way to report a
// problem with the card on screen (the menu is a page away from here).
export function DrillHelp({ children }: { children: ReactNode }) {
  const { open, setOpen, ref } = usePopover<HTMLDivElement>();
  const reportBug = useUIStore((s) => s.setShowBugReport);

  return (
    <div className="help" ref={ref}>
      <button
        type="button"
        className="icon"
        aria-label="How this works"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        ?
      </button>
      {open && (
        <div className="help-text" role="dialog" aria-label="How this works">
          <p>{children}</p>
          <button
            type="button"
            className="btn small red"
            onClick={() => {
              setOpen(false);
              reportBug(true);
            }}
          >
            Report a bug
          </button>
        </div>
      )}
    </div>
  );
}
