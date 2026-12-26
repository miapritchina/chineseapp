import { useCallback, useEffect, useRef, useState } from "react";
import type { ModalEntry } from "../lib/types";

function locationFor(e: ModalEntry): string {
  return `#/${e.kind === "word" ? "w" : "c"}/${encodeURIComponent(e.key)}`;
}

export function parseHash(): ModalEntry | null {
  const m = /^#\/(w|c)\/(.+)$/.exec(location.hash);
  if (!m) return null;
  try {
    return { kind: m[1] === "w" ? "word" : "char", key: decodeURIComponent(m[2]) };
  } catch {
    return null; // a cut-off link
  }
}

export function useModalStack() {
  const [stack, setStack] = useState<ModalEntry[]>([]);
  const stackRef = useRef(stack);
  const apply = useCallback((next: ModalEntry[]) => {
    stackRef.current = next;
    setStack(next);
  }, []);

  const push = useCallback(
    (entry: ModalEntry) => {
      const next = [...stackRef.current, entry];
      history.pushState({ stackLen: next.length }, "", locationFor(entry));
      apply(next);
    },
    [apply],
  );

  const pop = useCallback(() => {
    if (stackRef.current.length === 0) return;
    if (history.state?.stackLen) history.back();
    apply(stackRef.current.slice(0, -1));
  }, [apply]);

  // Rewinds every entry the pages pushed, so the URL stops naming them and a
  // reload doesn't open them again.
  const close = useCallback(() => {
    const open = stackRef.current.length;
    if (open === 0) return;
    if (history.state?.stackLen) history.go(-open);
    apply([]);
  }, [apply]);

  useEffect(() => {
    const onPop = (ev: PopStateEvent) => {
      const len = (ev.state as { stackLen?: number } | null)?.stackLen ?? 0;
      if (stackRef.current.length > len) apply(stackRef.current.slice(0, len));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [apply]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && stack.length > 0) pop();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [stack.length, pop]);

  return { stack, push, pop, close };
}
