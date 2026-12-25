import { useCallback, useEffect, useRef, useState } from "react";
import type { ReviewCard } from "../hooks/useReview";
import { useCharsCtx, useDictCtx, useSavedCtx } from "../state/contexts";
import { EmptyState } from "./ui/EmptyState";
import { DrillShell } from "./ui/DrillShell";
import { Entity } from "./Entity";
import { fitSize } from "../lib/hanzi";
import type { Facet, ItemKind } from "../hooks/useReview";
import { scoreToRating, type RatingName } from "../lib/fsrs";
import { CombinedRecognitionCard } from "./CombinedRecognitionCard";
import { ClusterRecallCard } from "./ClusterRecallCard";
import { ProductionCard } from "./ProductionCard";
import { DisambiguationCard } from "./DisambiguationCard";
import { WordInferenceCard } from "./WordInferenceCard";
import { WordBuildCard } from "./WordBuildCard";
import { ReverseRecognitionCard } from "./ReverseRecognitionCard";
import { ClozeCharCard } from "./ClozeCharCard";
import { FamilySweepCard } from "./FamilySweepCard";
import { clusterFor, LEECH_LAPSES } from "../lib/confusionClusters";
import {
  interleaveByActivity,
  surfacesConstituents,
  type ClusterMemberResult,
} from "../lib/drillGen";
import { pickDrillFontStack } from "../lib/fonts";
import { DRILL_HELP } from "../lib/drillHelp";
import { crossRefTargets, resolveCrossRefs } from "../lib/gloss";
import type { PhoneticComponent } from "../hooks/usePhoneticComponents";
import type { Word } from "../lib/types";
import { prefetchSpeech } from "../lib/speech";

// Placeholder FSRS state for the synthetic (non-FSRS) inference and
// cluster rows.
const INFERENCE_CARD = {
  due: new Date(0).toISOString(),
  stability: 0,
  difficulty: 0,
  elapsed_days: 0,
  scheduled_days: 0,
  learning_steps: 0,
  reps: 0,
  lapses: 0,
  state: 0,
};

interface Props {
  dueCards: ReviewCard[];
  // Full card map. Used to force-surface cluster members on leech via
  // the active-interleaving rule.
  cards?: Map<string, ReviewCard>;
  // Auto-graded drills also pass their raw 0–1 score for logging
  // (rebalance stage 3); self-graded cards omit it.
  onGrade: (
    itemKey: string,
    rating: RatingName,
    kind?: ItemKind,
    facet?: Facet,
    score?: number,
  ) => void;
  // Cluster recall outcome — per-member grades, deduped cascade
  // (rebalance stage 1).
  onGradeCluster?: (results: ClusterMemberResult[]) => void;
  onAttributeFailure?: (childKey: string) => void;
  onClose: () => void;
  // Flow mode (v114): called when the queue drains, instead of the
  // "All caught up" state — the parent advances to the next stage.
  onComplete?: () => void;
  // Open the EntitySheet for a tapped character/word (v110 — every
  // glyph in a drill is explorable once the card is answered).
  onOpenEntity?: (key: string) => void;
  // Drill 1: pool of unsaved words made of known chars. Both outcomes
  // report up — correct cascades credit, and either way the word is
  // marked done so it stays out of the pool across sessions.
  inferenceWords?: Word[];
  onInferenceResult?: (word: string, gotIt: boolean) => void;
  // Cluster recall (v107): pre-built clusters of related saved words;
  // each becomes one synthetic card in the queue.
  clusters?: string[][];
  // Family sweep (v137): a game, not an exercise — random components
  // sampled per session by App, ungraded.
  sweepComponents?: PhoneticComponent[];
  phoneticComponents?: PhoneticComponent[];
  phoneticComponentsByChar?: Map<string, PhoneticComponent>;
  // Counts toward the daily goal (v137) — called once per genuinely
  // graded card. The fun facets (inference, sweep) never call it.
  onCardDone?: () => void;
  // From the launch screen. If absent, all facets are enabled.
  enabledFacets?: Set<Facet>;
  randomOrder?: boolean;
  includeSubchars?: boolean;
  // Cards per session, owner-chosen on the launch screen (v110;
  // null/undefined = everything due). UI-side only: grading is
  // per-card, so scheduling is untouched.
  sessionSize?: number | null;
  // Random font per card (v133): each card renders its glyphs in a
  // deterministic-random face so recognition doesn't overfit one font.
  randomFont?: boolean;
}

// Stable id for a card across the (kind, facet, key) tuple. Used to mark
// cards as "skip me for the rest of this session" without mutating the
// underlying SRS state.
function rid(c: ReviewCard) {
  return `${c.itemKind}|${c.facet}|${c.itemKey}`;
}

// Recognition / drill / production surface. Drains the queue
// in dueCards[0] order; the just-graded card drops out naturally via
// useReview's dueCards memo (its due_at moves into the future). Per-
// session state — disambig-shown set, manual-skip set — is local.
export function ReviewPage({
  dueCards,
  cards,
  onGrade,
  onGradeCluster,
  onAttributeFailure,
  onClose,
  onComplete,
  onOpenEntity,
  inferenceWords,
  onInferenceResult,
  clusters,
  sweepComponents,
  phoneticComponents,
  phoneticComponentsByChar,
  onCardDone,
  enabledFacets,
  randomOrder,
  includeSubchars,
  sessionSize,
  randomFont,
}: Props) {
  const { chars } = useCharsCtx();
  const { findWord, ensureCached } = useDictCtx();
  const { saved: savedKeys, savedList } = useSavedCtx();
  const [attribTarget, setAttribTarget] = useState<string | null>(null);
  // Multi-select (v136): characters blamed on the attribution panel.
  const [attribPicked, setAttribPicked] = useState<Set<string>>(() => new Set());
  // Cards the user has explicitly skipped this session; filtered out of
  // the visible queue so they don't keep surfacing.
  const [skipped, setSkipped] = useState<Set<string>>(() => new Set());
  // Disambig already shown this session (one-shot per key).
  const [disambigSeen, setDisambigSeen] = useState<Set<string>>(() => new Set());
  // Cluster members forced into the queue this session by an active
  // leech interleave. The brief calls for cluster members to surface
  // back-to-back when one of them lapses past LEECH_LAPSES.
  const [promotedCluster, setPromotedCluster] = useState<Set<string>>(() => new Set());

  // "Include word characters" (v135, owner request — was "cascaded
  // sub-characters"): the toggle surfaces the CHARACTERS of saved
  // multi-char words (你好 → 你, 好), not the deep component closure.
  // Cascade credit still flows to components; they just never surface
  // as cards of their own.
  const constituentChars = new Set<string>();
  if (includeSubchars) {
    for (const s of savedList) {
      const glyphs = [...s.word];
      if (glyphs.length < 2) continue;
      for (const c of glyphs) if (!savedKeys?.has(c)) constituentChars.add(c);
    }
  }

  // Visible queue = dueCards minus this-session skips, filtered by the
  // launch settings.
  const filtered = dueCards.filter((c) => {
    if (skipped.has(rid(c))) return false;
    if (enabledFacets && !enabledFacets.has(c.facet)) {
      // Legacy "recognition" rows count as meaningRecognition for
      // filtering purposes too.
      if (!(c.facet === "recognition" && enabledFacets.has("meaningRecognition"))) {
        return false;
      }
    }
    // Char-kind recognition cards the user never explicitly saved:
    // off by default; with the toggle on, only word constituents pass
    // (deep components stay hidden).
    const isCascadeRecognition =
      c.itemKind === "char" &&
      (c.facet === "meaningRecognition" ||
        c.facet === "soundRecognition" ||
        c.facet === "recognition");
    if (isCascadeRecognition && !(savedKeys && savedKeys.has(c.itemKey))) {
      if (!includeSubchars) return false;
      if (!constituentChars.has(c.itemKey)) return false;
    }
    return true;
  });

  // Recognition-pair dedup: meaningRecognition and soundRecognition for
  // the same item are graded together in the combined card, so the
  // queue should only surface ONE entry per (itemKind, itemKey) for
  // these facets. Prefer meaningRecognition when both are due.
  // Linear: pre-compute which (kind, key) pairs have a meaning row, then
  // walk the queue once with O(1) skip lookups.
  const isRecogFacet = (f: Facet) =>
    f === "meaningRecognition" || f === "soundRecognition" || f === "recognition";
  const meaningKeys = new Set<string>();
  for (const c of filtered) {
    if (c.facet === "meaningRecognition" || c.facet === "recognition") {
      meaningKeys.add(`${c.itemKind}|${c.itemKey}`);
    }
  }
  const seenRecogKey = new Set<string>();
  const dedupedFiltered: ReviewCard[] = [];
  for (const c of filtered) {
    if (isRecogFacet(c.facet)) {
      const k = `${c.itemKind}|${c.itemKey}`;
      if (seenRecogKey.has(k)) continue;
      // Sound entries are dropped only when their meaning sibling is
      // also in the queue — otherwise sound IS the canonical row.
      if (c.facet === "soundRecognition" && meaningKeys.has(k)) continue;
      seenRecogKey.add(k);
      dedupedFiltered.push(c);
      continue;
    }
    dedupedFiltered.push(c);
  }

  // Active interleave: pull cluster members into the visible queue even
  // if they're not currently due. They surface alongside (right after)
  // the leech card so the user contrasts them in one session.
  const promotedRows: ReviewCard[] = [];
  if (cards && promotedCluster.size > 0) {
    const seen = new Set(dedupedFiltered.map(rid));
    for (const row of cards.values()) {
      if (!promotedCluster.has(row.itemKey)) continue;
      if (seen.has(rid(row))) continue;
      // Only word-level recognition cards make sense for cluster
      // contrast — drill facets are about a single-char skill, not
      // the disambig point.
      if (
        row.facet !== "meaningRecognition" &&
        row.facet !== "soundRecognition" &&
        row.facet !== "recognition"
      ) {
        continue;
      }
      promotedRows.push(row);
      seen.add(rid(row));
    }
  }
  // Word constituents with no FSRS row at all (never cascade-seeded)
  // still surface when the toggle is on: synthesized as due-now rows;
  // grading seeds their real card on demand (useReview.grade). Chars
  // with an existing row respect their FSRS schedule instead.
  const constituentRows: ReviewCard[] = [];
  if (surfacesConstituents(!!includeSubchars, enabledFacets) && cards) {
    for (const c of constituentChars) {
      if (cards.has(`char|meaningRecognition|${c}`) || cards.has(`char|recognition|${c}`)) {
        continue;
      }
      const row: ReviewCard = {
        itemKey: c,
        itemKind: "char",
        facet: "meaningRecognition",
        card: INFERENCE_CARD,
        dueAt: Date.now(),
        lastReviewAt: null,
      };
      if (!skipped.has(rid(row))) constituentRows.push(row);
    }
  }

  // Drill-1 inference words: synthetic rows appended at the end of the
  // queue (they have no FSRS state; grading routes to onInferenceResult
  // instead of onGrade).
  const inferenceRows: ReviewCard[] = [];
  if ((!enabledFacets || enabledFacets.has("wordInference")) && inferenceWords) {
    for (const w of inferenceWords) {
      const row: ReviewCard = {
        itemKey: w.word,
        itemKind: "word",
        facet: "wordInference",
        card: INFERENCE_CARD,
        dueAt: 0,
        lastReviewAt: null,
      };
      if (!skipped.has(rid(row))) inferenceRows.push(row);
    }
  }
  // Cluster recall (v107): one synthetic row per cluster of related
  // saved words. Grading applies to every member's recognition rows.
  const clusterRows: ReviewCard[] = [];
  if ((!enabledFacets || enabledFacets.has("clusterRecall")) && clusters) {
    for (const cluster of clusters) {
      const row: ReviewCard = {
        itemKey: cluster.join("+"),
        itemKind: "word",
        facet: "clusterRecall",
        card: INFERENCE_CARD,
        dueAt: 0,
        lastReviewAt: null,
      };
      if (!skipped.has(rid(row))) clusterRows.push(row);
    }
  }

  // Family sweep (v137): synthetic rows over App's per-session random
  // component sample — a game, ungraded, rotates last like the other
  // synthetic facets.
  const sweepRows: ReviewCard[] = [];
  if ((!enabledFacets || enabledFacets.has("familySweep")) && sweepComponents) {
    for (const comp of sweepComponents) {
      const row: ReviewCard = {
        itemKey: comp.char,
        itemKind: "component",
        facet: "familySweep",
        card: INFERENCE_CARD,
        dueAt: 0,
        lastReviewAt: null,
      };
      if (!skipped.has(rid(row))) sweepRows.push(row);
    }
  }

  // Promoted cards prepend the queue (right after the current leech card).
  // Mix activity types by default (v106): round-robin across drill
  // groups, most-overdue first within each — NOT a shuffle. The
  // Shuffle toggle still randomizes fully via the position map below.
  const mixed = randomOrder
    ? [...dedupedFiltered, ...constituentRows, ...inferenceRows, ...clusterRows, ...sweepRows]
    : interleaveByActivity([
        ...dedupedFiltered,
        ...constituentRows,
        ...inferenceRows,
        ...clusterRows,
        ...sweepRows,
      ]);

  // Freeze the session to the first `sessionSize` cards seen (v107;
  // owner-chosen since v110, null = no cap). Cards that leave the set
  // (graded/skipped) are done; nothing refills behind them, so the
  // session actually ends. Retries stay eligible.
  const sessionRidsRef = useRef<Set<string> | null>(null);
  if (sessionSize != null && sessionRidsRef.current === null && mixed.length > 0) {
    sessionRidsRef.current = new Set(mixed.slice(0, sessionSize).map(rid));
  }
  const sessionRows = sessionRidsRef.current
    ? mixed.filter((r) => sessionRidsRef.current!.has(rid(r)))
    : mixed;
  const combined = [...promotedRows, ...sessionRows];

  // Per-card session position. Assigned once on first sighting so the
  // queue head doesn't jump on every re-render. New cards (cascade
  // surfacing mid-session) slot in at the end.
  const positionRef = useRef<Map<string, number>>(new Map());
  for (const c of combined) {
    const id = rid(c);
    if (!positionRef.current.has(id)) {
      positionRef.current.set(id, randomOrder ? Math.random() : positionRef.current.size);
    }
  }
  const queue = combined
    .slice()
    .sort(
      (a, b) => (positionRef.current.get(rid(a)) ?? 0) - (positionRef.current.get(rid(b)) ?? 0),
    );
  const current = queue[0];

  // Hydrate the next few words in the background so reveal is instant.
  // Second pass caches any "variant of X" cross-ref targets so glosses
  // resolve to real meanings (v115).
  useEffect(() => {
    if (!current) return;
    const window = queue.slice(0, 5).map((c) => c.itemKey);
    // Cluster cards key on a joined "a+b" string, which is not a word.
    prefetchSpeech(window.filter((k) => !k.includes("+")));
    void ensureCached(window).then(() => {
      const targets = window.flatMap((k) => crossRefTargets(findWord(k)?.definitions ?? []));
      if (targets.length > 0) void ensureCached(targets);
    });
  }, [current?.itemKey, ensureCached, findWord, queue]);

  // Warm stroke data for upcoming Writing cards — HanziWriter fetches
  // per-char JSON from the CDN when the card mounts, a visible
  // multi-second wait on a phone (BUG-15). Prefetching lands it in the
  // service-worker/HTTP cache so the quiz paints instantly.
  const strokeWarmedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!current) return;
    for (const c of queue.slice(0, 8)) {
      if (c.facet !== "production" || strokeWarmedRef.current.has(c.itemKey)) continue;
      strokeWarmedRef.current.add(c.itemKey);
      try {
        void Promise.resolve(window.HanziWriter?.loadCharacterData?.(c.itemKey)).catch(() => {});
      } catch {
        /* no HanziWriter global — the card falls back on its own */
      }
    }
  }, [current?.itemKey, queue]);

  const advanceWithoutGrading = useCallback((c: ReviewCard) => {
    setSkipped((prev) => {
      const k = rid(c);
      if (prev.has(k)) return prev;
      const n = new Set(prev);
      n.add(k);
      // The combined card fronts BOTH recognition rows — skip the
      // sibling facet too, or it surfaces as its own card once the
      // meaning row leaves the queue.
      if (c.facet === "meaningRecognition" || c.facet === "recognition") {
        n.add(rid({ ...c, facet: "soundRecognition" as Facet }));
      } else if (c.facet === "soundRecognition") {
        n.add(rid({ ...c, facet: "meaningRecognition" as Facet }));
      }
      return n;
    });
  }, []);

  // Used after a real grade. Don't add to skipped — useReview's dueCards
  // re-derive will drop the graded card naturally; the queue head moves
  // to the next item.
  const onGradedAdvance = useCallback(() => {
    setAttribTarget(null);
    setAttribPicked(new Set());
    onCardDone?.();
  }, [onCardDone]);

  // Stable per-render handler for the recognition reveal-card grade
  // buttons. Captures the current card's identity at click time, so a
  // (handleRecognitionGrade lived here pre-v71; replaced by the inline
  // CombinedRecognitionCard's dual-row grading in the default branch.)

  const toggleAttrib = useCallback((c: string) => {
    setAttribPicked((prev) => {
      const n = new Set(prev);
      if (n.has(c)) n.delete(c);
      else n.add(c);
      return n;
    });
  }, []);
  const confirmAttrib = useCallback(() => {
    for (const c of attribPicked) onAttributeFailure?.(c);
    onGradedAdvance();
  }, [attribPicked, onAttributeFailure, onGradedAdvance]);

  // Again → the card re-enters the session queue at the end (fresh
  // position); any other grade clears its pending retry.
  // No same-day retry (v112, ADR-0014): a wrong answer reschedules
  // via FSRS — with enable_short_term disabled, Again lands exactly
  // 24h out, so the card returns tomorrow, not later this session.
  const cardKey = (c: ReviewCard) => rid(c);

  // Guard against fast double-taps re-grading the same attempt (the
  // drill stays mounted until the next render).
  const lastGradedRef = useRef<string | null>(null);
  // Auto-graded drills hand up a 0–1 score; the rating boundary lives
  // here so the MC leech-noise rule can see the card's lapses: a wrong
  // pick on a 4-option drill is 25%-guess-floor evidence, so once a
  // card is already lapsing (≥2) it grades Hard, not another lapse.
  const handleDrillScore = useCallback(
    (score: number, failedChar?: string) => {
      if (!current) return;
      const k = cardKey(current);
      if (lastGradedRef.current === k) return;
      lastGradedRef.current = k;
      const cur = current;
      let rating = scoreToRating(score);
      const isMultipleChoice = cur.facet === "reverseRecognition" || cur.facet === "clozeChar";
      if (rating === "Again" && isMultipleChoice && (cur.card.lapses ?? 0) >= 2) {
        rating = "Hard";
      }
      onGrade(cur.itemKey, rating, cur.itemKind, cur.facet, score);
      if (score < 1 && onAttributeFailure) {
        // Cloze knows exactly which character failed — attribute it
        // silently (v136). Reverse can't tell, so ask.
        if (failedChar) {
          onAttributeFailure(failedChar);
        } else if (
          cur.facet === "reverseRecognition" &&
          cur.itemKind === "word" &&
          [...cur.itemKey].length > 1
        ) {
          setAttribTarget(cur.itemKey);
          return;
        }
      }
      onGradedAdvance();
    },
    [current, onGrade, onGradedAdvance, onAttributeFailure],
  );

  const handleSkipCurrent = useCallback(() => {
    if (current) advanceWithoutGrading(current);
  }, [current, advanceWithoutGrading]);

  useEffect(() => {
    if (!current && !attribTarget && onComplete) onComplete();
  }, [current, attribTarget, onComplete]);

  // Failure attribution (v57, multi-select since v136): after a missed
  // multi-char word, blame any subset of its characters — each takes a
  // real Again on its own card, feeding the problem-character pool.
  // Early return: the graded card has already left the queue beneath us.
  if (attribTarget && onAttributeFailure) {
    return (
      <DrillShell label="Which characters?" onClose={onClose} onSkip={onGradedAdvance}>
        <div className="card">
          <p className="ask">Which character threw you?</p>
          <div className="gap-word">
            {[...attribTarget].map((c, i) => (
              <Entity
                key={`${c}-${i}`}
                itemKey={c}
                size={fitSize(attribTarget, 160, 341)}
                tone={attribPicked.has(c) ? "gold" : undefined}
                onTap={toggleAttrib}
              />
            ))}
          </div>
          <div className="page-foot">
            <button
              type="button"
              className="btn red"
              disabled={attribPicked.size === 0}
              onClick={confirmAttrib}
            >
              Practice {attribPicked.size > 1 ? "these" : "this one"} more
            </button>
          </div>
        </div>
      </DrillShell>
    );
  }

  if (!current) {
    return (
      <DrillShell label="Review" onClose={onClose}>
        <EmptyState title="All caught up." hint="Nothing is due right now." />
      </DrillShell>
    );
  }

  const word = current.itemKind === "word" ? findWord(current.itemKey) : null;
  // Random-font mode: one deterministic face per card, guarded by a
  // glyph-coverage check (lib/fonts.ts).
  const fontStyle = randomFont
    ? ({ "--font-hanzi": pickDrillFontStack(rid(current), current.itemKey) } as React.CSSProperties)
    : undefined;
  const charData = chars?.[current.itemKey];

  // Leech-cluster disambiguation. One-shot per key per session.
  const isSingleChar = [...current.itemKey].length === 1;
  const cluster = isSingleChar ? clusterFor(current.itemKey) : null;
  if (cluster && (current.card.lapses ?? 0) >= LEECH_LAPSES && !disambigSeen.has(current.itemKey)) {
    return (
      <DrillShell
        label="Easily confused"
        onClose={onClose}
        onSkip={handleSkipCurrent}
        help={DRILL_HELP.confusable}
      >
        <DisambiguationCard
          focus={current.itemKey}
          neighbors={cluster.filter((c) => c !== current.itemKey)}
          onContinue={() => {
            const k = current.itemKey;
            setDisambigSeen((prev) => {
              if (prev.has(k)) return prev;
              const n = new Set(prev);
              n.add(k);
              return n;
            });
            // Active interleave: promote every other cluster member
            // into the visible queue so the user sees them
            // back-to-back this session.
            setPromotedCluster((prev) => {
              const n = new Set(prev);
              for (const m of cluster) if (m !== k) n.add(m);
              return n;
            });
          }}
          onOpenEntity={onOpenEntity}
        />
      </DrillShell>
    );
  }

  const glossOf = (key: string) => {
    const w = findWord(key);
    const cd = chars?.[key];
    return resolveCrossRefs(w ? w.definitions || [] : cd?.definitions || [], findWord)
      .slice(0, 3)
      .join("; ");
  };
  const savedWords = savedList.map((s) => s.word);

  // Drill 1 — new-word inference (session-only synthetic row).
  if (current.facet === "wordInference") {
    return (
      <DrillShell
        key={cardKey(current)}
        style={fontStyle}
        label="New word"
        onClose={onClose}
        onSkip={handleSkipCurrent}
        help={DRILL_HELP.newWord}
      >
        {!word ? (
          <EmptyState title="Loading…" />
        ) : [...current.itemKey].reduce((h, c) => h + c.charCodeAt(0), 0) % 2 === 1 ? (
          // Build mode (v137): translation shown, assemble the hanzi
          // from a character tray. Same reporting as guess mode.
          <WordBuildCard
            word={word}
            savedWords={savedWords}
            onGotIt={() => {
              onInferenceResult?.(current.itemKey, true);
              advanceWithoutGrading(current);
            }}
            onMissed={() => {
              onInferenceResult?.(current.itemKey, false);
              advanceWithoutGrading(current);
            }}
            onOpenEntity={onOpenEntity}
          />
        ) : (
          <WordInferenceCard
            word={word}
            glossPool={[
              ...(inferenceWords ?? [])
                .filter((w) => w.word !== current.itemKey)
                .map((w) => (w.definitions || []).slice(0, 2).join("; ")),
              ...savedWords.map((w) => findWord(w)?.definitions?.[0] ?? ""),
            ].filter(Boolean)}
            onGotIt={() => {
              onInferenceResult?.(current.itemKey, true);
              advanceWithoutGrading(current);
            }}
            onMissed={() => {
              onInferenceResult?.(current.itemKey, false);
              advanceWithoutGrading(current);
            }}
            onOpenEntity={onOpenEntity}
          />
        )}
      </DrillShell>
    );
  }

  // Drill 2 — reverse recognition: gloss → pick the hanzi.
  if (current.facet === "reverseRecognition") {
    return (
      <DrillShell
        key={cardKey(current)}
        style={fontStyle}
        label="Reverse"
        onClose={onClose}
        onSkip={handleSkipCurrent}
        help={DRILL_HELP.reverse}
      >
        <ReverseRecognitionCard
          answer={current.itemKey}
          gloss={glossOf(current.itemKey)}
          savedWords={savedWords}
          onScore={handleDrillScore}
          onOpenEntity={onOpenEntity}
        />
      </DrillShell>
    );
  }

  // Drill 3 — masked-char cloze.
  if (current.facet === "clozeChar") {
    return (
      <DrillShell
        key={cardKey(current)}
        style={fontStyle}
        label="Fill the gap"
        onClose={onClose}
        onSkip={handleSkipCurrent}
        help={DRILL_HELP.cloze}
      >
        <ClozeCharCard
          word={current.itemKey}
          gloss={glossOf(current.itemKey)}
          savedWords={savedWords}
          onScore={handleDrillScore}
          onOpenEntity={onOpenEntity}
        />
      </DrillShell>
    );
  }

  // Drill 4 — family sweep: tap all family members of the component.
  if (current.facet === "familySweep") {
    const comp = phoneticComponentsByChar?.get(current.itemKey);
    return (
      <DrillShell
        key={cardKey(current)}
        style={fontStyle}
        label="Family sweep"
        onClose={onClose}
        onSkip={handleSkipCurrent}
        help={DRILL_HELP.familySweep}
      >
        {!comp || !phoneticComponents ? (
          <EmptyState title="Loading…" />
        ) : (
          <FamilySweepCard
            component={comp}
            pool={phoneticComponents}
            charExists={(c) => !!chars?.[c]}
            // A game (v137): the score is feedback only, nothing is
            // graded and it doesn't count toward the daily goal.
            onScore={() => advanceWithoutGrading(current)}
            onOpenEntity={onOpenEntity}
          />
        )}
      </DrillShell>
    );
  }

  // Production drill (✒ Wrote tier): trace the char via Hanzi Writer.
  if (current.facet === "production") {
    const cd = chars?.[current.itemKey];
    if (!cd) {
      return (
        <DrillShell
          label="Write"
          onClose={onClose}
          onSkip={handleSkipCurrent}
          help={DRILL_HELP.write}
        >
          <EmptyState title="Loading…" />
        </DrillShell>
      );
    }
    return (
      <DrillShell
        key={cardKey(current)}
        label="Write"
        onClose={onClose}
        onSkip={handleSkipCurrent}
        help={DRILL_HELP.write}
      >
        <ProductionCard
          char={current.itemKey}
          charData={cd}
          onScore={handleDrillScore}
          onOpenEntity={onOpenEntity}
        />
      </DrillShell>
    );
  }

  // Cluster recall (v107): one synthetic card per group of related
  // saved words; one grade applies to every member's recognition rows.
  if (current.facet === "clusterRecall") {
    const clusterWords = current.itemKey.split("+");
    return (
      <DrillShell
        key={cardKey(current)}
        style={fontStyle}
        label="Cluster"
        onClose={onClose}
        onSkip={handleSkipCurrent}
        help={DRILL_HELP.cluster}
      >
        <ClusterRecallCard
          cluster={clusterWords}
          onGraded={(results) => {
            onGradeCluster?.(results);
            onCardDone?.();
            advanceWithoutGrading(current);
          }}
          onOpenEntity={onOpenEntity}
        />
      </DrillShell>
    );
  }

  // Default = recognition card. ONE card, TWO answers (v105): meaning
  // and sound are graded separately on the same reveal, each applied
  // to its own FSRS row. Again on either dimension reschedules to
  // tomorrow (no same-day retry, ADR-0014).
  const handleCombinedGraded = (meaning: RatingName, sound: RatingName) => {
    onGrade(current.itemKey, meaning, current.itemKind, "meaningRecognition");
    onGrade(current.itemKey, sound, current.itemKind, "soundRecognition");
    const worst: RatingName = meaning === "Again" || sound === "Again" ? "Again" : meaning;
    if (
      worst === "Again" &&
      current.itemKind === "word" &&
      [...current.itemKey].length > 1 &&
      onAttributeFailure
    ) {
      // v57's "what threw you?" affordance for word Again grades.
      setAttribTarget(current.itemKey);
      return;
    }
    onGradedAdvance();
  };

  return (
    <DrillShell
      key={cardKey(current)}
      style={fontStyle}
      label={current.itemKind === "word" ? "Word" : "Character"}
      onClose={onClose}
      onSkip={handleSkipCurrent}
      help={DRILL_HELP.recognition}
    >
      <CombinedRecognitionCard
        itemKey={current.itemKey}
        itemKind={current.itemKind}
        word={word}
        charData={charData}
        onGraded={handleCombinedGraded}
        onOpenEntity={onOpenEntity}
      />
    </DrillShell>
  );
}
