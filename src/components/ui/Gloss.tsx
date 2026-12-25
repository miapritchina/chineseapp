interface Props {
  defs: string[];
  // Keeps the first few when the card has little room.
  limit?: number;
}

// The answer side of a card: meanings, set as large as their length allows.
export function Gloss({ defs, limit }: Props) {
  const text = (limit ? defs.slice(0, limit) : defs).join("; ") || "No dictionary entry";
  const size = text.length > 70 ? " is-vlong" : text.length > 24 ? " is-long" : "";
  return <p className={`answer${size}`}>{text}</p>;
}
