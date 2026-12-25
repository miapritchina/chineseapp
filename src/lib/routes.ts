export type Page =
  | "words"
  | "practice"
  | "read"
  | "cards"
  | "classic"
  | "dao"
  | "sentence"
  | "stats"
  | "menu";

export const HASH: Record<Page, string> = {
  words: "#/",
  practice: "#/review",
  read: "#/read",
  cards: "#/cards",
  classic: "#/classic",
  dao: "#/dao",
  sentence: "#/sentence",
  stats: "#/stats",
  menu: "#/menu",
};

// Where Back leads when the page was opened straight from a link.
export const PARENT: Partial<Record<Page, Page>> = {
  cards: "practice",
  classic: "read",
  dao: "read",
  sentence: "read",
  stats: "menu",
  menu: "words",
};

// Anything unknown, #/w/… and #/c/… included, sits on top of Words.
// #/explore is the address the Components half had before v174.
export function pageFromHash(hash: string): Page {
  return (Object.keys(HASH) as Page[]).find((p) => HASH[p] === hash) ?? "words";
}

export const isComponentsHash = (hash: string) => hash === "#/explore";
