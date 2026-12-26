import type { Status } from "../hooks/useSaved";
import { usePopover } from "../hooks/usePopover";
import { Icon } from "./ui/Icon";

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
  const label = CHOICES.find((c) => c.status === status)?.label;

  const pick = (next: Status | null) => {
    setOpen(false);
    onChange(next);
  };

  return (
    <div ref={ref} className="status">
      <button
        type="button"
        className={`icon${status ? ` is-${status}` : ""}`}
        aria-haspopup={status ? "menu" : undefined}
        aria-expanded={status ? open : undefined}
        aria-label={label ? `${label}. Change` : "Save"}
        onClick={(e) => {
          e.stopPropagation();
          if (status === null) onChange("saved");
          else setOpen((v) => !v);
        }}
      >
        <Icon name={status === "learned" ? "learned" : "star"} filled={status !== null} />
      </button>
      {open && (
        <div className="menu" role="menu">
          {CHOICES.map((c) => (
            <button
              key={c.status}
              type="button"
              role="menuitemradio"
              aria-checked={status === c.status}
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
