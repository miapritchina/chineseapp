import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { tallyByDay, streakFrom, strengthBuckets } from "../lib/stats";
import { PageHeader } from "./ui/PageHeader";

interface Props {
  userId: string | null;
  totalWords: number;
  learnedCount: number;
  // Per saved word: min recognition stability (0 = never reviewed).
  stabilities: number[];
  onClose: () => void;
}

const HISTORY_DAYS = 14;

// The one page that keeps numbers (ADR-0024): words collected, how solid
// they are, the review habit. History comes from user_review_log
// (signed-in only).
export function StatsPage({ userId, totalWords, learnedCount, stabilities, onClose }: Props) {
  const [timestamps, setTimestamps] = useState<number[] | null>(null);

  useEffect(() => {
    if (!userId) {
      setTimestamps(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const since = new Date();
        since.setDate(since.getDate() - (HISTORY_DAYS - 1));
        since.setHours(0, 0, 0, 0);
        // PostgREST caps every response at 1000 rows regardless of
        // .limit() — an unordered single query returned the OLDEST
        // 1000 of the window, so heavy weeks rendered as one giant
        // bar on day one and "0 today" (owner-reported). Page through
        // newest-first instead.
        const PAGE = 1000;
        const all: number[] = [];
        for (let page = 0; page < 20; page++) {
          const { data, error } = await supabase
            .from("user_review_log")
            .select("reviewed_at")
            .gte("reviewed_at", since.toISOString())
            .order("reviewed_at", { ascending: false })
            .range(page * PAGE, page * PAGE + PAGE - 1);
          if (cancelled || error || !data) return;
          for (const r of data as { reviewed_at: string }[]) {
            all.push(Date.parse(r.reviewed_at));
          }
          if (data.length < PAGE) break;
        }
        if (!cancelled) setTimestamps(all);
      } catch {
        /* offline / table missing — history section shows its hint */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const days = useMemo(() => tallyByDay(timestamps ?? [], HISTORY_DAYS), [timestamps]);
  const streak = useMemo(() => streakFrom(days), [days]);
  const today = days[days.length - 1]?.count ?? 0;
  const maxDay = Math.max(1, ...days.map((d) => d.count));
  const total14 = days.reduce((n, d) => n + d.count, 0);
  const buckets = useMemo(() => strengthBuckets(stabilities), [stabilities]);
  const strength: [string, number][] = [
    ["Solid", buckets.solid],
    ["Growing", buckets.growing],
    ["Shaky", buckets.shaky],
    ["Not started", buckets.fresh],
  ];

  return (
    <section className="page" aria-label="Stats">
      <PageHeader onBack={onClose} />
      <div className="page-body">
        <p className="stats-number">{totalWords}</p>
        <p className="stats-label">
          {totalWords === 1 ? "word" : "words"}, {learnedCount} learned
        </p>
        <dl className="stats-rows">
          {strength.map(([label, count]) => (
            <div className="row" key={label}>
              <dt>{label}</dt>
              <dd className="mut">{count}</dd>
            </div>
          ))}
        </dl>

        <h2 className="h">Last {HISTORY_DAYS} days</h2>
        <div className="bars" role="img" aria-label={`${total14} reviews in ${HISTORY_DAYS} days`}>
          {days.map((d) => (
            <span key={d.day} style={{ height: `${Math.round((d.count / maxDay) * 100)}%` }} />
          ))}
        </div>
        <p className="mut">
          {!userId
            ? "Sign in to keep your review history."
            : timestamps === null
              ? "Loading…"
              : total14 === 0
                ? "No reviews yet"
                : `${today} today, ${total14} in all${streak > 1 ? `, ${streak} days in a row` : ""}`}
        </p>
      </div>
    </section>
  );
}
