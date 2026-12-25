import { useEffect, useMemo, useState } from "react";
import type { Word } from "../lib/types";
import { POS_LABEL, detectPos, type Pos } from "../lib/pos";
import { normalizePinyin, HAN_RE } from "../lib/pinyin";
import { useSentenceDraft } from "../hooks/useSentenceDraft";
import { useSavedSentences } from "../hooks/useSavedSentences";
import { fitSize } from "../lib/hanzi";
import { useDictCtx, useSavedCtx } from "../state/contexts";
import { Entity } from "./Entity";
import { SearchBar } from "./SearchBar";
import { EmptyState } from "./ui/EmptyState";
import { Icon } from "./ui/Icon";
import { PageHeader } from "./ui/PageHeader";
import { SpeakButton } from "./ui/SpeakButton";

interface Props {
  // Signed-in user id (null = signed out) — so the draft + saved
  // sentences sync to Supabase.
  userId: string | null;
  onClose: () => void;
}

const TABS: { id: Pos | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "v", label: "Verb" },
  { id: "n", label: "Noun" },
  { id: "adj", label: "Adjective" },
  { id: "pron", label: "Pronoun" },
  { id: "adv", label: "Adverb" },
  { id: "part", label: "Particle" },
];

// Does this word match a typed query? Pinyin queries (no Han chars) match
// against the tone-stripped searchable pinyin; queries containing Han
// chars match against the hanzi. Substring match either way — forgiving.
function matchesQuery(w: Word, rawQuery: string): boolean {
  const q = rawQuery.trim();
  if (!q) return true;
  if (HAN_RE.test(q)) return w.word.includes(q);
  const nq = normalizePinyin(q);
  if (!nq) return true;
  const np = w.searchablePinyin ? normalizePinyin(w.searchablePinyin) : normalizePinyin(w.pinyin);
  return np.includes(nq);
}

// Build a sentence (E2) from your saved words: tap a word to add it, tap
// it in the sentence to take it out. The bank filters by word type or by
// pinyin. Nothing here touches the SRS schedule.
export function SentenceStudio({ userId, onClose }: Props) {
  const { savedList } = useSavedCtx();
  const { findWord, ensureCached } = useDictCtx();
  const savedWords = useMemo(() => savedList.map((s) => s.word), [savedList]);
  const { keys, append, removeAt, clear, replace } = useSentenceDraft({ userId });
  const sentences = useSavedSentences({ userId });
  const [tab, setTab] = useState<Pos | "all">("all");
  const [query, setQuery] = useState("");
  const [finding, setFinding] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  // Warm the dictionary cache for everything the bank wants to render.
  useEffect(() => {
    if (savedWords.length === 0) return;
    void ensureCached(savedWords);
  }, [savedWords, ensureCached]);

  // Resolve saved keys → Word rows, drop any that haven't hydrated yet
  // or are unsaved-by-default (e.g. ?clear=1 mid-session).
  const bank = useMemo(() => {
    const rows: { word: Word; pos: Pos }[] = [];
    for (const key of savedWords) {
      const w = findWord(key);
      if (!w) continue;
      rows.push({ word: w, pos: detectPos(w) });
    }
    return rows;
  }, [savedWords, findWord]);

  const q = query.trim();
  // A typed query looks through every saved word, whatever the filter.
  const visible = useMemo(() => {
    if (q) return bank.filter(({ word }) => matchesQuery(word, q));
    return tab === "all" ? bank : bank.filter((b) => b.pos === tab);
  }, [bank, tab, q]);

  // Composer tokens = the draft keys resolved through findWord.
  const tokens = useMemo(
    () => keys.map((k) => findWord(k)).filter((w): w is Word => !!w),
    [keys, findWord],
  );
  const empty = tokens.length === 0;
  const sentencePinyin = tokens.map((w) => w.pinyin).join(" ");
  const sentenceHanzi = tokens.map((w) => w.word).join("");

  const addWord = (w: string) => {
    append(w);
    setQuery("");
  };

  const handleCopy = async () => {
    if (empty) return;
    try {
      await navigator.clipboard.writeText(sentenceHanzi);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = sentenceHanzi;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch {
        /* ignore */
      }
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleSave = () => {
    if (empty) return;
    sentences.add({ keys, hanzi: sentenceHanzi, pinyin: sentencePinyin });
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1600);
  };

  const words = (list: { word: Word; key: string }[], size: number, onTap: (i: number) => void) =>
    list.map(({ word, key }, i) => (
      <Entity
        key={key}
        word={word}
        size={fitSize(word.word, size)}
        columns={[...word.word].length}
        onTap={() => onTap(i)}
      />
    ));

  if (savedWords.length === 0) {
    return (
      <section className="page" aria-label="Build a sentence">
        <PageHeader onBack={onClose} />
        <div className="page-body">
          <EmptyState title="No saved words yet." hint="Sentences are built from words you save." />
        </div>
      </section>
    );
  }

  return (
    <section className="page" aria-label="Build a sentence">
      <PageHeader
        onBack={onClose}
        actions={
          !empty && (
            <>
              <SpeakButton text={sentenceHanzi} />
              <button type="button" className="btn small mut" onClick={clear}>
                Clear
              </button>
            </>
          )
        }
      />
      <div className="page-body">
        <div className="composer" role="group" aria-label="Your sentence">
          {empty ? (
            <p className="ask">Tap words to build a sentence</p>
          ) : (
            <div className="grid words-grid">
              {words(
                tokens.map((word, i) => ({ word, key: `${word.word}-${i}` })),
                82,
                removeAt,
              )}
            </div>
          )}
        </div>
        <div className="composer-actions">
          {!empty && (
            <>
              <button type="button" className="btn red" onClick={handleSave}>
                {savedFlash ? "Saved" : "Save"}
              </button>
              <button type="button" className="btn mut" onClick={handleCopy}>
                {copied ? "Copied" : "Copy"}
              </button>
            </>
          )}
          {sentences.items.length > 0 && (
            <button
              type="button"
              className="btn mut composer-saved"
              aria-expanded={savedOpen}
              onClick={() => setSavedOpen((v) => !v)}
            >
              Saved ones
            </button>
          )}
        </div>
        {savedOpen &&
          sentences.items.map((s) => (
            <div key={s.hanzi} className="saved-sentence">
              <button type="button" onClick={() => replace(s.keys)}>
                <span className="py">{s.pinyin}</span>
                <span className="zh" lang="zh-Hans">
                  {s.hanzi}
                </span>
              </button>
              <button
                type="button"
                className="icon"
                aria-label={`Delete ${s.hanzi}`}
                onClick={() => sentences.remove(s.hanzi)}
              >
                <Icon name="close" size={22} />
              </button>
            </div>
          ))}

        {finding ? (
          <SearchBar
            value={query}
            onChange={setQuery}
            onEnter={() => visible.length > 0 && addWord(visible[0].word.word)}
            onClose={() => setFinding(false)}
            placeholder="pinyin or 汉字"
            label="Find a word"
            autoFocus
          />
        ) : (
          <div className="filters">
            <div className="filter-tabs" role="tablist" aria-label="Word type">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  className="btn"
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="icon"
              aria-label="Find a word"
              onClick={() => setFinding(true)}
            >
              <Icon name="find" />
            </button>
          </div>
        )}

        {visible.length === 0 ? (
          <EmptyState title={q || tab === "all" ? "No matches." : `No ${POS_LABEL[tab]}s yet.`} />
        ) : (
          <div className="grid words-grid word-bank">
            {words(
              visible.map(({ word }) => ({ word, key: word.word })),
              72,
              (i) => addWord(visible[i].word.word),
            )}
          </div>
        )}
      </div>
    </section>
  );
}
