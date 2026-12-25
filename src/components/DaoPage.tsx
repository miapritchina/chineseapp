import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fitSize, zhSize, pinyinSize } from "../lib/hanzi";
import { useCharsCtx } from "../state/contexts";
import { EmptyState } from "./ui/EmptyState";
import { Icon } from "./ui/Icon";
import { PageHeader } from "./ui/PageHeader";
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
}

const SCRIPT_KEY = "chinese.daodejingScript";
const ALSO_IN_LIMIT = 8;
// Characters across one row of a long phrase.
const ROW = 5;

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
// The chapter title opens all 81.
export function DaoPage({ chapters, error, marks, onSetDone, onOpenChar, onClose }: Props) {
  const { chars } = useCharsCtx();
  const bodyRef = useRef<HTMLElement | null>(null);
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

  const scrollToTop = () => bodyRef.current?.scrollTo?.({ top: 0 });
  const goTo = (n: number, line: string | null = null) => {
    setPicked(n);
    setTarget(line);
    setGridOpen(false);
    if (!line) scrollToTop();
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

  const renderGlyph = (g: DaoGlyph, size: number) => (
    <button
      type="button"
      className="entity"
      disabled={!chars?.[g.simp]}
      onClick={() => onOpenChar(g.simp)}
      title={`Open ${g.simp}`}
    >
      <span className="py" style={{ ["--p" as string]: pinyinSize(size) }}>
        {g.pinyin}
      </span>
      <span className="zh" lang={lang} style={zhSize(size)}>
        {traditional ? g.char : g.simp}
      </span>
      {g.after && size > 60 && <span className="after-mark">{g.after}</span>}
    </button>
  );

  // One phrase to a row; the longest one sets the size of the line.
  const renderVerse = (line: DaoViewLine) => {
    const phrases: DaoGlyph[][] = [[]];
    for (const g of line.glyphs) {
      phrases[phrases.length - 1].push(g);
      if (g.after) phrases.push([]);
    }
    const rows = phrases.filter((p) => p.length > 0);
    const longest = Math.max(...rows.map((p) => p.length));
    const across = Math.min(ROW, Math.max(3, longest));
    const size = fitSize("字".repeat(across), 108, across === 3 ? 349 : 349 - 10 * (across - 1));
    return rows.map((phrase, r) => (
      <div className={`verse-line${phrase.length === across ? "" : " is-loose"}`} key={r}>
        {phrase.map((g, i) => (
          <span key={i}>{renderGlyph(g, size)}</span>
        ))}
      </div>
    ));
  };

  const renderAlso = (g: DaoGlyph, line: DaoViewLine) => {
    const also = (occurrences?.get(g.char) ?? []).filter((o) => o.line.id !== line.id);
    if (also.length === 0) return null;
    return (
      <details className="also">
        <summary>
          in {also.length} other {also.length === 1 ? "line" : "lines"}
        </summary>
        {also.slice(0, ALSO_IN_LIMIT).map((o) => (
          <button type="button" key={o.line.id} onClick={() => goTo(o.chapter, o.line.id)}>
            <span className="mut small">{o.chapter}</span>
            <span className="zh" lang={lang} style={zhSize(24)}>
              {lineText(o.line, traditional)}
            </span>
          </button>
        ))}
        {also.length > ALSO_IN_LIMIT && (
          <div className="mut small">and {also.length - ALSO_IN_LIMIT} more</div>
        )}
      </details>
    );
  };

  const renderLine = (line: DaoViewLine): ReactNode => {
    const done = isDone(line, marks);
    return (
      <section className="verse" data-line={line.id} key={line.id}>
        {renderVerse(line)}
        {line.en && (
          <ul className="senses">
            {line.glyphs.map((g, i) => (
              <li key={i}>
                {renderGlyph(g, 50)}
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
              className="icon done-mark"
              aria-pressed={done}
              aria-label={done ? "Finished" : "Mark as finished"}
              onClick={() => onSetDone(line.id, !done)}
            >
              <Icon name="check" size={32} />
            </button>
          </div>
        )}
        {line.note && <aside className="dao-note">{line.note}</aside>}
      </section>
    );
  };

  const hasEnglish = !!chapter?.lines[0].en;
  const chapterTitle = (n: number) => (
    <span className="zh" lang={lang} style={zhSize(28)}>
      第{chapterNumeral(n)}章
    </span>
  );

  return (
    <section className="page" aria-label="道德经" ref={bodyRef}>
      <PageHeader
        onBack={gridOpen ? () => setGridOpen(false) : onClose}
        actions={
          <>
            {chapters && !gridOpen && (
              <button
                type="button"
                className="btn mut head-word"
                aria-label={`Chapter ${current}. Choose a chapter`}
                onClick={() => {
                  setGridOpen(true);
                  scrollToTop();
                }}
              >
                {chapterTitle(current)}
              </button>
            )}
            <button
              type="button"
              className="btn mut head-word"
              aria-label="Traditional characters"
              aria-pressed={traditional}
              onClick={toggleScript}
            >
              <span className="zh" lang={lang} style={zhSize(26)}>
                {traditional ? "繁" : "简"}
              </span>
            </button>
          </>
        }
      />
      <div className="page-body">
        {error && <EmptyState title="Couldn't load the text." hint={error} />}
        {!chapters && !error && <EmptyState title="Loading…" />}
        {gridOpen && chapters && chapter && (
          <>
            <button type="button" className="continue" onClick={() => setGridOpen(false)}>
              <span className="verse-line is-loose" lang={lang}>
                {chapter.lines[0].glyphs.slice(0, 3).map((g, i) => (
                  <span className="entity" key={i}>
                    <span className="py" style={{ ["--p" as string]: pinyinSize(108) }}>
                      {g.pinyin}
                    </span>
                    <span className="zh" style={zhSize(108)}>
                      {traditional ? g.char : g.simp}
                    </span>
                  </span>
                ))}
              </span>
              <span className="btn red">Continue chapter {current}</span>
            </button>
            <div className="grid chapters" role="group" aria-label="Chapters">
              {chapters.map((ch) => {
                const finished = doneCount(ch, marks) === ch.lines.length;
                return (
                  <button
                    type="button"
                    key={ch.n}
                    className={finished ? "is-finished" : undefined}
                    aria-label={`Chapter ${ch.n}${finished ? ", finished" : ""}`}
                    aria-current={ch.n === current ? "true" : undefined}
                    onClick={() => goTo(ch.n)}
                  >
                    {ch.n}
                  </button>
                );
              })}
            </div>
          </>
        )}
        {!gridOpen && chapters && chapter && (
          <>
            {chapter.lines.map(renderLine)}

            {hasEnglish && (
              <section className="recap" aria-label="The whole chapter">
                {chapter.lines.map((line) => (
                  <div key={line.id}>
                    <div className="recap-zh" lang={lang}>
                      {lineText(line, traditional)}
                    </div>
                    <p className="verse-en">{line.en}</p>
                  </div>
                ))}
              </section>
            )}

            <nav className="row turn" aria-label="Chapters nearby">
              {current > 1 ? (
                <button
                  type="button"
                  className="row mut"
                  aria-label={`Chapter ${current - 1}`}
                  onClick={() => goTo(current - 1)}
                >
                  <Icon name="back" />
                  {chapterTitle(current - 1)}
                </button>
              ) : (
                <span />
              )}
              {current < chapters.length && (
                <button
                  type="button"
                  className="row mut"
                  aria-label={`Chapter ${current + 1}`}
                  onClick={() => goTo(current + 1)}
                >
                  {chapterTitle(current + 1)}
                  <Icon name="next" />
                </button>
              )}
            </nav>

            {hasEnglish && (
              <footer className="dao-foot">
                <details>
                  <summary>How to read the word list</summary>
                  <p>
                    Commas and slashes separate words you can swap. Semicolons separate different
                    ways to read the grammar. Words in parentheses are optional. ^ and v mean the
                    English order flips: the word moves up or down.
                  </p>
                  <p>All the English here is Bradford Hatcher’s, visible only to you.</p>
                </details>
              </footer>
            )}
          </>
        )}
      </div>
    </section>
  );
}
