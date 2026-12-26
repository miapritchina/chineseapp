# Working with this repo

This is the working agreement between the owner and Claude Code on
this project. It covers **what the project is**, **how to navigate
it**, **how to work in it** (development + documentation rules), and
**how to communicate** while doing so.

For deeper context:
- Architecture, data flow, drill contracts: [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md)
- Specific decisions and rationales: [`docs/decisions/INDEX.md`](docs/decisions/INDEX.md)
- Design system reference: [`docs/design-system/INDEX.md`](docs/design-system/INDEX.md)
- Product specs: [`docs/product/INDEX.md`](docs/product/INDEX.md)

---

## 1. What the project is

One Chinese-character learning web app, deployed to GitHub Pages at
https://miapritchina.github.io/chineseapp/. Mobile-first; iPhone Safari in
3–7 minute sessions. Installable PWA (v96) — see ARCHITECTURE.md →
"PWA / offline".

**One React surface, three tabs** (v174): **Words** (search, saved words,
components), **Practice** (SRS drills, Flashcards, Learn, Sift, Focus,
games) and **Read** (三字经, 道德经, Sentence Studio). A word, character or
component opens the same page, with its tree inside. Design rules:
characters first, no boxes, no counters outside Stats
([ADR-0024](docs/decisions/0024-characters-first-design.md)).

### Data persistence policy (do not weaken)

**Supabase is the source of truth for every piece of user data** —
saved words, statuses, FSRS state, sentences (composer
draft + saved sentences). `localStorage` is permitted **only as an
offline read-cache**, never authoritative. Public derivable data
(dictionary rows, `data-chars.json`, stroke data, the per-day new-card
counter) may stay cached locally.

**Every new user-data feature ships with a Supabase table + RLS + sync
from day one.** Do not merge a feature whose state lives only in
`localStorage`. Migrations are additive only — see [ADR-0001](docs/decisions/0001-supabase-source-of-truth.md)
and [ADR-0005](docs/decisions/0005-additive-migrations-and-shape-fallback.md).

---

## 2. File structure

```
/
├── README.md                        Public-facing readme
├── CLAUDE.md                        This file
├── docs/                            All other documentation — see docs/INDEX.md
│   ├── architecture/ARCHITECTURE.md How the app is shaped
│   ├── decisions/                   ADRs — one decision per file
│   ├── design-system/               Design rules: principles, colour, type, building blocks
│   ├── product/                     Drill specs; earlier redesign and QA notes
│   └── archive/                     Historical one-shot prompts
├── index.html                       Vite root entry, drives <App />
├── .storybook/                      Storybook config + fixture providers
├── src/
│   ├── main.tsx                     Mounts the app; catches a failed render
│   ├── App.tsx                      Wires the hooks to the pages
│   ├── styles.css                   Authoritative for all tokens that ship
│   ├── fonts.css                    @font-face for the character and text fonts
│   ├── components/
│   │   ├── TabBar                   Words / Practice / Read
│   │   ├── WordsPage                Tab: search + the Words and Components halves
│   │   ├── SearchBar / ResultsList  Search field and its results
│   │   ├── SavedShelf               Grid of saved words, sort orders
│   │   ├── ComponentTable           Grid of components (all / mine), component search
│   │   ├── PracticePage             Tab: Just start, one drill, word decks, games, session settings
│   │   ├── ReadPage                 Tab: the three readers
│   │   ├── MenuPage / StatsPage     Menu; words, strength and review history (#/stats)
│   │   ├── Entity                   Any character or word with its pinyin; used everywhere
│   │   ├── EntityPage               One page for a word, character or component
│   │   ├── WordHero / MadeOf / WordConnections  Its parts: meanings, the tree, other words
│   │   ├── WordList / SentenceLine  Small rows with arrows; a sentence set large
│   │   ├── StatusButton             Star: save / learned
│   │   ├── PracticeSession          The drill, lesson or game open over Practice
│   │   ├── ReviewPage               A review session: each card with its drill
│   │   ├── BlameCharacters          "Which character threw you?" after a missed word
│   │   ├── CombinedRecognitionCard, ReverseRecognitionCard, ClozeCharCard, ClusterRecallCard, ProductionCard  Graded drills
│   │   ├── WordInferenceCard / WordBuildCard / FamilySweepCard  New words and Sweep games
│   │   ├── DisambiguationCard       Leech-cluster side-by-side compare
│   │   ├── FlashcardsPage           Low-pressure flip deck (#/cards) — SRS-ordered, optional grade
│   │   ├── SiftPage                 Tinder-style triage over the due backlog
│   │   ├── LearnPage / LearnCard    Lessons that teach instead of test
│   │   ├── FocusPage                Lesson + test rounds for problem words
│   │   ├── ForgePage / PairsPage / ChainPage  Games: forge, memory match, 接龙 (ungraded)
│   │   ├── ContextPage              Game: recall a saved word inside a real sentence (ungraded)
│   │   ├── PartnersPage             Game: pick the verb that goes with a noun — 打/接 + 电话 (ungraded)
│   │   ├── GameRoundEnd             Score + "Another round" after a short game round
│   │   ├── ClassicPage / ClassicRoute  三字经 reader
│   │   ├── DaoPage / DaoRoute       Hatcher's Laozi made interactive (#/dao): meanings, translation, footnotes, marks
│   │   ├── SentenceStudio           Build-a-sentence composer + word bank
│   │   ├── PullToRefresh            Long pull-down on Words → check for a new build + reload
│   │   ├── CrashScreen              Shown when a page fails to draw
│   │   ├── SignInModal / BugReportModal  Email one-time code; bug report form
│   │   └── ui/                      DrillShell, PageHeader, GradeButtons, Gloss, SelectWord, Icon…
│   ├── state/                       contexts.tsx (cloud data providers), uiStore.ts (page, search, half)
│   ├── hooks/                       Cloud-first hooks; see ARCHITECTURE.md "Cloud-first + local cache pattern"
│   │   ├── useCloudMap              A synced list: device copy, Supabase, retries (ADR-0025)
│   │   ├── useDictionary            Word lookups and search; saved words kept on the device
│   │   ├── useChars                 Fetches public/data-chars.json
│   │   ├── useSaved                 Statuses: Supabase + local cache
│   │   ├── useReview                Review cards: grading, cascade, sync
│   │   ├── usePracticeMaterial      What every drill, deck and game draws from
│   │   ├── usePracticeSession       Which session is open, "Just start" stages
│   │   ├── useNavigation            Page, tab, stacked word pages, Back
│   │   ├── useWordSearch            Debounced search behind the Words field
│   │   ├── useTypeface / useSiftKept / useUsageTracking  Display font; Sift's "not today"; analytics
│   │   ├── usePhoneticComponents    Fetches public/phonetic-components.json
│   │   ├── useWordsWith             Dictionary words containing a character
│   │   ├── useDaodejing / …Marks / …Book  道德经 text; finished lines → user_daodejing_lines; private PDF text → user_daodejing_book
│   │   ├── useSentenceBank          Lazy-fetches public/sentences.json (module-cached)
│   │   ├── useSentenceDraft         Composer draft → user_sentence_draft
│   │   ├── useSavedSentences        Saved sentences → user_sentences
│   │   ├── useModalStack            history.pushState integration for entity pages
│   │   └── useAuth                  supabase.auth wrapper
│   └── lib/
│       ├── types.ts                 Word, Char, Component, Role, Status…
│       ├── routes.ts                Page ↔ URL hash, and where Back leads
│       ├── hanzi.ts                 Character sizes in layout units, fitting words and sentences
│       ├── pinyin.ts                Tone-stripping, cutting a reading into syllables
│       ├── gloss.ts                 Cross-references and dictionary markup made readable
│       ├── fonts.ts                 Typeface choice
│       ├── pos.ts                   Word-type heuristic
│       ├── speech.ts                Audio: recordings, then the device voice
│       ├── tree.ts                  "Made of" tree: building, layout, long notes
│       ├── explore.ts               Component index; what a character page links to
│       ├── componentSearch.mjs+.d.ts Recursive-closure search + freq map
│       ├── confusionClusters.mjs+.d.ts Hand-curated leech clusters
│       ├── fsrs.ts                  ts-fsrs wrapper + cascade math
│       ├── reviewCards.ts           Which cards a word needs, how they merge
│       ├── reviewQueue.ts           Which cards a session shows, in which order
│       ├── practice.ts              Weak, due and problem words from the cards
│       ├── cloudRows.ts / cloudMerge.ts  Paged reads, batched writes; three-way merge
│       ├── cacheOwner.ts            Which account the device copy belongs to
│       ├── wordStore.ts             Dictionary rows of saved words, on the device
│       ├── strokes.ts               hanzi-writer, loaded on demand
│       ├── reviewSettings.ts        Session size, drills in Just start, shuffle, sound
│       ├── flow.ts                  "Just start" stage planner (review → learn)
│       ├── sift.ts                  Sift triage pool (due words, strongest first)
│       ├── flashcards.ts            Flashcards deck (due first, then weakest not-due filler)
│       ├── sentences.ts             Sentence bank index + Context round picker (known-word coverage)
│       ├── partners.ts              Partners round: gap finder, rival/filler options, noun priority
│       ├── daodejing.ts             道德经 view model, occurrences, progress, resume chapter
│       ├── learn.ts                 Learn-mode material picker
│       ├── share.ts / shareWords.ts  profile share links (?share=token → live saved set)
│       ├── analytics.ts             PostHog (personal project) usage events + activeSurface (ADR-0019/0020)
│       └── supabase.ts              Client + wakeUp ping
├── public/
│   ├── data-chars.json              ~10k chars + components + etymology
│   ├── phonetic-components.json     Top-250 productive sound components
│   ├── sanzijing.json               三字经 (1068 chars) + Giles translation
│   ├── daodejing.json               道德经: 81 chapters, pinyin, Mathews numbers; no English (ADR-0023)
│   ├── sentences.json               Sentence bank: ~42k Tatoeba sentences cut into words + partner-word pairs (ADR-0021)
│   ├── fonts/                       Self-hosted fonts and their licences
│   ├── favicon.svg                  中 glyph (drawn as shapes)
│   └── pwa-*.png, apple-touch-icon.png, maskable-icon-*.png
├── scripts/
│   ├── extract-chinese.mjs          chinese-lexicon → public/data*.json
│   ├── extract-phonetic-components.mjs Ranks sound components, dumps JSON
│   ├── build-sentence-bank.mjs      Tatoeba → public/sentences.json (rules in sentence-rules.mjs)
│   ├── build-daodejing.mjs          scripts/daodejing/*.txt → public/daodejing.json
│   ├── import-laozi.mjs             One-off: Laozi PDF → owner's private row, via the "Import Laozi" workflow (ADR-0023)
│   ├── seed-supabase.mjs            Bulk-loads ~91k words via service role
│   └── test-*.mjs                   Fourteen headless test files (npm test)
├── supabase/
│   └── migrations/                  Idempotent additive migrations
├── package.json                     react, ts-fsrs, supabase-js, hanzi-writer, lz-string
├── vite.config.ts                   base path + vite-plugin-pwa (manifest, SW, caches)
├── tsconfig.json
└── .github/workflows/pages.yml      build job (all branches) + deploy job (claude/main)
```

---

## 3. Development rules

These are hard rules. Bend them only after asking.

### Tests

- **`npm test` must pass before every commit.** Headless, under a minute.
- **`npm test` must pass before any PR is opened or updated.**
- **All tests should always pass on main.** If they don't, fix
  before doing anything else.
- **Add or update tests when you change behavior.** New seed rule,
  new drill, new persisted field, schedule change — write the test
  alongside.

### Git + PR flow

- Branch off `claude/main`. Current working branch is set by the
  harness.
- **Pull `origin/claude/main` before opening a PR.** Rebase locally
  rather than letting GitHub merge unless told otherwise.
- **Never push to `main` directly.** Never force-push to it.
- Don't use `--no-verify`, `--no-gpg-sign`, or amend a pushed commit
  unless explicitly asked.
- **Deploy on completion** (standing instruction since v118): when a
  feature is built, tested, browser-verified, and documented, deploy
  it without waiting to be asked — open/merge the PR to
  `claude/main`, watch the Pages run, and confirm the new `chinese
  vNN` label is live. Proposals and open design questions still wait
  for the owner; finished work does not.
- **Never idle on finished work waiting for permission to ship.**
  Standing consent: opening a PR to `claude/main` and merging it is
  pre-approved for any task whose code is done, tested (`npm test`
  green) and documented. Don't end a turn with "want me to open the
  PR?" — open it, merge it, then report what shipped. Ship it even if
  a device check is still outstanding; call the unverified bit out in
  the reply instead of holding the deploy for it. This consent does
  not extend to `main` (never pushed to directly), to force-pushes,
  or to anything the owner has framed as a proposal.

### Review documentation before pushing

Before every push to a branch that has an open PR (or before merging
to main):

1. **Re-read the docs you touched.** Skim them as if you'd never seen
   the change — do the words still describe what the code does?
2. **Scan adjacent docs.** If you changed feature X, check whether
   ARCHITECTURE.md, the relevant ADR, or CLAUDE.md still match.
3. **Verify TODO.md / BUGS.md / CHANGELOG.md reflect the change.**
   Remove fixed items, add new ones noticed in passing, write the
   changelog entry under `[Unreleased]`.
4. **State the result.** In the reply: "Docs reviewed — X updated, Y
   still accurate, Z needs follow-up." Don't push silently.

### Trackers — keep them current

Three living files at repo root document state, not history:

- **[`CHANGELOG.md`](CHANGELOG.md)** — Keep a Changelog format.
  Append to `[Unreleased]` in the same commit as the change. On
  merge to main, the version bump finalizes `[Unreleased]` into
  `[vNN]` and starts a fresh `[Unreleased]` section.
- **[`TODO.md`](TODO.md)** — P0 / P1 / P2 / P3 / Deferred. Tasks
  move between priorities only when external priority changes. On
  completion, the task is **removed** and added to CHANGELOG.md in
  the same commit.
- **[`BUGS.md`](BUGS.md)** — Open / Fixed / Withdrawn. `BUG-NNN` IDs
  are immutable. Fixed bugs move to the Fixed table; the bug detail
  stays under "Details" for searchability.

**Update them in the same commit as the work.** Bug fixed → move row
to Fixed, remove detail (or trim), add CHANGELOG entry — all one
commit.

**Suggest entries proactively.** Notice a new bug while doing other
work → add it to BUGS.md (lowest severity that fits, owner re-prioritizes
later). Notice a TODO worth tracking → propose it in TODO.md. Don't
hoard observations for "later."

### Version bump (`chinese vNN`)

Every push to `main` (or merge to it) bumps the `chinese vNN` version
label, `APP_VERSION` in `App.tsx`, so the owner can
verify from their phone which build is live. This is **every push**,
even backend-only or doc-touching ones. The label shows at the bottom
of the menu page.

If a PR collects multiple commits, the version bump happens once on
the commit that lands.

### Migrations

- Idempotent + additive only. Never drop, never rename. See [ADR-0005](docs/decisions/0005-additive-migrations-and-shape-fallback.md).
- Front-end queries widest shape first, falls back on `column not
  found`.
- Migrations apply themselves: the **Setup Supabase** workflow
  auto-runs on any merge to `claude/main` touching
  `supabase/migrations/**`. After merging a migration PR, verify that
  run succeeded (dispatch it manually if it didn't fire) — never ask
  the owner to run it.

### Code style

- TypeScript everywhere in `src/`. Plain `.mjs` for tests + the
  `componentSearch` / `confusionClusters` libs that tests import
  directly.
- Match existing patterns. The hooks all follow the cloud-first +
  local cache shape — clone it for new ones (ARCHITECTURE.md → "Cloud-
  first + local cache pattern").
- Default to **no comments**. Add a comment only if the WHY is
  non-obvious — a hidden constraint, a subtle invariant, a workaround
  for a specific bug. Don't explain what well-named code already says.
- Don't add features, refactors, or abstractions beyond what the task
  requires. No premature error handling, no fallbacks for impossible
  states, no feature flags unless asked.

---

## 4. Documentation rules

### Sync rule (the one that matters most)

**When you touch a feature, check whether its docs are still accurate
in the same change.** If they are, say so. If they aren't, flag it —
either fix it in the same commit (small drift) or call it out
explicitly for a follow-up (large drift).

Specifically:

- Architecture change → update [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md).
- New significant decision → add an ADR in [`docs/decisions/`](docs/decisions/INDEX.md).
- Token, shared component or design rule changed → update
  [`docs/design-system/`](docs/design-system/INDEX.md) in the same commit.
- New persisted state → update the data table in
  [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md).

### ADRs

Numbered, immutable, one decision per file. Format:

```markdown
# ADR-NNNN — Short imperative title

**Status:** Proposed | Accepted | Superseded by ADR-XXXX · **Date:** YYYY-MM-DD

## Context
## Decision
## Consequences
```

Keep them short. If a decision needs more than a screen, split it.

### Don't create files unsolicited

Don't add planning notes, intermediate decision docs, or scratch
files. Work from conversation context. If a doc is genuinely needed
(an ADR for the change you just made, a section in ARCHITECTURE.md),
write it; otherwise skip.

---

## 5. Communication rules

**The owner cares about UI and logic more than implementation
details.** Frame everything that way.

### Before building

- **Understand the why.** When asked to build something, restate the
  goal in your own words (one line) and propose alternatives or
  improvements before implementing. "You want X to do Y — could also
  do it via Z, which would also fix W. Recommend X for [reason]."
- **Ask before large refactors.** Anything beyond a single-file
  surgical change: propose the plan and pause for sign-off.
- **Propose options, not just plans.** When there's a real tradeoff,
  give 2–3 options with the pros/cons each.
- **Stage big refactors.** If a refactor needs more than a few
  commits, propose a stage list. If a new request would disrupt a
  big task in flight, **propose continuing the big task in a new
  chat** so flow isn't lost.

### While building

- Lead with what changed and why; skip narration of small code
  decisions. Don't tell the owner "I'm updating the CSS class" —
  that's noise. Tell them what *behavior* changed.
- **Flag stale docs proactively.** When you touch feature X, scan
  the relevant doc and either update it in the same commit or call
  out the drift in your reply.
- **Don't over-explain successful commands.** Owner reads the PR
  diff; one or two sentences is enough.

### Tone

- Terse, direct, no narration of internal deliberation.
- Use Github-flavored markdown for structure, sparingly.
- When proposing options: use `AskUserQuestion` so the owner can pick
  inline.
- Confirm before risky actions: destructive operations (rm, reset
  --hard, force push, drop column), actions visible to others (PR
  comments, pushes), actions affecting shared infra.

### What NOT to do

- Don't write multi-paragraph docstrings or comment blocks for
  obvious code.
- Don't say "Based on your feedback…" or "Per your request…" —
  just do the thing.
- Don't add summaries describing what well-named identifiers already
  show.
- Don't ship backwards-compat shims, `_unused` renames, or "removed"
  comments. If something's unused, delete it.

---

## 6. Quick reference

| Need | Where |
|---|---|
| How the app is shaped | [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md) |
| Why a specific call was made | [`docs/decisions/INDEX.md`](docs/decisions/INDEX.md) |
| Add a new drill type | ARCHITECTURE.md → "Patterns to reuse" |
| Add a new persisted field | ARCHITECTURE.md → "Patterns to reuse" |
| Design rules, colour, type, building blocks | [`docs/design-system/DESIGN-SYSTEM.md`](docs/design-system/DESIGN-SYSTEM.md) |
| Living component docs (autodocs + token gallery) | `npm run storybook` (deployed at `/chineseapp/storybook/`) |
| Outstanding bugs | [`BUGS.md`](BUGS.md) |
| Read/triage in-app user bug reports | [`docs/architecture/bug-report-triage.md`](docs/architecture/bug-report-triage.md) |
| Active TODO list | [`TODO.md`](TODO.md) |
| Release history | [`CHANGELOG.md`](CHANGELOG.md) |
| Visual card-type catalog | [`docs/product/card-type-catalog.html`](docs/product/card-type-catalog.html) (open in a browser) |
| Run tests | `npm test` |
| Dev server | `npm run dev` |
| What's the current version | `App.tsx` → `APP_VERSION` |
| Migration policy | [ADR-0005](docs/decisions/0005-additive-migrations-and-shape-fallback.md) |
| User-data persistence policy | [ADR-0001](docs/decisions/0001-supabase-source-of-truth.md) |
