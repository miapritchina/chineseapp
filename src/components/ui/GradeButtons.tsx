import type { RatingName } from "../../lib/fsrs";

// The FSRS rating names stay the data vocabulary; the buttons describe
// the relationship with the word, in the same words everywhere.
const LABELS: Record<RatingName, string> = {
  Again: "Forgot",
  Hard: "Barely",
  Good: "Knew it",
  Easy: "Confident",
};
const TONE: Record<RatingName, string> = {
  Again: "red",
  Hard: "mut",
  Good: "",
  Easy: "green",
};
const THREE: RatingName[] = ["Again", "Good", "Easy"];

interface Props {
  onPick: (rating: RatingName) => void;
  // Forgot / Knew it only, larger.
  two?: boolean;
  picked?: RatingName | null;
  // What is being graded, for screen readers.
  label?: string;
}

export function GradeButtons({ onPick, two = false, picked = null, label }: Props) {
  const ratings: RatingName[] = two ? ["Again", "Good"] : THREE;
  return (
    <div
      className={`grades${two ? " is-two" : ""}${picked ? " has-pick" : ""}`}
      role="group"
      aria-label={label}
    >
      {ratings.map((r) => (
        <button
          key={r}
          type="button"
          className={`btn ${two && r === "Good" ? "green" : TONE[r]}${picked === r ? " is-picked" : ""}`}
          aria-pressed={picked === r}
          onClick={(e) => {
            e.stopPropagation();
            onPick(r);
          }}
        >
          {LABELS[r]}
        </button>
      ))}
    </div>
  );
}
