import { useEffect, useRef, useState } from "react";
import type { ClassicData } from "../hooks/useSanzijing";
import { Entity } from "./Entity";
import { EmptyState } from "./ui/EmptyState";
import { PageHeader } from "./ui/PageHeader";

interface Props {
  data: ClassicData | null;
  error?: string | null;
  // Furthest-read couplet index + advance callback (useClassicProgress).
  bookmarkIndex: number;
  onAdvance: (index: number) => void;
  onOpenChar: (char: string) => void;
  onClose: () => void;
}

// 三字经 reading page: three characters to a line, two lines and one
// translation to a couplet. Scrolling advances a furthest-read bookmark
// synced via useClassicProgress.
export function ClassicPage({ data, error, bookmarkIndex, onAdvance, onOpenChar, onClose }: Props) {
  const pageRef = useRef<HTMLElement | null>(null);
  // Fixed when the page opens: reading on moves the bookmark itself.
  const [resumeAt, setResumeAt] = useState<number | null>(null);
  useEffect(() => {
    if (data && resumeAt === null && bookmarkIndex > 2) setResumeAt(bookmarkIndex);
  }, [data, bookmarkIndex, resumeAt]);

  // Furthest couplet scrolled past the middle of the screen advances
  // the bookmark. Observation, not taps — reading position should
  // preserve itself.
  useEffect(() => {
    if (!data || !pageRef.current) return;
    const observer = new window.IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const idx = Number((e.target as HTMLElement).dataset.idx);
          if (Number.isFinite(idx)) onAdvance(idx);
        }
      },
      { root: pageRef.current, rootMargin: "0px 0px -55% 0px" },
    );
    for (const el of pageRef.current.querySelectorAll("[data-idx]")) observer.observe(el);
    return () => observer.disconnect();
  }, [data, onAdvance]);

  const resume = () =>
    pageRef.current
      ?.querySelector(`[data-idx="${resumeAt}"]`)
      ?.scrollIntoView({ block: "start", behavior: "smooth" });

  const phrase = (line: string) => (
    <div className="verse-line">
      {[...line].map((c, i) => (
        <Entity key={i} itemKey={c} size={108} onTap={onOpenChar} />
      ))}
    </div>
  );

  return (
    <section className="page" aria-label="三字经" ref={pageRef}>
      <PageHeader onBack={onClose} />
      <div className="page-body">
        {error && <EmptyState title="Couldn't load the text." hint={error} />}
        {!data && !error && <EmptyState title="Loading…" />}
        {data && (
          <>
            {resumeAt !== null && (
              <button type="button" className="btn red resume" onClick={resume}>
                Continue where you stopped
              </button>
            )}
            {data.couplets.map((cpl, i) => (
              <section className="verse" data-idx={i} key={i}>
                {phrase(cpl.a)}
                {phrase(cpl.b)}
                <p className="verse-en">{cpl.mod}</p>
              </section>
            ))}
            <p className="source">{data.source}</p>
          </>
        )}
      </div>
    </section>
  );
}
