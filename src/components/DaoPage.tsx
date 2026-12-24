import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PageHeader } from "./ui/PageHeader";
import { useCharsCtx } from "../state/contexts";
import type { ImportState } from "../hooks/useDaodejingBook";
import {
  buildOccurrences,
  chapterNumeral,
  doneCount,
  isDone,
  lineText,
  resumeChapter,
  type DaoGlyph,
  type DaoMarks,
  type DaoViewChapter,
  type DaoViewLine,
} from "../lib/daodejing";

interface Props {
  chapters: DaoViewChapter[] | null;
  error?: string | null;
  marks: DaoMarks;
  onSetDone: (lineId: string, done: boolean) => void;
  onOpenChar: (char: string) => void;
  onClose: () => void;
  book: {
    imported: boolean;
    signedIn: boolean;
    state: ImportState;
    onImport: (file: File) => void;
    onRemove: () => void;
  };
}

const SCRIPT_KEY = "chinese.daodejingScript";
const ALSO_IN_LIMIT = 8;
const HATCHER_PDF = "https://www.onlineclarity.co.uk/wp-content/uploads/2023/02/Laozi-X-1a.pdf";

const IMPORT_MESSAGE: Record<ImportState, string> = {
  idle: "",
  working: "",
  not_the_book: "That file isn’t Hatcher’s Laozi PDF. Download it with the link and try again.",
  failed: "The import didn’t go through. Check your connection and try again.",
};

function loadTraditional(): boolean {
  try {
    return localStorage.getItem(SCRIPT_KEY) === "traditional";
  } catch {
    return false;
  }
}

// 道德经 study page: Hatcher's Laozi made interactive. Each line goes
// characters → his meaning for each → his translation → a finished mark →
// his footnote; the chapter then repeats compactly, line over translation.
// The chapter title opens the 9 × 9 grid of all 81.
export function DaoPage({ chapters, error, marks, onSetDone, onOpenChar, onClose, book }: Props) {
  const { chars } = useCharsCtx();
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [gridOpen, setGridOpen] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [traditional, setTraditional] = useState(loadTraditional);

  // Fixed at first render with data, so finishing a chapter's last line
  // doesn't flip the page to the next one under the reader.
  const openedAt = useRef<number | null>(null);
  if (chapters && openedAt.current === null) openedAt.current = resumeChapter(chapters, marks);
  const current = picked ?? openedAt.current ?? 1;
  const chapter = chapters?.[current - 1];

  const occurrences = useMemo(() => (chapters ? buildOccurrences(chapters) : null), [chapters]);

  const goTo = (n: number, line: string | null = null) => {
    setPicked(n);
    setTarget(line);
    setGridOpen(false);
    if (!line) bodyRef.current?.scrollTo?.({ top: 0 });
  };

  useEffect(() => {
    if (!target) return;
    bodyRef.current?.querySelector(`[data-line="${target}"]`)?.scrollIntoView?.({ block: "start" });
    setTarget(null);
  }, [target, current]);

  useEffect(() => {
    if (!gridOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setGridOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [gridOpen]);

  const toggleScript = () => {
    const next = !traditional;
    setTraditional(next);
    try {
      localStorage.setItem(SCRIPT_KEY, next ? "traditional" : "simplified");
    } catch {
      /* private mode */
    }
  };

  const lang = traditional ? "zh-Hant" : "zh-Hans";

  const renderGlyph = (g: DaoGlyph) => (
    <button
      type="button"
      className="dao-glyph"
      disabled={!chars?.[g.simp]}
      onClick={() => onOpenChar(g.simp)}
      title={`Open ${g.simp}`}
    >
      <span className="dao-pinyin">{g.pinyin}</span>
      <span className="dao-hanzi" lang={lang}>
        {traditional ? g.char : g.simp}
      </span>
    </button>
  );

  const renderAlso = (g: DaoGlyph, line: DaoViewLine) => {
    const also = (occurrences?.get(g.char) ?? []).filter((o) => o.line.id !== line.id);
    if (also.length === 0) return null;
    return (
      <details className="dao-also">
        <summary>
          in {also.length} other {also.length === 1 ? "line" : "lines"}
        </summary>
        {also.slice(0, ALSO_IN_LIMIT).map((o) => (
          <button type="button" key={o.line.id} onClick={() => goTo(o.chapter, o.line.id)}>
            <span className="dao-also-num">{o.chapter}</span>
            <span lang={lang}>{lineText(o.line, traditional)}</span>
          </button>
        ))}
        {also.length > ALSO_IN_LIMIT && (
          <div className="dao-also-more">and {also.length - ALSO_IN_LIMIT} more</div>
        )}
      </details>
    );
  };

  const renderLine = (line: DaoViewLine): ReactNode => {
    const done = isDone(line, marks);
    return (
      <section className="dao-line" data-line={line.id} key={line.id}>
        <div className="dao-verse">
          {line.glyphs.map((g, i) => (
            <span className="dao-verse-piece" key={i}>
              {renderGlyph(g)}
              {g.after && <span className="dao-punct">{g.after}</span>}
            </span>
          ))}
        </div>
        {line.en && (
          <ul className="dao-senses">
            {line.glyphs.map((g, i) => (
              <li key={i}>
                {renderGlyph(g)}
                <div>
                  <div>{g.senses}</div>
                  {renderAlso(g, line)}
                </div>
              </li>
            ))}
          </ul>
        )}
        {line.en && (
          <div className="dao-close">
            <p className="dao-en">{line.en}</p>
            <button
              type="button"
              className="dao-done"
              aria-pressed={done}
              aria-label={done ? "Finished" : "Mark as finished"}
              onClick={() => onSetDone(line.id, !done)}
            >
              <span className="dao-seal" aria-hidden="true">
                {done ? "✓" : ""}
              </span>
            </button>
          </div>
        )}
        {line.note && <aside className="dao-note">{line.note}</aside>}
      </section>
    );
  };

  const importCard = (
    <section className="dao-import" aria-label="Add the English">
      <h2>Add the English</h2>
      <p>
        The word meanings, translation and footnotes come from Bradford Hatcher’s PDF. It is under
        copyright, so it loads from your own copy, for you only.
      </p>
      <ol>
        <li>
          <a href={HATCHER_PDF} target="_blank" rel="noreferrer">
            Open the PDF
          </a>{" "}
          and save it to Files.
        </li>
        <li>Come back here and choose it.</li>
      </ol>
      {book.signedIn ? (
        <label className="dao-file">
          {book.state === "working" ? "Reading the PDF…" : "Choose the PDF"}
          <input
            type="file"
            accept="application/pdf,.pdf"
            disabled={book.state === "working"}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) book.onImport(file);
            }}
          />
        </label>
      ) : (
        <p>Sign in first, so it can be saved to your account.</p>
      )}
      <p role="status">{IMPORT_MESSAGE[book.state]}</p>
    </section>
  );

  const total = chapters?.reduce((sum, ch) => sum + ch.lines.length, 0) ?? 0;
  const finished = chapters?.reduce((sum, ch) => sum + doneCount(ch, marks), 0) ?? 0;

  return (
    <div className="review-root dao-root">
      <PageHeader
        onBack={onClose}
        backLabel="←"
        actions={
          <>
            {chapters && (
              <button
                type="button"
                className="dao-title"
                aria-expanded={gridOpen}
                aria-label={`Chapter ${current}. Choose a chapter`}
                onClick={() => setGridOpen((v) => !v)}
              >
                第{chapterNumeral(current)}章
                <span className="dao-title-caret" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="dao-script"
              aria-label="Traditional characters"
              aria-pressed={traditional}
              onClick={toggleScript}
            >
              {traditional ? "繁" : "简"}
            </button>
          </>
        }
      />
      {gridOpen && chapters && (
        <div className="dao-grid-panel" role="dialog" aria-label="Chapters">
          <div className="dao-grid">
            {chapters.map((ch) => (
              <button
                type="button"
                key={ch.n}
                aria-label={`Chapter ${ch.n}, ${doneCount(ch, marks)} of ${ch.lines.length} lines finished`}
                aria-current={ch.n === current ? "true" : undefined}
                onClick={() => goTo(ch.n)}
              >
                {ch.n}
                <span
                  className="dao-grid-bar"
                  style={{ width: `${(100 * doneCount(ch, marks)) / ch.lines.length}%` }}
                />
              </button>
            ))}
          </div>
          <p className="dao-grid-total">
            {finished} of {total} lines finished
          </p>
        </div>
      )}
      <div className="classic-body dao-body" ref={bodyRef} hidden={gridOpen}>
        {error && <div className="empty-state">Could not load the text: {error}</div>}
        {!chapters && !error && <div className="empty-state">Loading the Dao De Jing…</div>}
        {chapters && chapter && (
          <>
            {!book.imported && importCard}
            {chapter.lines.map(renderLine)}

            {book.imported && (
              <section className="dao-recap" aria-label="The whole chapter">
                {chapter.lines.map((line) => (
                  <div className="dao-recap-line" key={line.id}>
                    <div className="dao-recap-zh" lang={lang}>
                      {lineText(line, traditional)}
                    </div>
                    <div className="dao-recap-en">{line.en}</div>
                  </div>
                ))}
              </section>
            )}

            <nav className="dao-turn" aria-label="Chapters nearby">
              {current > 1 ? (
                <button type="button" onClick={() => goTo(current - 1)}>
                  ← <span lang={lang}>第{chapterNumeral(current - 1)}章</span>
                </button>
              ) : (
                <span />
              )}
              {current < chapters.length && (
                <button type="button" onClick={() => goTo(current + 1)}>
                  <span lang={lang}>第{chapterNumeral(current + 1)}章</span> →
                </button>
              )}
            </nav>

            {book.imported && (
              <footer className="dao-foot">
                <details>
                  <summary>How to read the word list</summary>
                  <p>
                    Commas and slashes separate words you can swap. Semicolons separate different
                    ways to read the grammar. Words in parentheses are optional. ^ and v mean the
                    English order flips: the word moves up or down.
                  </p>
                  <p>
                    All the English here is Bradford Hatcher’s, from your copy of his PDF, and only
                    you can see it.
                  </p>
                  <button type="button" className="dao-text-btn" onClick={book.onRemove}>
                    Remove it from my account
                  </button>
                </details>
              </footer>
            )}
          </>
        )}
      </div>
    </div>
  );
}
