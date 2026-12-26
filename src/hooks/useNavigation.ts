import { useCallback, useEffect, useRef } from "react";
import { currentSurface, track } from "../lib/analytics";
import { HASH, PARENT, isComponentsHash, pageFromHash } from "../lib/routes";
import type { ModalEntry } from "../lib/types";
import { useUIStore } from "../state/uiStore";
import { parseHash, useModalStack } from "./useModalStack";

// The page the address names, the word pages stacked over it, and the way
// back.
export function useNavigation() {
  const page = useUIStore((s) => s.page);
  const setPage = useUIStore((s) => s.setPage);
  const setHalf = useUIStore((s) => s.setHalf);
  const { stack, push, pop, close } = useModalStack();
  const stackRef = useRef(stack);
  stackRef.current = stack;
  // Whether the browser has a page of ours to go back to.
  const navigatedRef = useRef(false);

  // A link to a word: the page under it becomes the plain address first.
  const openLinked = useCallback(
    (entry: ModalEntry) => {
      history.replaceState(null, "", location.pathname + location.search);
      push(entry);
    },
    [push],
  );

  const startedRef = useRef(false);
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    const linked = parseHash();
    if (linked) openLinked(linked);
  }, [openLinked]);

  useEffect(() => {
    const onHash = () => {
      const entry = parseHash();
      if (entry) {
        // Closing one of several open word pages lands here too: the page
        // underneath stays.
        const isOpen = stackRef.current.some((e) => e.kind === entry.kind && e.key === entry.key);
        if (!isOpen) openLinked(entry);
        return;
      }
      const { hash } = window.location;
      if (isComponentsHash(hash)) setHalf("components");
      const next = pageFromHash(hash);
      if (next !== useUIStore.getState().page) navigatedRef.current = true;
      setPage(next);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [openLinked, setPage, setHalf]);

  // The tabs scroll the document; every other page opens over its tab.
  const tab = (page === "stats" ? "words" : PARENT[page]) ?? page;
  const tabRef = useRef(tab);
  useEffect(() => {
    if (tabRef.current === tab) return;
    tabRef.current = tab;
    window.scrollTo(0, 0);
  }, [tab]);

  const openWord = useCallback(
    (key: string) => {
      track("entity_open", { kind: "word", key, surface: currentSurface() });
      push({ kind: "word", key });
    },
    [push],
  );
  const openChar = useCallback(
    (key: string) => {
      track("entity_open", { kind: "char", key, surface: currentSurface() });
      push({ kind: "char", key });
    },
    [push],
  );
  const openEntity = useCallback(
    (key: string) => ([...key].length > 1 ? openWord(key) : openChar(key)),
    [openWord, openChar],
  );

  const closePage = () => {
    if (navigatedRef.current) history.back();
    else location.replace(HASH[PARENT[page] ?? "words"]);
  };

  return {
    page,
    tab,
    closePage,
    entity: stack.at(-1) ?? null,
    entityDepth: stack.length,
    openWord,
    openChar,
    openEntity,
    back: pop,
    closeEntities: close,
  };
}
