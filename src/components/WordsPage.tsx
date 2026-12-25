import { useState } from "react";
import type { PhoneticComponent } from "../hooks/usePhoneticComponents";
import { HASH } from "../lib/routes";
import type { Word } from "../lib/types";
import { useUIStore, type WordsHalf } from "../state/uiStore";
import { ComponentTable, type ComponentScope } from "./ComponentTable";
import { ResultsList } from "./ResultsList";
import { SavedShelf, SORT_LABELS, loadSortMode, saveSortMode, type SortMode } from "./SavedShelf";
import { SearchBar } from "./SearchBar";
import { EmptyState } from "./ui/EmptyState";
import { Icon } from "./ui/Icon";
import { SelectWord } from "./ui/SelectWord";

const HALVES: [WordsHalf, string, string][] = [
  ["words", "Words", "汉字, pinyin or English"],
  ["components", "Components", "Search a component"],
];
const SCOPES = [
  ["all", "All"],
  ["mine", "Mine"],
] as const;

interface Props {
  components: PhoneticComponent[];
  results: Word[];
  weakness: Map<string, number>;
  onOpenWord: (word: string) => void;
  onOpenChar: (char: string) => void;
}

// The Words tab: the user's words, or the components characters are made
// of, under one search field.
export function WordsPage({ components, results, weakness, onOpenWord, onOpenChar }: Props) {
  const query = useUIStore((s) => s.query);
  const setQuery = useUIStore((s) => s.setQuery);
  const debouncedQuery = useUIStore((s) => s.debouncedQuery);
  const searching = useUIStore((s) => s.searching);
  const half = useUIStore((s) => s.half);
  const setHalf = useUIStore((s) => s.setHalf);
  const [sortMode, setSortMode] = useState<SortMode>(loadSortMode);
  const [scope, setScope] = useState<ComponentScope>("all");

  const isSearch = debouncedQuery.trim() !== "";
  const showResults = half === "words" && isSearch;
  const placeholder = HALVES.find(([h]) => h === half)![2];

  return (
    <main className="shell" aria-label={half === "words" ? "Words" : "Components"}>
      <div className="home-head">
        <div className="row">
          <SearchBar
            value={query}
            onChange={setQuery}
            onEnter={() => showResults && results[0] && onOpenWord(results[0].word)}
            placeholder={placeholder}
            label={half === "words" ? "Search words" : "Search components"}
          />
          <a href={HASH.menu} className="icon" aria-label="Menu">
            <Icon name="menu" />
          </a>
        </div>
        <div className="row halves">
          <div role="tablist" aria-label="Show">
            {HALVES.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={half === id}
                className="btn"
                onClick={() => setHalf(id)}
              >
                {label}
              </button>
            ))}
          </div>
          {half === "components" ? (
            <SelectWord
              label="Which components"
              value={scope}
              options={SCOPES}
              onChange={setScope}
            />
          ) : (
            !showResults && (
              <SelectWord
                label="Order"
                value={sortMode}
                options={SORT_LABELS}
                onChange={(mode) => {
                  setSortMode(mode);
                  saveSortMode(mode);
                }}
              />
            )
          )}
        </div>
      </div>
      <div className="home-grid">
        {half === "components" ? (
          <ComponentTable
            components={components}
            scope={scope}
            query={debouncedQuery}
            onOpenChar={onOpenChar}
            onOpenWord={onOpenWord}
          />
        ) : !showResults ? (
          <SavedShelf
            onOpenWord={onOpenWord}
            onOpenChar={onOpenChar}
            weakness={weakness}
            sortMode={sortMode}
          />
        ) : searching && results.length === 0 ? (
          <EmptyState title="Searching…" />
        ) : (
          <ResultsList matches={results} onOpen={onOpenWord} />
        )}
      </div>
    </main>
  );
}
