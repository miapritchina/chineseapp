import { useEffect, useMemo, useState } from "react";
import { selectAll } from "../lib/cloudRows";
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
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!userId) {
      setTimestamps(null);
      return;
    }
    let cancelled = false;
    const since = new Date();
    since.setDate(since.getDate() - (HISTORY_DAYS - 1));
    since.setHours(0, 0, 0, 0);
    void selectAll<{ reviewed_at: string }>("user_review_log", (from, to) =>
      supabase
        .from("user_review_log")
        .select("reviewed_at")
        .eq("user_id", userId)
        .gte("reviewed_at", since.toISOString())
        .order("reviewed_at", { ascending: false })
        .order("id")
        .range(from, to),
    ).then((rows) => {
      if (cancelled) return;
      if (rows) setTimestamps(rows.map((r) => Date.parse(r.reviewed_at)));
      else setFailed(true);
    });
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
              ? failed
                ? "Couldn’t load your history. Check your connection."
                : "Loading…"
              : total14 === 0
                ? "No reviews yet"
                : `${today} today, ${total14} in all${streak > 1 ? `, ${streak} days in a row` : ""}`}
        </p>
      </div>
    </section>
  );
}
