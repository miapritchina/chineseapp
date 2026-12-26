import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { logCloudError, selectAll, writeAll } from "../lib/cloudRows";
import { componentClosure } from "../lib/componentSearch";
import { planClusterGrades, type ClusterMemberResult } from "../lib/drillGen";
import {
  applyCascadeCredit,
  gradeCard,
  isDue,
  seedCard,
  snoozeCard,
  type RatingName,
  type SerializedCard,
} from "../lib/fsrs";
import {
  cardId,
  creditChar,
  expectedCardIds,
  idOf,
  isPracticed,
  mergeCards,
  missingCards,
  newCard,
  orderDue,
  reviewed,
  toCards,
  type Cards,
  type ReviewCard,
} from "../lib/reviewCards";
import { supabase } from "../lib/supabase";
import type { Char, Facet, ItemKind } from "../lib/types";
import { useReconcileTriggers } from "./useReconcileTriggers";

const TABLE = "user_fsrs_state";
const LOG_TABLE = "user_review_log";
const CONFLICT = "user_id,item_key,item_kind,facet";
const FSRS_KEY = "chinese.fsrs.v1";
const DAY_MS = 86400000;

// Opening a saved word's page counts a little (v108): half a Good's gain,
// at most this many days out, no rep, once a day per word.
const PASSIVE_CAP_DAYS = 2;
const PASSIVE_KEY = "chinese.passiveCredit";

function loadPassiveLog(): Map<string, number> {
  try {
    const parsed = JSON.parse(localStorage.getItem(PASSIVE_KEY) ?? "{}") as {
      items?: [string, number][];
    };
    const cutoff = Date.now() - 2 * DAY_MS;
    return new Map((parsed.items ?? []).filter(([k, ts]) => k && ts > cutoff));
  } catch {
    return new Map();
  }
}

function persistPassiveLog(log: Map<string, number>) {
  try {
    localStorage.setItem(PASSIVE_KEY, JSON.stringify({ items: [...log] }));
  } catch {
    /* ignore */
  }
}

function loadLocalCards(): Cards {
  try {
    const parsed = JSON.parse(localStorage.getItem(FSRS_KEY) ?? "null");
    if (parsed?.version !== 1 || !Array.isArray(parsed.items)) return new Map();
    return toCards(
      (parsed.items as ReviewCard[]).filter(
        (it) => it?.itemKey && it.card && typeof it.dueAt === "number",
      ),
    );
  } catch {
    return new Map();
  }
}

function persistLocalCards(cards: Cards) {
  try {
    localStorage.setItem(FSRS_KEY, JSON.stringify({ version: 1, items: [...cards.values()] }));
  } catch {
    /* private mode / quota */
  }
}

interface RemoteRow {
  item_key: string;
  item_kind: ItemKind;
  facet: Facet;
  card: SerializedCard;
  due_at: string;
  last_review_at: string | null;
}

const fromRemote = (r: RemoteRow): ReviewCard => ({
  itemKey: r.item_key,
  itemKind: r.item_kind,
  facet: r.facet,
  card: r.card,
  dueAt: new Date(r.due_at).getTime(),
  lastReviewAt: r.last_review_at ? new Date(r.last_review_at).getTime() : null,
});

const toRemote = (userId: string, row: ReviewCard): RemoteRow & { user_id: string } => ({
  user_id: userId,
  item_key: row.itemKey,
  item_kind: row.itemKind,
  facet: row.facet,
  card: row.card,
  due_at: new Date(row.dueAt).toISOString(),
  last_review_at: row.lastReviewAt ? new Date(row.lastReviewAt).toISOString() : null,
});

// "insert" leaves a row the cloud already has alone.
function upload(userId: string, rows: ReviewCard[], mode: "insert" | "overwrite") {
  return writeAll(
    TABLE,
    rows.map((row) => toRemote(userId, row)),
    (batch) =>
      supabase
        .from(TABLE)
        .upsert(batch, { onConflict: CONFLICT, ignoreDuplicates: mode === "insert" }),
  );
}

interface LogEntry {
  item_key: string;
  item_kind: ItemKind;
  facet: Facet;
  rating: RatingName;
  prev_card: SerializedCard | null;
  score?: number;
}

// One line of history per answer, for tuning the schedule later.
async function logReview(userId: string, entry: LogEntry) {
  const { error } = await supabase.from(LOG_TABLE).insert({ user_id: userId, ...entry });
  logCloudError(LOG_TABLE, error);
}

interface UseReviewOpts {
  userId: string | null;
  // Every saved word is practiced.
  savedWords: Set<string>;
  chars: Record<string, Char>;
}

export function useReview({ userId, savedWords, chars }: UseReviewOpts) {
  const [cards, setCards] = useState<Cards>(loadLocalCards);

  // The cards as of now: two answers in one tick (meaning and sound of one
  // word) must each see the other's result (ADR-0010).
  const cardsRef = useRef(cards);
  const applyCards = useCallback((next: Cards) => {
    cardsRef.current = next;
    persistLocalCards(next);
    setCards(next);
  }, []);

  // The account whose cards have been read. Nothing is written before that:
  // a new device would overwrite real progress with blank cards. What
  // changes in the meantime goes up with the first sync.
  const readForRef = useRef<string | null>(null);
  const write = useCallback(
    (rows: ReviewCard[], mode: "insert" | "overwrite") => {
      if (userId && readForRef.current === userId) void upload(userId, rows, mode);
    },
    [userId],
  );

  const update = useCallback(
    (changed: ReviewCard[]) => {
      if (changed.length === 0) return;
      const next = new Map(cardsRef.current);
      for (const row of changed) next.set(idOf(row), row);
      applyCards(next);
      write(changed, "overwrite");
    },
    [applyCards, write],
  );

  useEffect(() => {
    const seeds = missingCards(savedWords, cardsRef.current);
    if (seeds.length === 0) return;
    const next = new Map(cardsRef.current);
    for (const row of seeds) next.set(idOf(row), row);
    applyCards(next);
    write(seeds, "insert");
  }, [savedWords, applyCards, write]);

  const reconcile = useCallback(async () => {
    if (!userId) return;
    const rows = await selectAll<RemoteRow>(TABLE, (from, to) =>
      supabase
        .from(TABLE)
        .select("item_key, item_kind, facet, card, due_at, last_review_at")
        .eq("user_id", userId)
        .order("item_key")
        .order("item_kind")
        .order("facet")
        .range(from, to),
    );
    if (!rows) return;
    readForRef.current = userId;
    const { merged, missing, newer } = mergeCards(cardsRef.current, toCards(rows.map(fromRemote)));
    applyCards(merged);
    void upload(userId, missing, "insert");
    void upload(userId, newer, "overwrite");
  }, [userId, applyCards]);

  useReconcileTriggers(userId, reconcile);

  // Everything due, no daily cap (ADR-0012).
  const dueCards = useMemo(() => {
    const now = new Date();
    const expected = expectedCardIds(savedWords);
    return orderDue(
      [...cards.values()].filter((row) => isDue(row.card, now) && isPracticed(row, expected)),
    );
  }, [cards, savedWords]);

  // Partial credit for every character and component inside `itemKey`.
  const cascade = useCallback(
    (itemKey: string, now: Date): ReviewCard[] => {
      const closure = componentClosure(itemKey, chars);
      closure.delete(itemKey);
      return [...closure].map((c) => creditChar(cardsRef.current, c, now));
    },
    [chars],
  );

  // A guess in the New words game. The word has no card: a right guess
  // credits its characters, and the log keeps it out of later rounds.
  const recordInference = useCallback(
    (itemKey: string, gotIt: boolean) => {
      if (userId) {
        void logReview(userId, {
          item_key: itemKey,
          item_kind: "word",
          facet: "wordInference",
          rating: gotIt ? "Good" : "Again",
          prev_card: null,
        });
      }
      if (gotIt) update(cascade(itemKey, new Date()));
    },
    [userId, cascade, update],
  );

  const passiveLogRef = useRef<Map<string, number> | null>(null);
  const creditPassiveView = useCallback(
    (itemKey: string) => {
      const log = (passiveLogRef.current ??= loadPassiveLog());
      const now = new Date();
      if (now.getTime() - (log.get(itemKey) ?? 0) < DAY_MS) return;
      const changed: ReviewCard[] = [];
      for (const kind of ["word", "char"] as const) {
        for (const facet of ["meaningRecognition", "soundRecognition"] as const) {
          const row = cardsRef.current.get(cardId(itemKey, kind, facet));
          if (!row) continue;
          const card = applyCascadeCredit(row.card, PASSIVE_CAP_DAYS, now);
          changed.push(reviewed(row, card, "cascadeReviews", now));
        }
      }
      if (changed.length === 0) return;
      log.set(itemKey, now.getTime());
      persistPassiveLog(log);
      update(changed);
    },
    [update],
  );

  const answer = useCallback(
    (row: ReviewCard, rating: RatingName, now: Date, score?: number): ReviewCard => {
      if (userId) {
        void logReview(userId, {
          item_key: row.itemKey,
          item_kind: row.itemKind,
          facet: row.facet,
          rating,
          prev_card: row.card,
          score,
        });
      }
      return reviewed(row, gradeCard(row.card, rating, now), "directReviews", now);
    },
    [userId],
  );

  // A right answer on a word's meaning also credits its characters. Only
  // the meaning: the same card grades the sound in the same moment.
  const grade = useCallback(
    (itemKey: string, rating: RatingName, kind: ItemKind, facet: Facet, score?: number) => {
      const now = new Date();
      let row = cardsRef.current.get(cardId(itemKey, kind, facet));
      if (!row) {
        // A character met only through its words has no sound card yet.
        if (facet !== "meaningRecognition" && facet !== "soundRecognition") return;
        row = newCard(itemKey, kind, facet, seedCard(now));
      }
      const right = rating === "Good" || rating === "Easy";
      const changed = [answer(row, rating, now, score)];
      if (right && kind === "word" && facet === "meaningRecognition") {
        changed.push(...cascade(itemKey, now));
      }
      update(changed);
    },
    [answer, cascade, update],
  );

  // One recall of a group of related words: only the cards due now are
  // graded, and each character is credited once for the whole group.
  const gradeCluster = useCallback(
    (results: ClusterMemberResult[]) => {
      const now = new Date();
      const rowOf = (word: string, facet: Facet) =>
        cardsRef.current.get(cardId(word, "word", facet));
      const plan = planClusterGrades(
        results,
        (word, facet) => {
          const row = rowOf(word, facet);
          return !!row && isDue(row.card, now);
        },
        (word) => componentClosure(word, chars),
      );
      update([
        ...plan.grades.map((g) =>
          answer(rowOf(g.word, g.facet)!, g.rating, now, g.rating === "Good" ? 1 : 0),
        ),
        ...plan.cascadeTargets.map((c) => creditChar(cardsRef.current, c, now)),
      ]);
    },
    [chars, answer, update],
  );

  // Moves what is due to `hours` from now, without a grade (v126): a word
  // just studied in Sift isn't tested again minutes later.
  const snoozeItem = useCallback(
    (itemKey: string, hours = 24) => {
      const until = new Date(Date.now() + hours * 3600000);
      const changed: ReviewCard[] = [];
      for (const row of cardsRef.current.values()) {
        if (row.itemKey !== itemKey) continue;
        const card = snoozeCard(row.card, until);
        if (card !== row.card) changed.push({ ...row, card, dueAt: new Date(card.due).getTime() });
      }
      update(changed);
    },
    [update],
  );

  // A character blamed for a missed word takes a real Again.
  const attributeFailure = useCallback(
    (char: string) => {
      const now = new Date();
      const row =
        cardsRef.current.get(cardId(char, "char", "meaningRecognition")) ??
        newCard(char, "char", "meaningRecognition", seedCard(now));
      update([answer(row, "Again", now)]);
    },
    [answer, update],
  );

  return {
    cards,
    dueCards,
    grade,
    gradeCluster,
    snoozeItem,
    attributeFailure,
    recordInference,
    creditPassiveView,
  };
}
