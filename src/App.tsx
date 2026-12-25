import { useEffect, useMemo, useRef } from "react";
import "./styles.css";

import { useDictionary } from "./hooks/useDictionary";
import { useChars } from "./hooks/useChars";
import { useSaved } from "./hooks/useSaved";
import { useModalStack, parseHash } from "./hooks/useModalStack";
import { useAuth } from "./hooks/useAuth";
import { useReview } from "./hooks/useReview";
import { usePhoneticComponents, type PhoneticComponent } from "./hooks/usePhoneticComponents";
import { useWordInference } from "./hooks/useWordInference";
import { useSanzijing } from "./hooks/useSanzijing";
import { useClassicProgress } from "./hooks/useClassicProgress";
import { useAutoImport } from "./hooks/useAutoImport";
import { supabase, wakeUp } from "./lib/supabase";

import { GameRoundEnd } from "./components/GameRoundEnd";
import { PullToRefresh } from "./components/PullToRefresh";
import { EntityPage } from "./components/EntityPage";
import { MenuPage } from "./components/MenuPage";
import { PracticePage, type GameId, type WordDeck } from "./components/PracticePage";
import { ReadPage } from "./components/ReadPage";
import { TabBar } from "./components/TabBar";
import { WordsPage } from "./components/WordsPage";
import { SignInModal } from "./components/SignInModal";
import { BugReportModal } from "./components/BugReportModal";
import { buildBugContext } from "./lib/bugReport";
import { ReviewPage } from "./components/ReviewPage";
import { FlashcardsPage } from "./components/FlashcardsPage";
import { flashcardDeck } from "./lib/flashcards";
import { ClassicPage } from "./components/ClassicPage";
import { DaoRoute } from "./components/DaoRoute";
import { loadSettings, loadStartSettings, type ReviewSettings } from "./lib/reviewSettings";
import { LearnPage } from "./components/LearnPage";
import { SiftPage } from "./components/SiftPage";
import { FocusPage } from "./components/FocusPage";
import { SentenceStudio } from "./components/SentenceStudio";
import { StatsPage } from "./components/StatsPage";
import { ForgePage } from "./components/ForgePage";
import { PairsPage } from "./components/PairsPage";
import { ChainPage } from "./components/ChainPage";
import { ContextPage } from "./components/ContextPage";
import { PartnersPage } from "./components/PartnersPage";
import { forgeWordPool } from "./lib/forge";
import { PAIRS_PER_BOARD } from "./lib/pairs";
import { chainPool, pickChainStart } from "./lib/chain";

import { AppStateProvider } from "./state/contexts";
import { useUIStore } from "./state/uiStore";
import { encodeWords, makeShareToken, shareUrl } from "./lib/share";

import type { Word, ModalEntry } from "./lib/types";
import { useState } from "react";
import { learnPool } from "./lib/learn";
import { siftDayKey, siftPool } from "./lib/sift";
import { problemWords, problemChars, FOCUS_POOL } from "./lib/focus";
import { activeSurface, setSurface, startAnalytics, track } from "./lib/analytics";
import { buildClusters, shuffle } from "./lib/drillGen";
import {
  ensureAllFontFaces,
  ensureFontFace,
  fontById,
  loadFontId,
  nextFontId,
  saveFontId,
} from "./lib/fonts";
import { HASH, PARENT, isComponentsHash, pageFromHash } from "./lib/routes";
import { isDue } from "./lib/fsrs";
import { planFlow, LEARN_STAGE_COUNT, type FlowStage } from "./lib/flow";
import { prefetchSpeech, setAutoSpeakEnabled } from "./lib/speech";

const SEARCH_DEBOUNCE_MS = 200;
// Components dealt per Family sweep game (v142).
const SWEEP_GAME_SIZE = 12;
// New words plays in short rounds drawn from the whole pool (v166).
const NEW_WORDS_ROUND = 15;
// Flashcards whose audio is fetched before the deck is even opened.
const FLASHCARD_AUDIO_WARM = 3;
// Words in one Learn lesson.
const LEARN_WORD_COUNT = 30;
// Build label shown at the foot of the menu + stamped on every bug report.
const APP_VERSION = "chinese v174";

export function App() {
  const dict = useDictionary();
  const charsData = useChars();
  const auth = useAuth();
  const saved = useSaved({ userId: auth.user?.id ?? null });
  const { stack, push, pop, close } = useModalStack();

  const page = useUIStore((s) => s.page);
  const setPage = useUIStore((s) => s.setPage);
  const half = useUIStore((s) => s.half);
  const setHalf = useUIStore((s) => s.setHalf);
  const query = useUIStore((s) => s.query);
  const debouncedQuery = useUIStore((s) => s.debouncedQuery);
  const setDebouncedQuery = useUIStore((s) => s.setDebouncedQuery);
  const setSearching = useUIStore((s) => s.setSearching);
  const showSignIn = useUIStore((s) => s.showSignIn);
  const setShowSignIn = useUIStore((s) => s.setShowSignIn);
  const showBugReport = useUIStore((s) => s.showBugReport);
  const setShowBugReport = useUIStore((s) => s.setShowBugReport);

  const [searchResults, setSearchResults] = useState<Word[]>([]);

  // Every saved word is queued for review — the user's stated goal is to
  // learn all of them, and the two statuses (★ saved → 🎓 learned,
  // ADR-0011) are about progression, not about what's scheduled.
  const scheduledKeys = saved.saved;

  const phonetics = usePhoneticComponents();
  const classic = useSanzijing();
  const classicProgress = useClassicProgress(auth.user?.id ?? null);

  const reviewState = useReview({
    userId: auth.user?.id ?? null,
    scheduledKeys,
    chars: charsData.chars,
    phoneticComponentsByChar: phonetics.byChar,
  });
  const {
    dueCards,
    grade,
    gradeCluster,
    snoozeItem,
    attributeFailure,
    recordInference,
    creditPassiveView,
  } = reviewState;

  // Weakest-first shelf sort: per saved word, the lower of the two
  // recognition cards' FSRS stability (never-reviewed = 0 = weakest).
  const weakness = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of saved.savedList) {
      const meaning = reviewState.cards.get(`word|meaningRecognition|${e.word}`);
      const sound = reviewState.cards.get(`word|soundRecognition|${e.word}`);
      m.set(e.word, Math.min(meaning?.card.stability ?? 0, sound?.card.stability ?? 0));
    }
    return m;
  }, [saved.savedList, reviewState.cards]);

  // Drill 1 material: real unsaved words made of the user's known chars.
  const { words: inferenceWords, markSeen: markInferenceSeen } = useWordInference({
    userId: auth.user?.id ?? null,
    savedList: saved.savedList,
    ensureCached: dict.ensureCached,
    findWord: dict.findWord,
  });

  // Learn-mode material (v110): never-reviewed words first, then
  // weakest — see lib/learn.ts.
  const learnableWords = useMemo(
    () =>
      learnPool(saved.savedList, (w) => {
        const m = reviewState.cards.get(`word|meaningRecognition|${w}`);
        if (!m || (m.card.reps ?? 0) === 0) return null;
        return m.card.stability ?? 0;
      }),
    [saved.savedList, reviewState.cards],
  );

  // Sift mode (v113): the active triage deck; null = not sifting.
  const [siftWords, setSiftWords] = useState<string[] | null>(null);
  // Focus mode (v127): the active problem-word session; null = closed.
  const [focusWords, setFocusWords] = useState<string[] | null>(null);
  const surfaceRef = useRef("home");
  const noteCardDone = () => track("card_done", { surface: surfaceRef.current });
  // Family sweep (v137): a game over ALL usable components.
  const sweepPool = useMemo(
    () =>
      (phonetics.components ?? []).filter(
        (c) => (c.family ?? []).filter((f) => f && f !== c.char && charsData.chars[f]).length >= 3,
      ),
    [phonetics.components, charsData.chars],
  );
  // The active game's hand: a fresh random sample dealt on each launch
  // (v142 — 4-per-app-session was the old side-dish portion).
  const [sweepBatch, setSweepBatch] = useState<PhoneticComponent[]>([]);
  // Problem items (lib/focus.ts): words seen ≥8 times but still
  // lapsing, plus — v136 — CHARACTERS with repeated attributed/direct
  // failures that never stabilized (they may not be saved as words at
  // all). Worst first, words leading.
  const problemPool = useMemo(() => {
    const FACETS = ["meaningRecognition", "soundRecognition", "reverseRecognition", "clozeChar"];
    const words = problemWords(
      saved.savedList.map((s) => s.word),
      (w) => {
        const rows = [];
        for (const facet of FACETS) {
          const r = reviewState.cards.get(`word|${facet}|${w}`);
          if (!r) continue;
          rows.push({
            reps: r.card.reps ?? 0,
            lapses: r.card.lapses ?? 0,
            stability: r.card.stability ?? 0,
          });
        }
        return rows;
      },
    );
    const charRows = new Map();
    for (const row of reviewState.cards.values()) {
      if (row.itemKind !== "char") continue;
      if (row.facet !== "meaningRecognition" && row.facet !== "soundRecognition") continue;
      if (saved.saved?.has(row.itemKey)) continue; // saved chars are covered as words
      const arr = charRows.get(row.itemKey) ?? [];
      arr.push({
        reps: row.card.reps ?? 0,
        lapses: row.card.lapses ?? 0,
        stability: row.card.stability ?? 0,
      });
      charRows.set(row.itemKey, arr);
    }
    const chars = problemChars([...charRows.keys()], (c) => charRows.get(c) ?? []);
    return [...words, ...chars.filter((c) => !words.includes(c))];
  }, [saved.savedList, saved.saved, reviewState.cards]);
  // Words left-swiped in Sift today — hidden from Sift until tomorrow,
  // still due everywhere else. Per-day ephemeral, so localStorage-only
  // (same carve-out as the old per-day new-card counter).
  const [siftKept, setSiftKept] = useState<Set<string>>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("chinese.siftKept") ?? "null");
      if (raw && raw.day === siftDayKey() && Array.isArray(raw.items)) return new Set(raw.items);
    } catch {
      /* ignore */
    }
    return new Set();
  });
  const keepInSift = (word: string) => {
    setSiftKept((prev) => {
      const next = new Set(prev);
      next.add(word);
      try {
        localStorage.setItem(
          "chinese.siftKept",
          JSON.stringify({ day: siftDayKey(), items: [...next] }),
        );
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  // Sift material (v113): due words, strongest first (weakness map =
  // min recognition stability, so high = well known).
  const siftableWords = useMemo(() => {
    const dueKeys = new Set<string>();
    for (const row of reviewState.cards.values()) {
      // Word-kind rows only (v140): char-kind rows (production, and
      // cascaded/attributed character cards) aren't sift material — a
      // right-swipe deliberately doesn't clear production, so counting
      // them made Sift advertise hundreds of words while the drills
      // honestly had zero (owner-reported).
      if (row.itemKind !== "word") continue;
      if (isDue(row.card)) dueKeys.add(row.itemKey);
    }
    return siftPool(
      saved.savedList.map((s) => s.word),
      dueKeys,
      (w) => weakness.get(w) ?? 0,
      siftKept,
    );
  }, [saved.savedList, reviewState.cards, weakness, siftKept]);

  // Flashcards deck (v144): due words first (weakest first), then the
  // weakest not-yet-due words as filler — see lib/flashcards.ts. Uses
  // the same weakness map and word-kind due check as Sift/Stats.
  const flashcardWords = useMemo(() => {
    const dueWords = new Set<string>();
    for (const row of reviewState.cards.values()) {
      if (row.itemKind !== "word") continue;
      if (isDue(row.card)) dueWords.add(row.itemKey);
    }
    return flashcardDeck(
      saved.savedList.map((s) => s.word),
      (w) => dueWords.has(w),
      (w) => weakness.get(w) ?? 0,
    );
  }, [saved.savedList, reviewState.cards, weakness]);

  // The deck's first cards auto-play the moment they appear, and
  // opening Flashcards leaves no time to fetch their audio — so warm
  // it here, while the user is still on the home screen (v153).
  useEffect(() => {
    prefetchSpeech(flashcardWords.slice(0, FLASHCARD_AUDIO_WARM));
  }, [flashcardWords]);

  // Cluster-recall material (v107, a drill type since the standalone
  // page was folded into the session queue).
  const clusters = useMemo(
    () =>
      buildClusters(
        saved.savedList.map((s) => s.word),
        phonetics.byChar,
      ),
    [saved.savedList, phonetics.byChar],
  );

  // What Practice can start right now. A character the user never saved
  // carries cascaded cards that no drill shows, so it doesn't count.
  const facetCounts = useMemo<Record<string, number>>(() => {
    const counts: Record<string, number> = { clusterRecall: clusters.length };
    for (const c of dueCards) {
      const isRecognition =
        c.facet === "recognition" ||
        c.facet === "meaningRecognition" ||
        c.facet === "soundRecognition";
      if (isRecognition && c.itemKind !== "word" && !saved.saved.has(c.itemKey)) continue;
      const f = isRecognition ? "meaningRecognition" : c.facet;
      counts[f] = (counts[f] ?? 0) + 1;
    }
    return counts;
  }, [dueCards, clusters.length, saved.saved]);
  const nextWord = dueCards.find((c) => c.itemKind === "word")?.itemKey ?? null;

  // Wake the Supabase project early to mask cold-start latency.
  useEffect(() => {
    wakeUp();
  }, []);

  // Apply persisted display/sound prefs on load.
  useEffect(() => {
    setAutoSpeakEnabled(loadSettings().autoSpeak);
  }, []);
  // Hanzi typeface (v133). Display pref only — localStorage, not user
  // data.
  const [hanziFont, setHanziFont] = useState<string>(loadFontId);
  // Random font per drill card (v133): each card renders in a
  // deterministic-random face so recognition doesn't overfit one font.
  const [randomFont, setRandomFont] = useState<boolean>(() => {
    try {
      return localStorage.getItem("chinese.randomFontDrills") === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const font = fontById(hanziFont);
    ensureFontFace(font, import.meta.env.BASE_URL);
    document.documentElement.style.setProperty("--font-hanzi", font.stack);
  }, [hanziFont]);
  useEffect(() => {
    // Random mode needs every face resident so the per-card coverage
    // check (document.fonts.check) can say yes.
    if (randomFont) ensureAllFontFaces(import.meta.env.BASE_URL);
    try {
      localStorage.setItem("chinese.randomFontDrills", randomFont ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [randomFont]);

  // --- Deep links: #/c/:char and #/w/:word open the word page. ---
  const stackRef = useRef(stack);
  stackRef.current = stack;
  const deepLinkDepsRef = useRef({ ensureCached: dict.ensureCached, push });
  deepLinkDepsRef.current = { ensureCached: dict.ensureCached, push };
  const openFromHash = useRef((entry: ModalEntry) => {
    history.replaceState(null, "", location.pathname + location.search);
    const { ensureCached, push: pushEntry } = deepLinkDepsRef.current;
    if (entry.kind === "word") void ensureCached([entry.key]).then(() => pushEntry(entry));
    else pushEntry(entry);
  }).current;

  // The running review session's settings; null = none.
  const [reviewLaunched, setReviewLaunched] = useState<ReviewSettings | null>(null);
  // Learn mode (v110): the active lesson's words; null = no lesson.
  const [learnWords, setLearnWords] = useState<string[] | null>(null);
  // Games (v116): pure play, over the Practice page.
  const [gameOpen, setGameOpen] = useState<
    "forge" | "pairs" | "chain" | "context" | "partners" | null
  >(null);
  // New words / Family sweep run inside ReviewPage; this marks such a
  // session as a game.
  const [reviewGame, setReviewGame] = useState<"newWords" | "sweep" | null>(null);
  const [newWordsRound, setNewWordsRound] = useState({ n: 0, right: 0, answered: 0, over: false });
  const startNewWordsRound = () => {
    setNewWordsRound((r) => ({ n: r.n + 1, right: 0, answered: 0, over: false }));
    setReviewGame("newWords");
    setReviewLaunched({
      ...loadStartSettings(),
      enabledFacets: ["wordInference"],
      sessionSize: NEW_WORDS_ROUND,
    });
  };
  const forgeReady = useMemo(
    () => forgeWordPool(saved.savedList.map((s) => s.word)).length >= 4,
    [saved.savedList],
  );
  // Pairs material: due words first, the rest of the shelf after.
  const pairsPool = useMemo(
    () => [...new Set([...siftableWords, ...saved.savedList.map((s) => s.word)])],
    [siftableWords, saved.savedList],
  );
  const chainReady = useMemo(() => {
    const pool = chainPool(saved.savedList.map((s) => s.word));
    return pool.length >= 5 && pickChainStart(pool, () => 0) !== null;
  }, [saved.savedList]);

  // "Just start" flow (v114): the stages still ahead of the active one.
  // Non-empty ⇒ the current stage auto-advances into the next when its
  // deck drains.
  const [flowQueue, setFlowQueue] = useState<FlowStage[]>([]);

  const openStage = (stage: FlowStage) => {
    if (stage === "review") setReviewLaunched(loadStartSettings());
    else setLearnWords(learnableWords.slice(0, LEARN_STAGE_COUNT));
  };
  const justStart = () => {
    const stages = planFlow(learnableWords.length);
    setFlowQueue(stages.slice(1));
    openStage(stages[0]);
  };
  // The LAST stage keeps its natural end screen (onComplete is only
  // wired while a next stage exists), so the flow finishes on a real
  // "done" note instead of vanishing.
  const advanceFlow = () => {
    setSiftWords(null);
    setReviewLaunched(null);
    setLearnWords(null);
    const [next, ...rest] = flowQueue;
    setFlowQueue(rest);
    if (next) openStage(next);
  };
  const cancelFlow = () => setFlowQueue([]);
  // Whether the browser has a page of ours to go back to.
  const navigatedRef = useRef(false);
  // Track full-screen pages via URL hash + route #/c, #/w deep links.
  useEffect(() => {
    const onHash = () => {
      const entry = parseHash();
      if (entry) {
        // Closing one of several open word pages lands here too: the page
        // underneath stays.
        const inStack = stackRef.current.some((e) => e.kind === entry.kind && e.key === entry.key);
        if (!inStack) openFromHash(entry);
        return;
      }
      const { hash } = window.location;
      if (isComponentsHash(hash)) setHalf("components");
      const next = pageFromHash(hash);
      if (next !== useUIStore.getState().page) navigatedRef.current = true;
      setPage(next);
      if (next !== "practice") {
        setReviewLaunched(null);
        setLearnWords(null);
        setSiftWords(null);
        setFocusWords(null);
        setFlowQueue([]);
        setGameOpen(null);
        setReviewGame(null);
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [openFromHash, setPage, setHalf]);

  // The tabs scroll the document; every other page opens over its tab.
  const tab = (page === "stats" ? "words" : PARENT[page]) ?? page;
  const tabRef = useRef(tab);
  useEffect(() => {
    if (tabRef.current === tab) return;
    tabRef.current = tab;
    window.scrollTo(0, 0);
  }, [tab]);

  const closePage = () => {
    if (navigatedRef.current) history.back();
    else location.replace(HASH[PARENT[page] ?? "words"]);
  };

  // Close sign-in once a session lands.
  useEffect(() => {
    if (auth.user) setShowSignIn(false);
  }, [auth.user, setShowSignIn]);

  useEffect(() => {
    if (!auth.user) return;
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    startAnalytics(auth.user.id, { app_version: APP_VERSION, standalone });
    track("app_open", { standalone, saved_words: saved.savedList.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.user?.id]);

  const surface = activeSurface({
    page,
    half,
    gameOpen,
    reviewGame,
    reviewLaunched: !!reviewLaunched,
    learn: !!learnWords,
    sift: !!siftWords,
    focus: !!focusWords,
  });
  const surfaceSinceRef = useRef(Date.now());
  useEffect(() => {
    const prev = surfaceRef.current;
    if (prev === surface) return;
    track("surface_leave", {
      surface: prev,
      seconds: Math.round((Date.now() - surfaceSinceRef.current) / 1000),
    });
    setSurface(surface);
    track("surface_view", { surface, from: prev });
    surfaceRef.current = surface;
    surfaceSinceRef.current = Date.now();
  }, [surface]);

  useEffect(() => {
    const q = debouncedQuery.trim();
    if (q) track("search", { query: q, mode: half === "components" ? "byComponent" : "all" });
  }, [debouncedQuery, half]);

  // Debounce search input.
  const searchTimer = useRef<number | null>(null);
  useEffect(() => {
    if (searchTimer.current) window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      if (searchTimer.current) window.clearTimeout(searchTimer.current);
    };
  }, [query, setDebouncedQuery]);

  // Search the dictionary; the Components half filters its own grid.
  useEffect(() => {
    let cancelled = false;
    if (half === "components" || !debouncedQuery.trim()) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);

    (async () => {
      const rows = await dict.search(debouncedQuery);
      if (cancelled) return;
      setSearchResults(rows);
      setSearching(false);
    })();
    return () => {
      cancelled = true;
    };
    // `dict` itself is a fresh object literal each render (the hook
    // doesn't memoize its return); depending on its stable function
    // refs only so this effect doesn't tear down + restart the
    // in-flight search on every render — that caused a "searches
    // forever" hang on a real user.
  }, [debouncedQuery, half, dict.search, setSearching]);

  // Pre-hydrate saved words so the shelf renders without per-card flicker.
  useEffect(() => {
    if (saved.saved.size === 0) return;
    void dict.ensureCached([...saved.saved]);
    // Same stability story as the search effect — depend on the
    // ensureCached function ref only, not the whole dict object.
  }, [saved.saved, dict.ensureCached]);

  // Deep-link via hash on first (cold) load.
  const deepLinkRunRef = useRef(false);
  useEffect(() => {
    if (deepLinkRunRef.current) return;
    deepLinkRunRef.current = true;
    const initial = parseHash();
    if (initial) openFromHash(initial);
  }, [openFromHash]);

  useAutoImport({ saved, authLoading: auth.loading });

  const shareMyWords = () => {
    if (saved.savedList.length === 0) {
      alert("You haven't saved any words yet — nothing to share.");
      return;
    }
    const words = saved.savedList.map((s) => s.word);
    const label = `${words.length} word${words.length === 1 ? "" : "s"}`;
    void (async () => {
      let url = shareUrl(encodeWords(words));
      const uid = auth.user?.id;
      if (uid) {
        try {
          // Profile link (v110): ONE stable token per account — the
          // recipient resolves it to the LIVE saved set, so a link
          // shared once keeps tracking the profile. Reuse the oldest
          // row; refresh its snapshot for pre-v110 recipients.
          const { data } = await supabase
            .from("user_shares")
            .select("token")
            .eq("user_id", uid)
            .order("created_at", { ascending: true })
            .limit(1);
          let token: string | undefined = data?.[0]?.token;
          if (token) {
            void supabase.from("user_shares").update({ words }).eq("token", token);
          } else {
            token = makeShareToken();
            const { error } = await supabase
              .from("user_shares")
              .insert({ token, user_id: uid, words });
            if (error) token = undefined;
          }
          if (token) url = shareUrl(token);
        } catch {
          /* table missing / offline — keep the inline snapshot link */
        }
      }
      if (typeof navigator !== "undefined" && navigator.share) {
        try {
          await navigator.share({
            title: "My Chinese words",
            text: `My Chinese profile — ${label}. Open the link to import them into your list.`,
            url,
          });
          return;
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") return;
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        alert(
          `Share link copied (${label}). Send it to anyone — opening it adds these words to their saved list.`,
        );
      } catch {
        window.prompt(`Copy this link to share your ${label}:`, url);
      }
    })();
  };

  const openWord = async (word: string) => {
    track("entity_open", { kind: "word", key: word, surface: surfaceRef.current });
    await dict.ensureCached([word]);
    push({ kind: "word", key: word });
  };

  const openChar = (char: string) => {
    track("entity_open", { kind: "char", key: char, surface: surfaceRef.current });
    push({ kind: "char", key: char });
  };

  const openEntity = (key: string) => {
    if ([...key].length > 1) void openWord(key);
    else openChar(key);
  };

  const top = stack[stack.length - 1];

  // Reading a saved item's page counts as a partial repetition
  // (v108): a small capped schedule credit, throttled to once per
  // item per day — browsing is study, just not a full answer. NOT
  // during a review session (v110): exploring the current card would
  // push its due date out and silently drop it from the queue before
  // it was graded.
  useEffect(() => {
    if (reviewLaunched) return;
    if (!top) return;
    if (!saved.saved.has(top.key)) return;
    creditPassiveView(top.key);
  }, [top, saved.saved, creditPassiveView, reviewLaunched]);

  const closeGame = () => {
    setGameOpen(null);
    setReviewGame(null);
    setReviewLaunched(null);
  };
  const play = (game: GameId) => {
    if (game === "newWords") startNewWordsRound();
    else if (game === "sweep") {
      setSweepBatch(shuffle(sweepPool).slice(0, SWEEP_GAME_SIZE));
      setReviewGame("sweep");
      setReviewLaunched({
        ...loadStartSettings(),
        enabledFacets: ["familySweep"],
        sessionSize: null,
      });
    } else setGameOpen(game);
  };
  const openDeck = (deck: WordDeck) => {
    if (deck === "learn") setLearnWords(learnableWords.slice(0, LEARN_WORD_COUNT));
    else if (deck === "sift") setSiftWords(siftableWords);
    else if (deck === "focus") setFocusWords(problemPool.slice(0, FOCUS_POOL));
    else window.location.hash = HASH.cards;
  };

  const sessionOpen = !!(reviewLaunched || learnWords || siftWords || focusWords || gameOpen);
  const covered = page !== tab || sessionOpen || !!top || showSignIn || showBugReport;

  return (
    <AppStateProvider
      saved={{
        saved: saved.saved,
        savedList: saved.savedList,
        learned: saved.learned,
        wrote: saved.wrote,
        review: saved.review,
        getStatus: saved.getStatus,
        setStatus: saved.setStatus,
      }}
      dict={{
        findWord: dict.findWord,
        ensureCached: dict.ensureCached,
        search: dict.search,
        error: dict.error,
      }}
      chars={charsData}
      auth={{
        user: auth.user,
        loading: auth.loading,
        signInWithEmail: auth.signInWithEmail,
        signOut: auth.signOut,
      }}
    >
      <PullToRefresh enabled={!covered} />
      <div {...(covered ? { inert: "" } : {})}>
        {tab === "words" && (
          <WordsPage
            components={phonetics.components ?? []}
            results={searchResults}
            weakness={weakness}
            onOpenWord={(w) => void openWord(w)}
            onOpenChar={openChar}
          />
        )}
        {tab === "practice" && (
          <PracticePage
            nextWord={nextWord}
            facetCounts={facetCounts}
            decksReady={{
              learn: learnableWords.length > 0,
              sift: siftableWords.length > 0,
              focus: problemPool.length > 0,
              flashcards: flashcardWords.length > 0,
            }}
            gamesReady={{
              context: pairsPool.length > 0,
              partners: pairsPool.length > 0,
              chain: chainReady,
              forge: forgeReady,
              pairs: pairsPool.length >= PAIRS_PER_BOARD,
              sweep: sweepPool.length > 0,
              newWords: inferenceWords.length > 0,
            }}
            onJustStart={justStart}
            onStart={setReviewLaunched}
            onOpenDeck={openDeck}
            onPlay={play}
          />
        )}
        {tab === "read" && <ReadPage />}
        <TabBar page={tab} />
      </div>

      {page === "practice" && gameOpen === "forge" && (
        <ForgePage onClose={closeGame} onOpenEntity={openEntity} />
      )}
      {page === "practice" && gameOpen === "chain" && (
        <ChainPage onClose={closeGame} onOpenEntity={openEntity} />
      )}
      {page === "practice" && gameOpen === "pairs" && (
        <PairsPage words={pairsPool} onClose={closeGame} onOpenEntity={openEntity} />
      )}
      {page === "practice" && gameOpen === "context" && (
        <ContextPage words={pairsPool} onClose={closeGame} onOpenEntity={openEntity} />
      )}
      {page === "practice" && gameOpen === "partners" && (
        <PartnersPage words={pairsPool} onClose={closeGame} onOpenEntity={openEntity} />
      )}
      {page === "practice" && focusWords && (
        <FocusPage
          words={focusWords}
          phonetics={phonetics.byChar}
          randomFont={randomFont}
          onCardDone={noteCardDone}
          onAttributeFailure={(c) => attributeFailure(c)}
          onClose={() => setFocusWords(null)}
          onGrade={(key, rating, kind, facet, score) => grade(key, rating, kind, facet, score)}
          onOpenEntity={openEntity}
        />
      )}
      {page === "practice" && siftWords && (
        <SiftPage
          words={siftWords}
          phonetics={phonetics.byChar}
          onClose={() => {
            cancelFlow();
            setSiftWords(null);
          }}
          onComplete={flowQueue.length > 0 ? advanceFlow : undefined}
          onOpenEntity={openEntity}
          onKnow={(w) => {
            // Good on every facet of this word that is due right now —
            // "counts as repeated in all workouts today". Non-due rows
            // are untouched (they weren't in today's workouts anyway).
            // Production is exempt (rebalance stage 2): a recognition
            // self-report can't clear a writing card.
            const now = new Date();
            for (const row of reviewState.cards.values()) {
              if (row.facet === "production") continue;
              if (row.itemKey === w && isDue(row.card, now)) {
                grade(w, "Good", row.itemKind, row.facet);
              }
            }
          }}
          onKeep={(w) => keepInSift(w)}
          onCardDone={noteCardDone}
          onLessonDone={(w) => {
            // Same "introduced" credit Learn mode gives, plus a floor:
            // every still-due row moves to tomorrow — the user just
            // studied the word, re-testing it today measures nothing.
            creditPassiveView(w);
            snoozeItem(w);
          }}
        />
      )}
      {page === "practice" && learnWords && (
        <LearnPage
          words={learnWords}
          phonetics={phonetics.byChar}
          onClose={() => {
            cancelFlow();
            setLearnWords(null);
          }}
          onComplete={flowQueue.length > 0 ? advanceFlow : undefined}
          onOpenEntity={openEntity}
          onIntroduced={(w) => creditPassiveView(w)}
        />
      )}
      {page === "practice" && reviewGame === "newWords" && newWordsRound.over && (
        <GameRoundEnd
          label="New words"
          title={
            newWordsRound.answered > 0
              ? `${newWordsRound.right} of ${newWordsRound.answered} right`
              : "Round done"
          }
          hint={
            inferenceWords.length === 0
              ? "That's every new word your characters can build right now."
              : newWordsRound.right > 0
                ? "The ones you got right won't come back."
                : undefined
          }
          onAgain={inferenceWords.length > 0 ? startNewWordsRound : undefined}
          onClose={closeGame}
        />
      )}
      {page === "practice" &&
        reviewLaunched &&
        !(reviewGame === "newWords" && newWordsRound.over) && (
          <ReviewPage
            key={reviewGame === "newWords" ? `newWords-${newWordsRound.n}` : "review"}
            dueCards={dueCards}
            cards={reviewState.cards}
            inferenceWords={inferenceWords}
            onInferenceResult={(w, gotIt) => {
              markInferenceSeen(w, gotIt);
              recordInference(w, gotIt);
              setNewWordsRound((r) => ({
                ...r,
                right: r.right + (gotIt ? 1 : 0),
                answered: r.answered + 1,
              }));
            }}
            clusters={clusters}
            sweepComponents={sweepBatch}
            onCardDone={noteCardDone}
            phoneticComponents={phonetics.components}
            phoneticComponentsByChar={phonetics.byChar}
            enabledFacets={new Set(reviewLaunched.enabledFacets)}
            randomOrder={reviewLaunched.randomOrder}
            includeSubchars={reviewLaunched.includeSubchars}
            sessionSize={reviewLaunched.sessionSize}
            randomFont={randomFont}
            onGrade={(key, rating, kind, facet, score) => grade(key, rating, kind, facet, score)}
            onGradeCluster={gradeCluster}
            onAttributeFailure={(childKey) => attributeFailure(childKey)}
            onClose={() => {
              if (reviewGame) {
                closeGame();
                return;
              }
              cancelFlow();
              setReviewLaunched(null);
            }}
            onComplete={
              reviewGame === "newWords"
                ? () => {
                    track("game_round_end", {
                      game: "newWords",
                      right: newWordsRound.right,
                      answered: newWordsRound.answered,
                    });
                    setNewWordsRound((r) => ({ ...r, over: true }));
                  }
                : flowQueue.length > 0
                  ? advanceFlow
                  : undefined
            }
            onOpenEntity={openEntity}
          />
        )}

      {page === "stats" && (
        <StatsPage
          userId={auth.user?.id ?? null}
          totalWords={saved.savedList.length}
          learnedCount={saved.learned.size}
          stabilities={saved.savedList.map((e) => weakness.get(e.word) ?? 0)}
          onClose={closePage}
        />
      )}

      {page === "cards" && (
        <FlashcardsPage
          words={flashcardWords}
          onClose={closePage}
          onGrade={(word, rating) => {
            grade(word, rating, "word", "meaningRecognition");
            grade(word, rating, "word", "soundRecognition");
          }}
          onBrowse={(word) => creditPassiveView(word)}
        />
      )}

      {page === "classic" && (
        <ClassicPage
          data={classic.data}
          error={classic.error}
          bookmarkIndex={classicProgress.index}
          onAdvance={classicProgress.advanceTo}
          onOpenChar={openChar}
          onClose={closePage}
        />
      )}

      {page === "dao" && (
        <DaoRoute userId={auth.user?.id ?? null} onOpenChar={openChar} onClose={closePage} />
      )}

      {page === "sentence" && <SentenceStudio userId={auth.user?.id ?? null} onClose={closePage} />}

      {page === "menu" && (
        <MenuPage
          version={APP_VERSION}
          signedIn={!!auth.user}
          typeface={fontById(hanziFont).label}
          onCycleTypeface={() => {
            const next = nextFontId(hanziFont);
            setHanziFont(next);
            saveFontId(next);
          }}
          randomTypeface={randomFont}
          onToggleRandomTypeface={() => setRandomFont((v) => !v)}
          onShare={shareMyWords}
          onReportBug={() => setShowBugReport(true)}
          onSignIn={() => setShowSignIn(true)}
          onSignOut={() => void auth.signOut()}
          onClose={closePage}
        />
      )}

      {showSignIn && (
        <SignInModal
          onClose={() => setShowSignIn(false)}
          onSignIn={(email) => auth.signInWithEmail(email)}
          onVerifyCode={(email, code) => auth.verifyEmailCode(email, code)}
        />
      )}

      {showBugReport && (
        <BugReportModal
          userId={auth.user?.id ?? null}
          context={buildBugContext({
            hash: window.location.hash,
            top: top ?? null,
            version: APP_VERSION,
          })}
          onClose={() => setShowBugReport(false)}
        />
      )}

      {top && (
        <EntityPage
          itemKey={top.key}
          phonetics={phonetics.byChar}
          onBack={pop}
          onClose={stack.length > 1 ? close : undefined}
          onOpenWord={(w) => void openWord(w)}
          onOpenChar={openChar}
        />
      )}

      {dict.error && <div className="error-banner">Dictionary error: {dict.error}</div>}
    </AppStateProvider>
  );
}
