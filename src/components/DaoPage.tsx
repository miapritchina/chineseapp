import { useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "./ui/PageHeader";
import { useCharsCtx, useSavedCtx } from "../state/contexts";
import {
  buildOccurrences,
  doneCount,
  lineGlyphs,
  lineId,
  resumeChapter,
  toSimplified,
  type DaoLine,
  type DaoMark,
  type DaoText,
} from "../lib/daodejing";

interface Props {
  data: DaoText | null;
  error?: string | null;
  marks: ReadonlyMap<string, DaoMark>;
  onSetDone: (lineId: string, done: boolean) => void;
  onOpenChar: (char: string) => void;
  onClose: () => void;
}

const SCRIPT_KEY = "chinese.daodejingScript";
const ALSO_IN_LIMIT = 8;
const HATCHER_PDF = "https://www.onlineclarity.co.uk/wp-content/uploads/2023/02/Laozi-X-1a.pdf";

function loadTraditional(): boolean {
  try {
    return localStorage.getItem(SCRIPT_KEY) === "traditional";
  } catch {
    return false;
  }
}

// 道德经 study page, one chapter at a time. Each line goes characters →
// one row of classical senses per character → plain English → a Finished
// mark; the chapter then repeats compactly, line over translation.
export function DaoPage({ data, error, marks, onSetDone, onOpenChar, onClose }: Props) {
  const { savedList } = useSavedCtx();
  const { chars } = useCharsCtx();
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [traditional, setTraditional] = useState(loadTraditional);

  // Fixed at first render with data, so finishing a chapter's last line
  // doesn't flip the page to the next one under the reader.
  const openedAt = useRef<number | null>(null);
  if (data && openedAt.current === null) openedAt.current = resumeChapter(data, marks);
  const current = picked ?? openedAt.current ?? 1;
  const chapter = data?.chapters[current - 1];

  const knownSet = useMemo(() => {
    const s = new Set<string>();
    for (const e of savedList) for (const c of e.word) s.add(c);
    return s;
  }, [savedList]);

  const occurrences = useMemo(() => (data ? buildOccurrences(data) : null), [data]);

  const goTo = (n: number, line: string | null = null) => {
    setPicked(n);
    setTarget(line);
    if (!line) bodyRef.current?.scrollTo?.({ top: 0 });
  };

  useEffect(() => {
    if (!target) return;
    bodyRef.current?.querySelector(`[data-line="${target}"]`)?.scrollIntoView?.({ block: "start" });
    setTarget(null);
  }, [target, current]);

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
  const show = (zh: string) => (traditional || !data ? zh : toSimplified(zh, data.glosses));

  const renderGlyph = (char: string, pinyin: string) => {
    const simp = data!.glosses[char].s;
    return (
      <button
        type="button"
        className={`dao-glyph${knownSet.has(simp) ? " is-known" : ""}`}
        disabled={!chars?.[simp]}
        onClick={() => onOpenChar(simp)}
        title={`Open ${simp}`}
      >
        <span className="dao-pinyin">{pinyin}</span>
        <span className="dao-hanzi" lang={lang}>
          {show(char)}
        </span>
      </button>
    );
  };

  const renderVerse = (line: DaoLine) => (
    <div className="dao-verse">
      {lineGlyphs(line, data!.glosses).map((g, i) => (
        <span className="dao-verse-piece" key={i}>
          {renderGlyph(g.char, g.pinyin)}
          {g.after && <span className="dao-punct">{g.after}</span>}
        </span>
      ))}
    </div>
  );

  const renderSenses = (line: DaoLine, index: number) => (
    <ul className="dao-senses">
      {lineGlyphs(line, data!.glosses).map((g, i) => {
        const readings = data!.glosses[g.char].r;
        const here = readings.filter(([p]) => p === g.pinyin);
        const other = readings.filter(([p]) => p !== g.pinyin);
        const also = (occurrences?.get(g.char) ?? []).filter(
          (o) => o.chapter !== current || o.index !== index,
        );
        return (
          <li key={i}>
            {renderGlyph(g.char, g.pinyin)}
            <div>
              {here.map(([p, senses]) => (
                <div key={p}>{senses}</div>
              ))}
              {other.map(([p, senses]) => (
                <div className="dao-other-reading" key={p}>
                  <span className="dao-pinyin">{p}</span> {senses}
                </div>
              ))}
              {also.length > 0 && (
                <details className="dao-also">
                  <summary>
                    Also in {also.length} {also.length === 1 ? "line" : "lines"}
                  </summary>
                  {also.slice(0, ALSO_IN_LIMIT).map((o) => (
                    <button
                      type="button"
                      key={lineId(o.chapter, o.index)}
                      onClick={() => goTo(o.chapter, lineId(o.chapter, o.index))}
                    >
                      <span className="dao-also-num">{o.chapter}</span>
                      <span lang={lang}>{show(o.zh)}</span>
                    </button>
                  ))}
                  {also.length > ALSO_IN_LIMIT && (
                    <div className="dao-also-more">and {also.length - ALSO_IN_LIMIT} more</div>
                  )}
                </details>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );

  const total = data?.chapters.reduce((sum, ch) => sum + ch.lines.length, 0) ?? 0;
  const finished = data?.chapters.reduce((sum, ch) => sum + doneCount(ch, marks), 0) ?? 0;

  return (
    <div className="review-root">
      <PageHeader
        onBack={onClose}
        tag="道德经"
        progress={data ? `${finished} / ${total} lines` : ""}
      />
      {data && chapter && (
        <div className="dao-nav">
          <button
            type="button"
            className="dao-nav-btn"
            aria-label="Previous chapter"
            disabled={current === 1}
            onClick={() => goTo(current - 1)}
          >
            ‹
          </button>
          <select
            aria-label="Chapter"
            value={current}
            onChange={(e) => goTo(Number(e.target.value))}
          >
            {data.chapters.map((ch) => {
              const n = doneCount(ch, marks);
              const state =
                n === ch.lines.length ? " ✓" : n > 0 ? ` · ${n}/${ch.lines.length}` : "";
              return (
                <option key={ch.n} value={ch.n}>
                  Chapter {ch.n}
                  {state}
                </option>
              );
            })}
          </select>
          <button
            type="button"
            className="dao-nav-btn"
            aria-label="Next chapter"
            disabled={current === data.chapters.length}
            onClick={() => goTo(current + 1)}
          >
            ›
          </button>
          <button
            type="button"
            className="dao-script"
            aria-pressed={traditional}
            onClick={toggleScript}
          >
            繁體
          </button>
        </div>
      )}
      <div className="classic-body dao-body" ref={bodyRef}>
        {error && <div className="empty-state">Could not load the text: {error}</div>}
        {!data && !error && <div className="empty-state">Loading the Dao De Jing…</div>}
        {data && chapter && (
          <>
            {chapter.lines.map((line, i) => {
              const id = lineId(chapter.n, i);
              const done = !!marks.get(id)?.done;
              return (
                <section className={`dao-line${done ? " is-done" : ""}`} data-line={id} key={id}>
                  {renderVerse(line)}
                  {renderSenses(line, i)}
                  <p className="dao-en">{line.en}</p>
                  <button
                    type="button"
                    className="dao-done"
                    aria-pressed={done}
                    onClick={() => onSetDone(id, !done)}
                  >
                    <span className="dao-check" aria-hidden="true">
                      {done ? "✓" : ""}
                    </span>
                    {done ? "Finished" : "Mark as finished"}
                  </button>
                </section>
              );
            })}

            <section className="dao-recap" aria-label="The whole chapter">
              <h2>The whole chapter</h2>
              {chapter.lines.map((line, i) => (
                <div className="dao-recap-line" key={i}>
                  <div className="dao-recap-zh" lang={lang}>
                    {show(line.zh)}
                  </div>
                  <div className="dao-recap-en">{line.en}</div>
                </div>
              ))}
              <details className="dao-legge">
                <summary>Older translation: James Legge, 1891</summary>
                {chapter.legge.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </details>
              {current < data.chapters.length && (
                <button type="button" className="dao-next" onClick={() => goTo(current + 1)}>
                  Chapter {current + 1} →
                </button>
              )}
            </section>

            <div className="classic-source">
              Green characters appear in your saved words. Text: the received Wang Bi edition. Word
              meanings and line translations were written for this app. For a full scholarly
              word-by-word version, see{" "}
              <a href={HATCHER_PDF} target="_blank" rel="noreferrer">
                Bradford Hatcher’s Laozi (PDF)
              </a>
              .
            </div>
          </>
        )}
      </div>
    </div>
  );
}
