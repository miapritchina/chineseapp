import { useRef } from "react";
import { Icon } from "./ui/Icon";

interface Props {
  value: string;
  onChange: (q: string) => void;
  onEnter?: () => void;
  // For a field that opened on request: × on an empty one puts it away.
  onClose?: () => void;
  placeholder: string;
  label: string;
  autoFocus?: boolean;
}

export function SearchBar({
  value,
  onChange,
  onEnter,
  onClose,
  placeholder,
  label,
  autoFocus,
}: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const clear = () => {
    if (!value) {
      onClose?.();
      return;
    }
    onChange("");
    ref.current?.focus();
  };

  return (
    <div className="field">
      <Icon name="find" />
      <input
        ref={ref}
        type="search"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") clear();
          else if (e.key === "Enter") onEnter?.();
        }}
      />
      {(value || onClose) && (
        <button
          type="button"
          className="icon"
          aria-label={value ? "Clear" : "Close"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={clear}
        >
          <Icon name="close" />
        </button>
      )}
    </div>
  );
}
