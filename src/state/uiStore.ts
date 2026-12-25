import { create } from "zustand";
import { isComponentsHash, pageFromHash, type Page } from "../lib/routes";

// UI state that App.tsx used to manage with a dozen useState hooks.
// Lives in Zustand so leaf components can read/write without
// prop-drilling and without context-render thrashing.
//
// Cloud-synced state (saved, review) stays in its hooks — those own
// their localStorage + Supabase contract per ADR-0001. The modal stack
// stays in useModalStack — it owns history.pushState integration. This
// store is for UI-only ephemeral flags.
//
// Selector usage: components subscribe via `useUIStore((s) => s.field)`
// to avoid re-rendering on unrelated field changes.

// The two halves of the Words tab.
export type WordsHalf = "words" | "components";

export interface UIState {
  // The page the URL hash names (lib/routes.ts).
  page: Page;
  setPage: (p: Page) => void;

  half: WordsHalf;
  setHalf: (h: WordsHalf) => void;

  // Search
  query: string;
  debouncedQuery: string;
  searching: boolean;
  setQuery: (q: string) => void;
  setDebouncedQuery: (q: string) => void;
  setSearching: (b: boolean) => void;

  showSignIn: boolean;
  setShowSignIn: (b: boolean) => void;

  // Opened from the menu and from every drill's help.
  showBugReport: boolean;
  setShowBugReport: (b: boolean) => void;
}

const hash = typeof window !== "undefined" ? window.location.hash : "";

export const useUIStore = create<UIState>((set) => ({
  page: pageFromHash(hash),
  setPage: (page) => set({ page }),

  half: isComponentsHash(hash) ? "components" : "words",
  setHalf: (half) => set({ half }),

  query: "",
  debouncedQuery: "",
  searching: false,
  setQuery: (q) => set({ query: q }),
  setDebouncedQuery: (q) => set({ debouncedQuery: q }),
  setSearching: (b) => set({ searching: b }),

  showSignIn: false,
  setShowSignIn: (b) => set({ showSignIn: b }),

  showBugReport: false,
  setShowBugReport: (b) => set({ showBugReport: b }),
}));
