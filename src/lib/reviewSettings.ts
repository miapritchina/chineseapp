import type { Facet } from "./types";

export interface ReviewSettings {
  enabledFacets: Facet[];
  randomOrder: boolean;
  // "Include word characters" (v135 — key name kept for stored
  // settings compat): each character of a saved multi-char word gets
  // its own recognition card. Off by default.
  includeSubchars: boolean;
  // Cards per session (v110, owner-chosen; null = everything due).
  sessionSize: number | null;
  // Speak answers on reveal (v114, default on).
  autoSpeak: boolean;
}

const SETTINGS_KEY = "chinese.reviewSettings";
export const DEFAULT_SESSION_SIZE = 25;

// The graded drills, in the order Practice lists them. New words and
// Family sweep are games and never part of a session's settings.
export const DRILL_FACETS = [
  "meaningRecognition",
  "reverseRecognition",
  "clozeChar",
  "clusterRecall",
  "production",
] as const satisfies readonly Facet[];
export type DrillFacet = (typeof DRILL_FACETS)[number];
const KNOWN_FACETS = new Set<Facet>(DRILL_FACETS);

// Default-on facet: the recognition card. Everything else is opt-in.
const DEFAULT_FACETS: Facet[] = ["meaningRecognition"];

// The Recognition toggle is stored as meaningRecognition; the card
// grades meaning + sound together (v102), so starting a session also
// enables the sound facet's rows.
export function expandFacets(enabled: Iterable<Facet>): Facet[] {
  const out = [...enabled];
  if (out.includes("meaningRecognition")) out.push("soundRecognition");
  return out;
}

export function loadSettings(): ReviewSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ReviewSettings>;
      if (Array.isArray(parsed.enabledFacets)) {
        const cleaned = (parsed.enabledFacets as Facet[]).filter((f) => KNOWN_FACETS.has(f));
        const size =
          parsed.sessionSize === null
            ? null
            : typeof parsed.sessionSize === "number" && parsed.sessionSize > 0
              ? parsed.sessionSize
              : DEFAULT_SESSION_SIZE;
        return {
          enabledFacets: cleaned.length > 0 ? cleaned : DEFAULT_FACETS,
          randomOrder: !!parsed.randomOrder,
          includeSubchars: !!parsed.includeSubchars,
          sessionSize: size,
          autoSpeak: parsed.autoSpeak !== false,
        };
      }
    }
  } catch {
    /* ignore */
  }
  return {
    enabledFacets: DEFAULT_FACETS,
    randomOrder: false,
    includeSubchars: false,
    sessionSize: DEFAULT_SESSION_SIZE,
    autoSpeak: true,
  };
}

// The saved settings, ready to hand to ReviewPage: the Recognition
// toggle expanded to both its facet rows. Used by App's "Just start"
// flow.
export function loadStartSettings(): ReviewSettings {
  const s = loadSettings();
  return { ...s, enabledFacets: expandFacets(s.enabledFacets) };
}

export function saveSettings(s: ReviewSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
