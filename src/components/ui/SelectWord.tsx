import { Icon } from "./Icon";

interface Props<T extends string> {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}

// A choice behind one red word. The phone's own picker does the rest.
export function SelectWord<T extends string>({ label, value, options, onChange }: Props<T>) {
  return (
    <span className="pick">
      {options.find(([v]) => v === value)?.[1]}
      <Icon name="caret" size={18} />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </span>
  );
}
