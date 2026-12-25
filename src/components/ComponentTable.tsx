import { useMemo, useState } from "react";
import type { PhoneticComponent } from "../hooks/usePhoneticComponents";
import { componentFrequencies, searchByComponent } from "../lib/componentSearch";
import { normalizePinyin, HAN_RE } from "../lib/pinyin";
import { firstReading } from "../lib/speech";
import { useCharsCtx, useSavedCtx } from "../state/contexts";
import { Entity } from "./Entity";
import { EmptyState } from "./ui/EmptyState";
import { WordList } from "./WordList";

export type ComponentScope = "all" | "mine";

interface Props {
  components: PhoneticComponent[];
  scope: ComponentScope;
  query: string;
  onOpenChar: (char: string) => void;
  onOpenWord: (word: string) => void;
}

const PAGE = 80;

// The Components half of Words: every productive sound component, or the
// ones inside the user's own words, most used first.
export function ComponentTable({ components, scope, query, onOpenChar, onOpenWord }: Props) {
  const { chars } = useCharsCtx();
  const { savedList } = useSavedCtx();
  const [shown, setShown] = useState(PAGE);
  const savedWords = useMemo(() => savedList.map((s) => s.word), [savedList]);

  const all = useMemo(() => {
    if (scope === "all") return components.map((c) => ({ c: c.char, reading: c.pinyinTones }));
    return [...componentFrequencies(savedWords, chars).entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([c]) => ({ c, reading: chars[c]?.pinyin ?? "" }));
  }, [scope, components, savedWords, chars]);

  const q = query.trim().toLowerCase();
  const isHan = HAN_RE.test(q);
  const matches = useMemo(() => {
    if (!q) return all;
    if (isHan) {
      return [...new Set(q)]
        .filter((c) => chars[c])
        .map((c) => ({ c, reading: chars[c].pinyin ?? "" }));
    }
    const sound = normalizePinyin(q);
    return all.filter(
      ({ c, reading }) =>
        normalizePinyin(reading).startsWith(sound) ||
        (chars[c]?.definitions ?? []).some((d) => d.toLowerCase().includes(q)),
    );
  }, [all, q, isHan, chars]);
  const words = useMemo(
    () => (isHan ? searchByComponent(q, savedWords, chars) : []),
    [isHan, q, savedWords, chars],
  );

  if (all.length === 0) {
    return scope === "mine" ? (
      <EmptyState title="No components yet." hint="They come from the words you save." />
    ) : (
      <EmptyState title="Loading…" />
    );
  }
  if (matches.length === 0 && words.length === 0) return <EmptyState title="No matches." />;

  return (
    <>
      <div className="grid">
        {matches.slice(0, shown).map(({ c, reading }) => (
          <Entity
            key={c}
            itemKey={c}
            size={72}
            pinyinText={firstReading(reading)}
            onTap={onOpenChar}
          />
        ))}
      </div>
      {matches.length > shown && (
        <button type="button" className="btn red" onClick={() => setShown((n) => n + PAGE)}>
          More
        </button>
      )}
      <WordList title="Your words with it inside" words={words} onOpen={onOpenWord} />
    </>
  );
}
