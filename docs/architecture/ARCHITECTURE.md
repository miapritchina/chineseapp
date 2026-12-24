# Architecture

How the Chinese-character learning app is shaped: what's running, how
data flows, how the UI is composed. Specific *decisions* live as ADRs
in [`../decisions/`](../decisions/INDEX.md) — this doc links to them
for the **why**.

For developer workflow (commit style, version bumps, test rules), see
`CLAUDE.md` at the repo root.

---

## What ships

**One Chinese-character learning web app**, deployed as static files
to GitHub Pages with one Supabase project behind it — a single React
surface under `/chineseapp/` (search, save, decomposition tree, SRS
review, Explore, Classic, Dao, Sentence Studio; Storybook rides along at
`/storybook/`).

One React surface since v109: the Explore page
(`src/components/ExplorePage.tsx`, spec in
[explore-page.md](../product/explore-page.md)) replaced the static
Cytoscape `network/` + `components/` graph pages and the Phonetics
list — focus-stack browsing with a breadcrumb trail and saved-set
connection badges.

## Constraints that shape everything

- **iPhone Safari**, used in short sessions (3–7 min, multiple per day).
- **No dev tools.** A blank screen is a blocker; diagnostic overlays
  live directly on the page (`src/main.tsx` ErrorBoundary + the inline
  error script in `index.html`).
- **iOS Safari + `<foreignObject>` + `position: absolute`** has a
  long-standing rendering bug. Use flex layouts inside foreignObject.
- **Safari ITP** evicts `localStorage` after 7 days idle — the reason
  Supabase is in this stack at all. See [ADR-0001](../decisions/0001-supabase-source-of-truth.md).
- **Touch ergonomics.** Tap targets ≥ 44 px. Tap-anywhere-to-advance
  on drills, see [ADR-0007](../decisions/0007-tap-anywhere-to-advance.md).

---

## Data layer

### Sources of truth

| Source | What lives there | When it ships |
|---|---|---|
| `public/data-chars.json` | ~10k chars + components + etymology | Static; built via `extract-chinese.mjs` |
| `public/phonetic-components.json` | Top-250 productive sound components | Static; built via `extract-phonetic-components.mjs` |
| `public/sanzijing.json` | 三字经 standard edition (178 numbered couplets) + Giles 1900 translation + modern interpretation | Static; curated from Wikisource/ctext (v100–v101) |
| `public/daodejing.json` | 道德经 ([ADR-0023](../decisions/0023-dao-book-private-import.md)): 81 chapters of the Wang Bi text in 594 lines, pinyin and simplified forms for its characters, and the Mathews number → character table the PDF import needs. No English | Static; built via `build-daodejing.mjs` from `scripts/daodejing/*.txt`; loaded by `useDaodejing` when the page opens, with a `?v=` to bump when its shape changes (the service worker serves the old copy first) |
| `public/mnemonic-seeds.json` | 655 story mnemonics for the HSK 3.0 level 1–3 chars — the MAKE IT STICK starter ([ADR-0018](../decisions/0018-pregenerated-mnemonic-seeds.md)); user edits live in `user_mnemonics` | Static; hand-written (v155), loaded by `useMnemonicSeeds` |
| `public/sentences.json` | Sentence bank (v168, [ADR-0021](../decisions/0021-static-tatoeba-sentence-bank.md)): ~42k Tatoeba sentences (CC BY 2.0 FR) with English, each cut into words — `[tatoeba id, space-separated tokens, English]`. ≤8 easiest sentences per word. Also carries `pairs` (v169): 221 nouns with their partner verbs — `[noun, filler verbs, [[verb, meaning group, sentence indexes], …]]` | Static; built via `build-sentence-bank.mjs` (rules in `sentence-rules.mjs`); lazy-loaded by `useSentenceBank` on first use, never at app start |
| Supabase `words` table | ~91k words: pinyin, defs, HSK, rank | Static seed via `seed-supabase.mjs`; queried at runtime |
| Supabase `user_saves`, `user_fsrs_state`, `user_mnemonics`, `user_sentences`, `user_sentence_draft` | User-private state — **the source of truth** | Live; `localStorage` is an offline read-cache only |
| Supabase `user_review_log` | Append-only grade log (v99) — raw material for future FSRS parameter optimization. Since v104 also records `wordInference` outcomes (prev_card null), and `useWordInference` reads them back so correctly answered inference words stay retired (and misses rest 14 days) across devices. Auto-graded drills also store their raw 0–1 `score` (additive column, migration 0014; null for self-graded rows) | Live; insert from `useReview`, select from `useWordInference` |
| Supabase `user_classic_progress` | Furthest-read 三字经 couplet (v101) — scroll-tracked bookmark, max(local, remote) merge | Live; `useClassicProgress` |
| Supabase `user_daodejing_lines` | Finished lines on the 道德经 page (v170), keyed `<chapter>.<line>` (`1.2`, or `1.b` with the book imported); an unmark is a `done = false` row, newer wins | Live; `useDaodejingMarks` |
| Supabase `user_daodejing_book` | The user's private copy of Hatcher's *Laozi* text (v171): word meanings, translation, footnotes, extracted on the device from the PDF they pick (`lib/pdfItems.ts` → `lib/hatcher.ts`). One JSONB row per user; never in the repo | Live; `useDaodejingBook` |
| Supabase `user_shares` | Profile share tokens (v110): one stable 12-char token per account; `get_profile_words(token)` resolves to the owner's LIVE saved set (SECURITY DEFINER), so a `?share=` link imports the profile as it is at click time. `words` column = courtesy snapshot for pre-v110 clients (`get_shared_words`) | Live; share flow in `App.tsx`, import in `useAutoImport` |
| Supabase `bug_reports` | In-app bug reports: free-text `note` + auto-captured `context` JSONB (page, active word/char, version, viewport, UA, timestamp — `lib/bugReport.ts`). Client INSERT-only (anon **and** authenticated — the one anon-writable user table; SELECT owner-only). A GitHub Action (`bug-reports-to-issues.yml`) bridges each row to a **GitHub issue labeled `bug-report`** — the readable/triageable copy — stamping `github_issue`/`synced_at` for idempotency. Triage runbook: [bug-report-triage.md](bug-report-triage.md) | Live; `useBugReport` + `BugReportModal` write; sync → issues |

The split is deliberate — see [ADR-0009](../decisions/0009-chars-static-words-in-db.md).
The user-data policy is [ADR-0001](../decisions/0001-supabase-source-of-truth.md).

### Cloud-first + local cache pattern

Every persisted user-state hook follows the same shape:

1. `useFoo` hook owns a `Map<key, value>` in React state.
2. On first paint, hydrate from `localStorage` so there's no flash.
3. `reconcile()`: read remote → DB wins on conflict; merge into state;
   refresh the `localStorage` cache; upload any local-only entries.
   Called on sign-in **and** on tab focus (`visibilitychange` /
   `window.focus`), throttled ~20 s by a `lastReconcileAtRef`.
4. Each mutation writes to React state, refreshes the cache, and
   writes through to Supabase fire-and-forget.
5. Network/migration errors are downgraded to warnings — the app keeps
   working off the cache, then reconciles on the next successful pull.

Files: `useSaved.ts`, `useReview.ts`, `useMnemonics.ts`,
`useSentenceDraft.ts`, `useSavedSentences.ts` all follow this. New
persisted state should clone it and ship a DB table from day one — see
[ADR-0001](../decisions/0001-supabase-source-of-truth.md).

### Migration discipline

Idempotent and additive-only. See [ADR-0005](../decisions/0005-additive-migrations-and-shape-fallback.md).
The front-end queries the **widest shape first** and falls back on
`column not found` — a Supabase migration can lag the deployment by
hours and the app degrades silently rather than 500ing.

---

## Status model

Two tiers per saved item since v99 ([ADR-0011](../decisions/0011-two-tier-status-model.md)):

| Tier | Column | Surfaces in review |
|---|---|---|
| ★ Saved | (row presence) | all word drills |
| 🎓 Learned | `learned_at` | same |

Legacy `wrote_at` / `review_at` columns remain (additive policy) and
map on read: wrote → Learned, review → Saved. The production (trace)
drill now seeds for every saved single character instead of the
retired ✒ Wrote tier. Column-shape history: [ADR-0003](../decisions/0003-four-status-tier-model.md) (superseded).

---

## SRS layer

### Scheduler

`ts-fsrs` FSRS-6 at retention 0.9, with one non-default knob:
`enable_short_term: false`. See [ADR-0002](../decisions/0002-fsrs-short-term-steps-disabled.md).

### Item kind × facet

Each scheduled "thing" is a tuple `(item_kind, item_key, facet)`. Three
kinds, seven scheduled facets (plus one session-only drill):

| Kind | Facet | Surface | Seed rule |
|---|---|---|---|
| word | `meaningRecognition` | combined recognition card | every saved word |
| word | `soundRecognition` | combined recognition card (same surface) | every saved word |
| word | `reverseRecognition` | gloss → pick the hanzi (v98) | every saved word |
| word | `clozeChar` | masked-char pick (v98) | saved words with ≥2 chars |
| component | `familySweep` | spot-the-component grid — since v137 an UNGRADED game: synthetic session rows over a random sample of ALL usable components, no FSRS state (rows retired) | 12 random components dealt fresh per game launch (v142) |
| char | `production` | Hanzi Writer trace quiz | every saved single character (v99; was ✒ Wrote tier) |

`wordInference` (v98, drill 1 in [recognition-drills.md](../product/recognition-drills.md))
has no FSRS row: unsaved words built from known chars — a correct
answer cascade-credits the constituent char cards. A game, not review
(v137): excluded from due counts. Pool comes from the
`discover_words` RPC (v166, migration 0018): every real 2–4 character
word buildable from the user's WHOLE character set, minus a skip list
the client sends (saved, retired, resting words) — so each fetch is a
window of the 300 most common words not yet met, and retiring words
moves the window deeper. Fallbacks per ADR-0005: the v138
`words_from_chars` RPC (top-500 two-character words), then a client
pair-probe over recent chars. Played in rounds of 15 (`GameRoundEnd`
shows the score and offers another round); fresh×old combinations
first. Each word
randomly renders as guess-the-meaning OR build-the-word
(`WordBuildCard`: translation shown, assemble the hanzi from a tray
of its characters + decoys). Since v160 a
correctly answered word is retired for good and a missed one rests for
14 days before it may rotate back: recorded immediately in localStorage
(`chinese.inferenceSeen`, read-cache) and logged to `user_review_log`
under the `wordInference` facet (rating Good/Again), which signed-in
devices read back — Good rows all-time, any rating within the
cooldown — so the memory follows the account. Word-kind
facets beyond meaning/sound sort after meaning/sound in the due queue
(there is no daily cap since v102).

`clusterRecall` (v107) is the second synthetic facet: one card per
cluster of related saved words (`buildClusters` in drillGen, computed
in App), no FSRS row of its own. Since the exercise-system rebalance
the single group grade is gone: the card collects which members were
missed (✗ chip per revealed word) and `useReview.gradeCluster` grades
each member individually — missed → Again, recalled → Good — touching
only meaning/sound rows that are **due now**, with cascade credit
deduped to once per component across the whole cluster
(`planClusterGrades` in drillGen). It replaced the standalone Cluster
recall page/button.

**Auto-graded drills score, they don't rate** (rebalance stage 3):
reverse, cloze, family sweep and production report a 0–1 performance
score (`familySweepScore`, `productionScore` in drillGen — sweep is
hits/(members+wrongTaps), production is 1−wrongStrokes/strokeCount);
`scoreToRating` in `lib/fsrs.ts` is the single boundary mapping it to
an FSRS rating (1 → Good, ≥0.75 → Hard, else Again — never Easy:
hint-rich formats aren't recall-strength evidence). A wrong pick on
the two multiple-choice drills grades Hard instead of Again once the
card has lapses ≥ 2, so 25%-guess-floor mis-taps stop feeding leech
detection. The raw score is logged to `user_review_log.score`
(additive column, migration 0014; self-graded rows leave it null).
The cloze card hides the word's gloss until after the pick — with it
visible the drill collapsed into reverse recognition.

### When a drill speaks (v154)

One rule decides the timing everywhere, and every surface honours the
**Sound** toggle (`autoSpeak`, never bare `speak`, which is reserved
for an explicit 🔊 tap):

- **The character is the stimulus → audio arrives with it.** Flashcards,
  Sift, Learn lessons, Family sweep, the new-words card (its answer is a
  meaning, so the sound gives nothing away), Disambiguation, and the
  Context game — which speaks the marked word only: Youdao has no
  recording for most whole sentences, so the sentence is an explicit
  🔊 tap that usually lands on the device voice.
- **The sound is the answer being graded → audio waits for the reveal.**
  The combined recognition card (its Sound row grades exactly this
  recall) and cluster recall.
- **The character is one of the options → audio waits for the pick,**
  or naming it early would name the answer: reverse recognition, cloze,
  word-build, the Forge / Pairs / Chain games, and Partners — which
  speaks the phrase (verb + noun) and, when Youdao has no recording of
  it, the verb alone (`speak`'s `alt`) before any device voice.
- The write drill is the one place that speaks *without* a character on
  screen — it reads the prompt aloud so you know what to draw.

Every one of these surfaces warms its upcoming audio through
`prefetchSpeech` (v153–v154), so the sound is local by the time it's
needed — see the PWA section.

`recognition` is a legacy facet name from pre-v66 cards; the load path
renames them to `meaningRecognition` in memory. `phoneticTap`,
`componentSound` (dropped v85, scrubbed v95) and `familyTransfer`
(dropped v107 — owner saw no value) are retired facets — legacy rows
are ignored on load and scrubbed locally.

The combined recognition card asks for TWO grades on one reveal —
Meaning and Sound rows, each applied to its own FSRS row; a swipe
applies one rating to both (v105,
[ADR-0013](../decisions/0013-split-meaning-sound-grades-on-one-card.md),
which supersedes v102's single blended grade). Char-kind items that
only had a meaning row get the sound sibling seeded on first grade.
The two-dispatch same-tick write is what forced
[ADR-0008](../decisions/0008-functional-setstate-for-concurrent-grade.md)
(since superseded in v95 by a ref-mirrored map — `cardsRef` in
`useReview` — so both same-tick grades also reach the Supabase upsert).

### Cascade

Good/Easy on a word damp-credits every constituent char. Again does
not cascade. See [ADR-0004](../decisions/0004-cascade-credit-on-good-not-again.md).
The loop closed upward in v136 ([ADR-0016](../decisions/0016-character-word-attention-loop.md)):
failure attribution is multi-select and covers Reverse (cloze
attributes its masked char automatically); characters with ≥3 lapses
and <7d stability are **problem characters** — they join the Focus
pool (graded on their char-kind rows) and words containing them lead
the session queue's interleave groups; and a brand-new word whose
every character already has ≥7d stability seeds with one damped
cascade credit (`knownPartsStability`) instead of due-now.
Credit bookkeeping (rebalance stage 4): `applyCascadeCredit` stamps
`last_review` (so the sync merge's recency tie-break keeps the
credited row instead of reverting it to a stale remote copy) but
preserves `state`/`learning_steps`/`reps`/`lapses` — a never-reviewed
card stays New and its first real grade schedules as a first review.

The same damped-credit math powers the **passive-view credit**
(v108): opening a saved item's EntitySheet applies
`applyCascadeCredit` to its own meaning/sound rows, capped at 2 days
(`PASSIVE_CAP_DAYS`), no rep recorded, throttled to once per item per
day (`chinese.passiveCredit` localStorage log). Browsing counts a
little; it never replaces answering. Suppressed while a review
session is active (v110) — drills open sheets for tapped glyphs, and
crediting the current card would push it out of the due queue before
it was graded. Learn mode (`LearnPage`, material from `lib/learn.ts`)
reuses the same credit as its "introduced" marker: a finished lesson
card nudges the word's schedule without recording a rep.

Sift mode (v113, `SiftPage` + `lib/sift.ts`) is grading, not credit:
a right-swipe applies a real Good to every facet of the word that is
due at that moment — except `production` (rebalance stage 2): a
recognition self-report can't clear a writing card. A left-swipe ("I
don't know this") opens the word's lesson inline — the same `LearnCard`
Learn mode uses (extracted v125; since v128 its breakdown cards
unfold their components in place, recursively, and the hero has a
whole-word ⤢ tree button; since v130 it is the merged study surface,
absorbing the sheet's status star, POS chip, per-char related-word
columns, mnemonic section, and explore link — `Entity` and the lesson
lines also resolve "variant of X" glosses to X's real meaning via
`useResolvedDefs`/`resolveCrossRefs`). Finishing the lesson counts as
having just seen the word (v126): the passive-view credit plus
`snoozeItem` — a schedule-only floor (`snoozeCard` in `lib/fsrs.ts`)
that moves every still-due row to tomorrow without touching stability,
reps, or state — so the word isn't re-tested minutes after being
studied. Left-swipes live in a day-stamped localStorage
list (`chinese.siftKept`) — per-day ephemeral, the same local-only
carve-out as the old daily new-card counter.

Focus mode (v127, `lib/focus.ts` + `FocusPage`, [ADR-0015](../decisions/0015-focus-mode-same-session-repetition.md))
is attention for **problem words** — total reps ≥ 8 across a word's
FSRS rows, still lapsing (≥ 4 lapses or ≥ 30% lapse rate), stability
under 7 days — ranked worst-first. A session takes the top 5:
every word's lesson (`LearnCard`), then a practice re-test (reverse,
no FSRS write), then a graded test (cloze for multi-char, reverse for
single-char) — rounds interleaved so repetitions are spaced within
the session. Only the graded test writes (via the percent path); a
failed one ends with a mnemonic nudge that opens the word's sheet.

Flashcards (v144, `FlashcardsPage` + `lib/flashcards.ts`, `#/cards`)
is the low-pressure counterpart to the graded workout: flip a card to
see pinyin + meaning, no obligation to answer. Unlike the graded
drills, audio auto-plays on the *front* of each card (v151) when Sound
is on in the review settings — there's no answer to give away, and
hearing the word with the hanzi is the point. The deck is
spaced-repetition ordered — everything due now (weakest first, min
recognition stability), then the weakest not-yet-due words as filler,
dropping the well-mastered (stability ≥ `FLASHCARD_MASTERED_STABILITY_DAYS`)
so browsing never degrades into the boring known words. It adds no new
persisted state: an optional per-card rating grades the word's
`meaningRecognition` + `soundRecognition` rows through the normal
`grade` path (cascade and all), and advancing without rating applies
the same passive-view credit as opening a sheet.

"Just start" (v114, `lib/flow.ts`) chains surfaces from one tap:
review with the saved settings → a 2-word Learn lesson. Sift was
dropped from the chain in v123 (owner call: Sift is standalone triage
for sifting out too-simple words, not a workout stage — it keeps its
own launch button). App holds the remaining-stage queue; each page
takes an optional `onComplete` (wired only while a next stage exists)
that fires when its deck drains. Backing out of a stage clears the
queue.

### Queue + leech interleaving

No daily cap since v102 ([ADR-0012](../decisions/0012-no-daily-cap-repeat-until-correct.md)) —
everything due surfaces. Since v162 nothing announces the backlog
([ADR-0019](../decisions/0019-measure-usage-before-reorganizing.md)):
the v137 daily goal, the hamburger due badge and the launcher's due /
problem-word counts are gone — the app complements Hello Chinese, which
owns the streak. Due numbers live only on the Stats page. The fun facets (wordInference,
familySweep) live with the games since v141 — on the home page's
`GamesBar` since v161 (moved off the launch screen; a game opens on
`#/review` and closing it returns home). Tapping one starts a
single-facet session (like Chain/Forge/Pairs); they are no longer drill toggles, are excluded from the "due"
arithmetic. **Context** (v168) is the sentence game: a round of 8 saved
words (due first), each marked inside a sentence from the bank —
recall the meaning, tap to reveal the gloss, per-word pinyin and the
English, then "Missed it" / "Had it". `lib/sentences.ts` picks the
sentence whose other words the user knows best (`makeKnown`: saved, or
spelled entirely from characters of saved words), shorter on ties, at
random among the top three; two-word sentences are a last resort.
Ungraded like the other games — no FSRS writes, no persisted state.
**Partners** (v169) is the coupled-words game on the same file: a bank
sentence with the verb missing next to a marked noun, the English as
the prompt, four candidates. `minePairs` (build time,
`scripts/sentence-rules.mjs`) keeps verb+noun pairs that recur (≥3)
and are specific to the noun (PMI ≥ 3.5), counts a fused dictionary
word (打电话) only if the pair is also seen apart, drops the noun's own
measure word, and shows a verb only in sentences free of the noun's
other partners. `lib/partners.ts` deals the round: saved nouns first
(and the noun inside a saved verb+noun word), then nouns readable from
known characters; wrong answers are the noun's other partners — never
one sharing a dictionary definition with the answer (说 / 讲) — topped
up with filler verbs never seen with that noun. Sentence pinyin in
both games goes through `tokenPinyin`, which patches the citation
reading of common one-character words (了 → le). Since v106 the default session order is an
activity **interleave**, not a grouped run: `interleaveByActivity`
(drillGen) round-robins across drill groups (meaning/sound unified),
most-overdue first within each group, the neediest group leading each
cycle; `wordInference` rotates last (synthetic dueAt). The Shuffle
toggle replaces this with a full random order. Cards graded Again
leave the session and come back tomorrow — FSRS schedules an Again
exactly 24 h out ([ADR-0014](../decisions/0014-no-same-day-retry.md);
the v102 repeat-until-correct rule is retired). Session
size is chosen on the launch screen (v143: a slider, 5 → 100 in
steps of 5 with a final "All" stop; default 25, persisted — replaced
the v110 10 / 25 / 50 / All pills) — a frozen first-N set UI-side, so the
session genuinely ends; scheduling is untouched since every card
grades individually. Exiting a session returns to the launch screen,
not the home page. `lapses ≥ 6` items with cluster
entries still get side-by-side disambig ([ADR-0006](../decisions/0006-daily-cap-and-leech-interleave.md), leech half).

---

## Surface architecture

```
                        ┌────────────────┐
URL hash routing  ───▶  │   App.tsx      │
                        └───────┬────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
   Home view              Modal stack             Full-screen pages
   ─────────              ────────────            ─────────────────
   GamesBar               EntitySheet             ReviewLaunch
   SavedShelf
   SearchBar              ├ DecompositionTree     ReviewPage
   ResultsList            │  └ NodeCard           ├ CombinedRecognitionCard
   ComponentTable         ├ NodeCard              ├ FamilyTransferCard
                          └ (stroke + mnemonic)   ├ ProductionCard
                                                  └ DisambiguationCard
                                                  PhoneticsPage
                                                  ClassicPage
                                                  DaoPage
                                                  SentenceStudio
                                                  ClusterRecall
```

### Routing

Two patterns coexist:

- **Modal stack** (`useModalStack`) pushes hash entries like
  `#/w/<word>` or `#/c/<char>` and integrates with `history.pushState`
  so the OS back button pops a layer. A stack entry is
  `{ kind: "word"|"char", key, view?: "sheet"|"tree" }` — `view`
  defaults to `"sheet"` (EntitySheet); `"tree"` renders the full d3
  `TreeModal`.
  Closing rewinds those entries, so the URL names only what is open.
- **Top-level pages** (`#/review`, `#/cards`, `#/explore`, `#/classic`,
  `#/dao`, `#/sentence`, `#/stats`): a plain `hashchange` listener in
  `App.tsx` toggles a flag. No modal-stack involvement.

The combined recognition card has a launch screen (`ReviewLaunch`)
between `#/review` and the actual review session — `App.tsx` holds
the launched flag locally.

### Usage analytics (v162–163)

`lib/analytics.ts` lazy-loads posthog-js once a user is signed in
(personal PostHog project, US cloud; identified by Supabase user id,
never email — [ADR-0019](../decisions/0019-measure-usage-before-reorganizing.md),
[ADR-0020](../decisions/0020-posthog-full-free-feature-set.md)). Since
one hash (`#/review`) hosts many modes and games, `activeSurface`
derives the real surface (`review`, `learn`, `game:chain`, …) from App
state; App registers it as the `surface` super property and emits
`surface_view`/`surface_leave`. Named events: `app_open`, `card_done`,
`search`, `entity_open`, `word_status` (from `useSaved.setStatus`).
Autocapture, hash `$pageview`s, heatmaps, rage/dead clicks, exceptions,
web vitals, replay and surveys come from the SDK config. Nothing is
read back — analytics never drives app state.

### Drill component contract

See [ADR-0007](../decisions/0007-tap-anywhere-to-advance.md) for the
authoritative contract. Summary:

- Mounted with `key={rid(current)}` so React unmounts cleanly between
  queue items.
- Owns its own pick state; receives `onGrade(rating)` from the parent.
- Skip lives in the page header (`PageHeader onSkip`, v105 — moved out
  of the thumb zone), not inside the card.
- No timers. Tap-anywhere-to-advance after answering.

---

## Patterns to reuse

### Adding a new drill type

1. Define a new facet string in `Facet` (`src/hooks/useReview.ts`).
2. Add a seed rule to `expectedCards` (the `useMemo` returning the set
   of `(kind, key, facet)` tuples that should have cards).
3. Add the facet to the auto-facet drop list so removed items clean up.
4. Write a `<FooCard>` component in `src/components/`. Follow the
   drill contract.
5. Add a routing branch in `ReviewPage.tsx` keyed on
   `current.facet === "foo"`.
6. Add an option in `ReviewLaunch`'s `ALL_FACET_OPTIONS`.
7. Add the seeding rule to `scripts/test-review-seeding.mjs`'s
   re-implementation of `expectedCards`. Cover positive + negative
   cases.

### Adding a new persisted user-state field

1. Migration `00NN_<topic>.sql`: `ADD COLUMN IF NOT EXISTS` (see
   [ADR-0005](../decisions/0005-additive-migrations-and-shape-fallback.md)).
2. Update the hook's load path to ask for the wide shape first with a
   narrow-shape fallback (`/relation .* does not exist/i` or
   `/column .*foo.*/i`).
3. Sync writes are fire-and-forget; treat "column not found" errors
   as benign.
4. Re-run the Setup Supabase workflow with the PAT after deploy so the
   migration applies.
5. **Don't auto-merge** PRs that include a migration. Add a "re-run
   Setup Supabase" note to the PR body.

### Adding a new test

Tests are headless ES modules under `scripts/`. To avoid pulling in a
TypeScript transpiler, when a function lives in `.ts` the test
re-implements the body and keeps it in sync. Production code that's
test-coupled gets a comment naming the test file.

For functions that are plain JS today (`componentSearch.mjs`,
`confusionClusters.mjs`), import directly.

---

## PWA / offline (v96)

The app installs and runs offline from one service worker
(`vite-plugin-pwa` / Workbox, `registerType: autoUpdate`, scope
`/chineseapp/`).

- **Precache** — the Vite app shell only (~600 KB: hashed JS/CSS,
  index.html, icons). New deploys activate immediately
  (`skipWaiting` + `clientsClaim`), so the `chinese vNN` label stays
  trustworthy after one reload.
- **Runtime caches** — `data-chars.json` + `phonetic-components.json`
  (StaleWhileRevalidate; ~3 MB, refreshed behind the response), and
  `sentences.json` (~3.6 MB) under the same rule once the Context game
  has been opened;
  `cdn.jsdelivr.net`
  (CacheFirst 30 days — hanzi-writer + per-char stroke data);
  `dict.youdao.com` (CacheFirst 180 days — per-word TTS MP3s, v106:
  primary review audio, device Web Speech is the offline fallback —
  see `src/lib/speech.ts`). A cold MP3 costs a round-trip to a
  China-hosted host — audible as a lag before an auto-played word — so
  `prefetchSpeech()` warms this cache ahead of the surfaces that
  auto-play (v153: the first Flashcards cards from `App`, then a
  rolling lookahead as the deck advances) and `index.html`
  preconnects to the host. The endpoint sends no CORS headers, so the
  responses are opaque: they can be cached and played, never read.
- **Picking up a new build (v167)** — the installed app has no browser
  chrome, so `PullToRefresh` (home screen only) turns a long pull-down
  into `refreshApp()` (`lib/pullRefresh.ts`): `registration.update()`,
  wait for the new worker to activate, then reload.
- **Not cached** — everything Supabase. User data stays cloud-first
  ([ADR-0001](../decisions/0001-supabase-source-of-truth.md)); offline
  reads come from the hooks' own localStorage mirrors, not the SW.
- The SPA navigate-fallback is denylisted for `/storybook/` so the SW
  never shadows those real files with index.html. Icons are the 中
  glyph drawn as SVG shapes (`public/favicon.svg` + generated PNGs).

---

## Performance notes

- `dueCards` is a `useMemo` over the `cards` Map plus today's
  introduced set. Hot path; the daily cap is implemented here.
- The recognition-pair dedup pre-computes a Set of meaning keys once,
  then walks the queue linearly. O(n) — was O(n²) before v76.
- The decomposition tree's `usageOf` is memoized as a single pass over
  the saved set. O(saved.size) at memo time, O(1) per node.
- The SavedShelf sort pre-computes `pinyin/strokes/hsk/rank` keys once
  per (savedList, strokeCounts) change, then sorts with O(1) Map
  lookups. v76 — pre-v76 sortList recomputed keys per comparison,
  O(n log n × m).

---

## Things to avoid

- `position: absolute` inside `<foreignObject>` on iOS Safari.
- Render-phase `setState` calls (use `useEffect` keyed on the
  triggering dependency).
- Closing over `useState` values in `useCallback` and then calling the
  callback multiple times synchronously. Use the functional setState
  form — [ADR-0008](../decisions/0008-functional-setstate-for-concurrent-grade.md).
- A migration that drops or renames columns. Always additive — [ADR-0005](../decisions/0005-additive-migrations-and-shape-fallback.md).
- Auto-advance timers in drills — [ADR-0007](../decisions/0007-tap-anywhere-to-advance.md).
- Stopping event propagation on every button without considering the
  tap-anywhere advance path.

---

## Open work / explicitly deferred

- **Cross-device deletion propagation** — the cloud-first rework is
  done (all five user-data hooks reconcile on sign-in + focus). The
  one remaining hole: deletions on another device don't propagate to a
  device that still has the item cached. Needs a tombstone column or a
  wholesale "replace local with remote on re-sync" pass. Low priority
  for a single-user app.
- **FSRS optimizer** — train custom params from the review log. Wait
  until ~1000 reviews. Use `@open-spaced-repetition/binding`.
- **Reading-tap incidental review** — tap a char in a reading view to
  apply a soft Again. Needs a reading surface first.
- **Multi-char production drill** — chain Hanzi Writer quizzes across
  all chars of a saved word at ✒ Wrote tier.
- **Tone-colored pinyin** — explicitly cut from the original brief.
- **Stats dashboard** — v66 separates sound + meaning into distinct
  FSRS Cards; the data is there, no UI yet shows the percentages
  side-by-side.
