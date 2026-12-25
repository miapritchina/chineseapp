import type { Word } from "../lib/types";
import { fitSize, zhSize } from "../lib/hanzi";
import { tidyGloss } from "../lib/gloss";
import { useSavedCtx } from "../state/contexts";
import { StatusButton } from "./StatusButton";
import { EmptyState } from "./ui/EmptyState";

interface Props {
  matches: Word[];
  onOpen: (word: string) => void;
}

export function ResultsList({ matches, onOpen }: Props) {
  const { saved, getStatus, setStatus } = useSavedCtx();
  if (matches.length === 0) return <EmptyState title="No matches." />;

  // Saved words first; within each group the search's own order stays.
  const ordered = [
    ...matches.filter((w) => saved.has(w.word)),
    ...matches.filter((w) => !saved.has(w.word)),
  ];
  return (
    <section aria-label="Search results">
      {ordered.map((w) => (
        <div key={w.word} className="result">
          <button type="button" className="result-main" onClick={() => onOpen(w.word)}>
            <span className="zh" lang="zh-Hans" style={zhSize(fitSize(w.simp, 64, 190))}>
              {w.simp}
            </span>
            <span className="result-text">
              <span className="py">{w.pinyin}</span>
              <span>{(w.definitions || []).map(tidyGloss).join("; ")}</span>
            </span>
          </button>
          <StatusButton status={getStatus(w.word)} onChange={(next) => setStatus(w.word, next)} />
        </div>
      ))}
    </section>
  );
}
