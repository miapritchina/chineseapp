import type { ModalEntry } from "./types";

// Everything auto-captured with a bug report, so the maintainer doesn't need
// a screenshot to know where the reporter was. Stored verbatim in
// bug_reports.context (JSONB).
export interface BugContext {
  page: string; // human label, e.g. "Review", "Word sheet"
  hash: string; // raw location.hash for the exact route
  entity: string | null; // active word/char, e.g. "word:你好" | "char:好"
  version: string; // the "chinese vNN" build label
  userAgent: string;
  viewport: string; // "390×844"
  language: string;
  standalone: boolean; // running as an installed PWA
  online: boolean;
  timestamp: string; // ISO
}

export interface PageInput {
  hash: string;
  top: ModalEntry | null;
}

const PAGE_LABELS: Record<string, string> = {
  "#/review": "Practice",
  "#/cards": "Flashcards",
  "#/read": "Read",
  "#/classic": "三字经 Classic",
  "#/dao": "道德经 Dao De Jing",
  "#/sentence": "Build a sentence",
  "#/stats": "Stats",
  "#/menu": "Menu",
};

// The surface the reporter is looking at. An open word or character page
// wins over the underlying route — that's what's on screen.
export function describePage({ hash, top }: PageInput): string {
  if (top) return `${top.kind === "word" ? "Word" : "Character"} page`;
  return PAGE_LABELS[hash] ?? "Words";
}

export function buildBugContext(input: PageInput & { version: string }): BugContext {
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  const standalone =
    (typeof window !== "undefined" &&
      !!window.matchMedia?.("(display-mode: standalone)").matches) ||
    // iOS Safari's non-standard flag for a home-screen PWA.
    (nav as unknown as { standalone?: boolean })?.standalone === true;
  return {
    page: describePage(input),
    hash: input.hash || "",
    entity: input.top ? `${input.top.kind}:${input.top.key}` : null,
    version: input.version,
    userAgent: nav?.userAgent ?? "",
    viewport: typeof window !== "undefined" ? `${window.innerWidth}×${window.innerHeight}` : "",
    language: nav?.language ?? "",
    standalone,
    online: nav?.onLine ?? true,
    timestamp: new Date().toISOString(),
  };
}
