import { speak } from "../../lib/speech";
import { Icon } from "./Icon";

// Stops propagation so it can sit inside a tap-to-advance surface.
export function SpeakButton({ text }: { text: string }) {
  return (
    <button
      type="button"
      className="icon"
      aria-label={`Play ${text}`}
      onClick={(e) => {
        e.stopPropagation();
        speak(text);
      }}
    >
      <Icon name="sound" />
    </button>
  );
}
