import type { Status } from "../hooks/useSaved";
import { usePopover } from "../hooks/usePopover";
import { Icon } from "./ui/Icon";

// v99 (ADR-0011): two selectable tiers. "wrote" and "review" remain in
// the Status type for legacy rows and show as learned and saved.
const CHOICES: { status: Status; label: string }[] = [
  { status: "saved", label: "Saved" },
  { status: "learned", label: "Learned" },
];

interface Props {
  status: Status | null;
  // Called with the picked status, or null to remove.
  onChange: (next: Status | null) => void;
}

export function StatusButton({ status, onChange }: Props) {
  const { open, setOpen, ref } = usePopover<HTMLDivElement>();
  const shown = status === "wrote" ? "learned" : status === "review" ? "saved" : status;
  const label = CHOICES.find((c) => c.status === shown)?.label;

  const pick = (next: Status | null) => {
    setOpen(false);
    onChange(next);
  };

  return (
    <div ref={ref} className="status">
      <button
        type="button"
        className={`icon${shown ? ` is-${shown}` : ""}`}
        aria-haspopup={shown ? "menu" : undefined}
        aria-expanded={shown ? open : undefined}
        aria-label={label ? `${label}. Change` : "Save"}
        onClick={(e) => {
          e.stopPropagation();
          if (shown === null) onChange("saved");
          else setOpen((v) => !v);
        }}
      >
        <Icon name={shown === "learned" ? "learned" : "star"} filled={shown !== null} />
      </button>
      {open && (
        <div className="menu" role="menu">
          {CHOICES.map((c) => (
            <button
              key={c.status}
              type="button"
              role="menuitemradio"
              aria-checked={shown === c.status}
              onClick={(e) => {
                e.stopPropagation();
                pick(c.status);
              }}
            >
              {c.label}
            </button>
          ))}
          <button
            type="button"
            role="menuitem"
            onClick={(e) => {
              e.stopPropagation();
              pick(null);
            }}
          >
            Remove
          </button>
        </div>
      )}
    </div>
  );
}
