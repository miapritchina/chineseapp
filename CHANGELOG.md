# Changelog

All notable changes to this project are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/). Version tags
correspond to the `chinese vNN` label shown at the bottom of the
hamburger menu — bumped on every push to main.

Categories: **Added** · **Changed** · **Fixed** · **Deprecated** · **Removed** · **Security**

---

## [Unreleased]

## [v176] — 2026-12-30

### Changed
- Pinyin is grey in drills, games and lessons. Elsewhere it stays red.
- Fill the gap: after a right answer the filled-in character is green, like
  the option you picked. After a wrong one it stays gold.
- Recognition card: the translation sits under the word and its pinyin. The
  Sound and Meaning grades are named and sit together at the bottom.
- Reverse and Partner words: when an answer is longer than one character, the
  answers stand in one column, so two words no longer read as one.

## [v175] — 2026-12-26

Review of the whole app for safety, stability, speed and code quality (owner
request). No screen looks different.

### Fixed
- **Progress and saved words sync reliably
  ([ADR-0025](docs/decisions/0025-three-way-sync.md)).** "Learned" marks
  reach your account. Accounts with more than about 250 words sync
  completely. A new device no longer risks overwriting your progress.
  Answers given offline are sent later. A word removed on one device stays
  removed on the others. (BUG-26 to BUG-30)
- After "Easily confused", each look-alike is asked once, right after the
  character you missed, and the session ends. (BUG-31)
- An error in the background no longer covers the app, and a page that
  fails offers "Start again". (BUG-32) A cut-off word link no longer stops
  the app from starting. (BUG-33)
- The "Dictionary error" banner goes away once the dictionary answers.
- Stats says when your history couldn't be loaded instead of showing zero.

### Changed
- **Faster:** typing in search no longer redraws your whole word list, a
  word page opens without waiting for the network, and nothing from another
  site blocks the start.
- Saved words show their pinyin and meaning offline.
- 三字经 loads when you open it, so it works offline after the first visit.
- Practice code is split into small tested parts: `App.tsx` went from 999
  lines to 260, `ReviewPage.tsx` from 813 to 369.

### Removed
- Unused code, the d3 library and an outdated browser script.

### Security
- Bug reports have a size limit and can't mark themselves as handled. Their
  text is quoted safely in the public GitHub issue, without your account id.
- A failed Setup Supabase run no longer prints API keys to its log, and
  workflows hold only the rights they need.
- Analytics stops when you sign out, and session replay hides the email
  field.
- Shared links and imports accept only Chinese words.
- Updated libraries: no known vulnerabilities in what ships to the phone.

## [v174] — 2026-12-25

### Changed
- **A new design for every screen (owner request,
  [ADR-0024](docs/decisions/0024-characters-first-design.md)):** characters
  fill the screen, each with red pinyin above it. Outlines, cards, badges
  and progress counters are gone. Characters are drawn in one brush-like
  typeface, LXGW WenKai, unless you picked another in the menu.
- **Three tabs, Words, Practice and Read,** replace the menu drawer and the
  row of games on the home screen.
- **Words and Explore are one place.** Words has two halves: your words,
  and the components characters are built from (all, or only those in your
  words). Links to Explore open the Components half.
- **One page for a word, character or component:** its type and every
  meaning, then "Made of", the whole tree drawn in place, then other words
  that share it. A component's page lists the characters built with it.
- **Practice:** the next word is the way in. Drills, word decks and games
  each show what they ask for. Session size, shuffle, sound and the drills
  used by "Just start" are behind the card count.
- **The same three answers everywhere:** Forgot, Knew it, Confident.
- **三字经** shows one modern translation per couplet and no longer marks
  the characters you know. **道德经** keeps all its text in the new layout.
- **Build a sentence** is a page under Read. The sentence stays in view
  while you add words, and you can filter or search your words.

### Removed
- **"Make it stick" stories** on word pages. Notes you wrote stay in your
  account. The 655 starter stories are no longer shipped.
- The separate tree view, and the counters outside Stats.

### Fixed
- Characters on the Dao page no longer use Taiwan forms in simplified text.

## Before v174

### Added
- **道德经 · Dao De Jing page (v170, rebuilt v171, owner request):**
  Bradford Hatcher's word-by-word *Laozi* PDF as an interactive page
  (`#/dao`), all 81 chapters. Each line shows its characters with pinyin,
  his meaning for each character in that exact spot, his translation and
  his footnote. The chapter ends with a compact repeat, each Chinese line
  over the same translation. Tap a character to open it, or see the other
  lines it appears in; 简/繁 switches the script.
- **The book's text, imported once (v173, owner request):** the PDF is
  under copyright, so its text is not in the app or the repo. A one-off
  job puts it in the owner's account (`user_daodejing_book`, migration
  0020), and it then works offline. The upload and PDF reader that v171
  had on the page are gone.
- **Finished lines (v170, owner request):** mark a line as finished at
  its end. The chapter grid shows progress and the page reopens at the
  chapter you're on. Saved to your account (`user_daodejing_lines`,
  migration 0019).
- **Partners game (v169, owner's idea — "coupled words"):** a new tile
  on the home row for words that go together, like 打电话 / 接电话 /
  回电话. You see a real sentence in English and in Chinese with one
  word missing next to a noun you know; pick the word that completes
  it. The wrong choices are the noun's other partners, so the round
  trains telling them apart. After the pick the sentence fills in with
  pinyin, the phrase is spoken, and the noun's other partners are
  listed. Nouns you saved come first, then nouns you can read from
  characters you know. Nothing is graded.
- **Partner-word data (v169):** 221 everyday nouns with the verbs that
  go with them, found by counting which verb–noun pairs recur in the
  sentence corpus (the dictionary has almost none of these phrases).
- **Context game (v168, owner's idea):** a new tile on the home row. A
  round shows 8 of your saved words (due ones first), each marked inside
  a real sentence chosen to use words you already know. Recall what the
  word means there, tap to see its meaning, the pinyin over every word
  and the English, then mark "Missed it" or "Had it". Tap any word in
  the revealed sentence to open it. Nothing is graded; the round ends
  with your score and the words you missed.
- **Sentence bank (v168):** ~42,000 real Chinese sentences with English
  from Tatoeba, each cut into words — the material behind Context and
  the coming coupled-words exercise
  ([ADR-0021](docs/decisions/0021-static-tatoeba-sentence-bank.md)).
- **Pull down to update (v167, owner request):** on the home screen, a
  long pull-down checks for a new app version and reloads onto it — the
  installed app had no way to reload. A short pull does nothing; a pill
  shows "Keep pulling" → "Release to update".

### Changed
- **One colour rule for questions and answers (v172, owner request):**
  gold marks what is being asked (the marked word in Context and
  Partners, blanks, the link character in Chain, the word a comparison is
  about), red is the accent and a wrong answer, green is the right
  answer. A right answer you missed was blue in some drills; it is now a
  dashed green outline everywhere.
- **Context: particles read as they sound (v169):** the pinyin over
  one-character words like 了, 的, 着, 还 now shows their usual
  in-sentence reading (le, de, zhe, hái) instead of the dictionary's
  citation reading.
- **New words: the whole pool, in short rounds (v166, owner request):**
  the game now draws from every 2–4 character word your characters can
  build (it used to see only the 500 most common two-character words,
  150 per session, many already saved). Words you've saved or retired
  are skipped on the server, so new ones keep surfacing. A round is 15
  words and ends with your score and an "Another round" button.

### Fixed
- **A closed word sheet stays closed (v172):** closing the sheet with ✕,
  a swipe or a tap outside left the word in the address, so a reload
  opened it again. Closing now returns the address to where you were.
- **Dao page crash after updating (v172):** the first visit after v171
  combined the new page with the previous version's saved text and
  failed with "undefined is not an object".
- **Family sweep starts again (v165, [BUG-22](BUGS.md)):** the game
  has opened to "All caught up" since v137; it now plays its 12-round
  sweep.
- **No stray character cards in games (v165, [BUG-21](BUGS.md)):**
  with "Include word characters" on, New words and Sweep were padded
  with plain character-recognition cards (New words read "1 / 154"
  instead of 150).
- **App blanked by "window error / undefined" (v164, [BUG-20](BUGS.md)):**
  a blocked or failed third-party script (PostHog's helpers, when a
  content blocker refuses them) no longer covers the app with the
  error screen. Real crashes still show it.

### Added
- **PostHog fully on (v163):** analytics now report to your personal
  PostHog project (US) with everything the free tier offers — page
  views per screen, autocaptured taps, rage/dead clicks, heatmaps,
  error tracking, web vitals, session replay with console logs, and
  in-app surveys. Every event is tagged with the screen/mode you were
  in and the app version ([ADR-0020](docs/decisions/0020-posthog-full-free-feature-set.md)).
- **Usage analytics (v162):** PostHog events + session replay for
  signed-in sessions (which screens, modes and games you open, how long,
  cards done, searches, saves) — ~3 weeks of real data to compare with
  how you *think* you use the app before the big reorganization
  ([ADR-0019](docs/decisions/0019-measure-usage-before-reorganizing.md)).

### Removed
- **Backlog pressure (v162, owner request):** the due-count badge in the
  menu, the "x / 30 today" daily goal, and the due / problem-word counts
  on the Review screen's Sift and Focus buttons. Due numbers now live
  only on the Stats page.

### Changed
- **Games live on the home page (v161, owner request):** a Games row
  (New words, Chain, Forge, Pairs, Sweep) sits above your saved words,
  and closing a game brings you back home. The Review screen no longer
  lists them.
- **Chain: bigger tray + three lives (v161, owner request):** 15
  characters to build from (was 9), drawn from up to four valid words
  plus decoys. A wrong tile now costs one of three lives (♥♥♥ in the
  header) and resets the word you were building, instead of ending the
  chain right away.
- **New words never repeats a word you got right (v160, owner
  request):** a correct answer retires that word from the game for
  good (synced to your account), so each round is about discovering
  new words, not drilling old ones. Missed words still come back after
  a 14-day rest. Previously every answered word returned after 14 days.
- **Forge tiles show pinyin (v159, owner request):** every loose
  character in the Forge tray carries its pinyin under the hanzi, so
  you can sound a pair out before smushing it.
- **Chain runs last longer (v158, owner request):** when the word you
  built adds several new characters, the next link is the one with the
  most of your words left to play; when none of the new characters
  leads anywhere, the chain falls back to the previous link instead
  of ending.
- **Chain links on the new character (v157, owner request):** after
  you build a word around the link, the next link is the character
  you *added*, not the word's last character — 学生 → 先生 now asks for
  a word with 先 instead of 生 again. With several new characters
  (中 → 中国人) the last one that still has a continuation is used.
- **Chain (接龙) accepts the link character anywhere (v156, owner
  request):** the next word no longer has to *start* with the
  previous word's last character — any of your unused words that
  contains it counts (学生 → 先生 → 生日). The link character is now an
  accented tile in the tray and you build the whole word; decoys are
  characters that appear in no word containing the link. Words with a
  repeated character (谢谢) now get one tile per occurrence.

### Added
- **Story mnemonics for every HSK 1–3 character (owner request):**
  `public/mnemonic-seeds.json` ships 655 hand-written mnemonics — a
  short visual scene built from each character's components, with a
  pronunciation cue only where a sound component genuinely matches
  (e.g. 想 "相 (an eye 目 inspecting a tree 木) sits on your heart 心 —
  the heart inspecting images is thinking. 相 xiāng lends the sound.").
  Character set is the official HSK 3.0 levels 1–3, which brackets the
  HelloChinese v2 course band. The "💡 MAKE IT STICK" section now
  prefers the seed over the old formulaic starter and is **re-mounted
  in the EntitySheet** (it had been Learn-lesson-only since v99); user
  edits still override and sync via `user_mnemonics` as before. See
  [ADR-0018](docs/decisions/0018-pregenerated-mnemonic-seeds.md).

### Changed
- **Audio timing is consistent across every drill (v154, owner
  request):** an audit of every surface that shows a character turned up
  three that were out of step. The **new-words** card now speaks with
  its prompt (the answer there is a meaning, so the sound gives nothing
  away) instead of after the pick; the **disambiguation** compare view
  speaks its focus character, where it used to be silent even though
  half of what makes a pair confusable is the sound; and **cluster
  recall** now reveals through `autoSpeak` rather than `speak`, so the
  Sound toggle actually mutes it. The recognition card deliberately
  keeps its audio on the reveal — its Sound row grades that exact
  recall. Audio warm-up (v153) extended to the review queue, Sift and
  Learn, so a reveal never waits on the network either. The rule is now
  written down in ARCHITECTURE.md and pinned by
  `src/components/drill-audio.test.tsx`.
- **CI: branches stop cancelling each other (v154):** with the build job
  now running everywhere (v152), the workflow's single global `pages`
  concurrency group meant a push to any branch killed another branch's
  in-flight build. The group is per-ref now — a new push still
  supersedes its own branch's run — and the deploy job carries its own
  global group so real deploys stay serialized and are never cancelled
  halfway.
- **Flashcard audio starts without the wait (v153, owner report):** the
  word's MP3 was only requested when its card appeared, so the first
  sound arrived about a second late — a round-trip to the China-hosted
  TTS host. Audio is now fetched ahead of being needed: `App` warms the
  first three cards of the deck while you're still on the home screen,
  and the deck keeps five cards' audio warm as it advances, so a flip
  never waits on the network. `index.html` also preconnects to
  `dict.youdao.com`, which removes the DNS + TLS handshake from the
  very first play. New `prefetchSpeech()` in `src/lib/speech.ts`; the
  warm store is the service worker's existing `tts-audio` cache.
- **CI checks mean something on a branch now (v152):** the Pages
  workflow declared the `github-pages` environment on its only job, and
  that environment is restricted to `claude/main` — so every feature
  branch failed the gate in about a second, before building anything,
  and every PR carried a red ✗ that had to be ignored. Split in two: a
  `build` job that runs on all branches (install → `npm test` → Vite
  build → Storybook build), and a `deploy` job that carries the
  environment and runs only on `claude/main`. A red check on a branch is
  now a real failure, and the test suite runs in CI rather than only in
  the pre-commit hook.
- **Flashcards speak on the front (v151, owner request):** a flashcard
  now plays its audio the moment the card appears, not on flip — so you
  hear the word while you're looking at the hanzi. Honours the same
  Sound toggle in the review settings as every other drill; the 🔊
  replay button on the back is unchanged. Flip no longer re-speaks.
- **Calmer drills — no more flickering hints, no jumping hero (v150,
  owner request):** removed the transient "tap to reveal / tap anywhere
  to continue →" instructions that appeared and vanished on every reveal
  across *all* exercises — the constant motion was distracting. In their
  place every drill now has a small `?` in the header that opens a
  per-exercise instructions popover, shown only when asked for. And the
  fix that landed for Flashcards in v149 is now app-wide: every drill
  surface is top-anchored, so the character (or prompt) stays put and the
  answer grows *downward* into the space below instead of shoving the
  hero up on reveal. New `DrillHelp` component + `src/lib/drillHelp.ts`;
  `PageHeader` / `DrillShell` gained a `help` prop.
- **Flashcards feel lighter (v149, from in-app report #118):** the deck
  is now tap-anywhere — one tap flips the card, the next tap advances;
  the explicit **Next →** button is gone. The optional Forgot / Knew it
  rating is ghosted (pale, no red/green) so it doesn't shout on a
  low-pressure deck. And the character no longer jumps upward when the
  meaning is revealed — the hero is anchored near the top and the answer
  grows downward. First bug fixed through the new in-app → GitHub-issue
  report pipeline.

### Added
- **In-app bug reports (v145):** a one-field report form — type what
  went wrong, tap Send, done. Each report auto-captures the surface
  you're on (page / active word or char), the build version, viewport,
  device UA, and timestamp, so no screenshot is needed. Reports land in
  a new Supabase `bug_reports` table (RLS: anon + signed-in may insert,
  owner-only read); surfaced as GitHub issues (see below). New:
  `lib/bugReport.ts`, `hooks/useBugReport.ts`,
  `components/BugReportModal.tsx`, migration `0016_bug_reports.sql`.
- **Flashcards (v144):** a low-pressure flip deck for just *looking* at
  saved words — no graded-workout pressure. Tap to flip (hanzi → pinyin
  + meaning + audio); rating is optional. The deck is spaced-repetition
  ordered so it leads with what's worth seeing: everything due now
  (weakest first), then the weakest not-yet-due words as filler, and the
  well-mastered ones are dropped — fixing the "it kept showing me words
  I already know" complaint that killed plain flashcards. Reachable from
  the hamburger menu (`#/cards`). Reuses existing FSRS state — an
  optional rating grades the recognition rows, a plain Next gives the
  small passive-view credit — so no new persisted data. See
  `lib/flashcards.ts`, `FlashcardsPage`.
- **Bug reports now become GitHub issues (v148):** the in-app 🐞 button
  wrote reports to a Supabase table nobody could read from a session —
  useless for triage. New pipeline: the app still INSERTs to
  `bug_reports` (all a public client can reach securely), then a GitHub
  Action (`bug-reports-to-issues.yml` → `scripts/sync-bug-reports.mjs`)
  pulls new rows via the existing `supabaseapi` Management PAT and files
  one **GitHub issue labeled `bug-report`** per report, with the note +
  full capture context in the body. Idempotent — each row is stamped
  `github_issue`/`synced_at` (migration `0017`) so nothing double-files.
  Runs every 30 min and on demand. Reports are now readable and
  triageable as issues (`fixes #N` closes the loop). One-time setup:
  enable Issues in repo Settings. Runbook + triage flow:
  [`docs/architecture/bug-report-triage.md`](docs/architecture/bug-report-triage.md).

### Fixed
- **Bug button did nothing on drills and sheets (v147):** the report
  modal (`.popup-root`, z-index 50) opened *behind* the full-screen
  drill/page layer (60) and the entity sheet (70), so tapping the bug
  icon on exactly the surfaces it was added for looked like a no-op.
  Raised the modal to z-index 90 so it stacks above both.

### Changed
- **Bug report is always one tap away (v146):** the report entry point
  moved out of the hamburger menu — which is covered or replaced on
  drills, sheets, and full-screen pages — to a small bug icon (SVG, not
  an emoji) pinned to the top-right of every surface's bar. Added via
  the shared `PageHeader` (covers all drills/games and the Explore /
  Classic / Stats pages), the home top bar, and the entity sheet + tree
  modal headers. New `BugReportButton` self-wires through the UI store
  so any surface can drop it in without prop-drilling.
- **Review launch declutters (v143):** session size is now a slider
  (5 → 100 in steps of 5, then an "All" stop) that the app remembers,
  replacing the 10 / 25 / 50 / All pills. The three set-and-forget
  settings (Shuffle order, Speak answers, Include word characters)
  moved behind a collapsed **Options** disclosure so the main screen
  stays to Just start → Drill types → size → Games → actions. The
  standalone **Learn** button is now a fixed 30-word lesson, no longer
  tied to the session-size slider.
- **Family sweep deals a real hand (v142):** the game was still using
  its old side-dish portion — 4 random components picked once per app
  load, so every session replayed the same 4. Each launch now deals a
  fresh random 12 from the whole usable pool.
- **New words and Family sweep are game cards now (v141):** they left
  the drill-toggle list and sit in the Games section next to Forge /
  Pairs / Chain — tap the card to play a session of just that game.
  Stored settings that had only the fun toggles enabled (which made
  Start read "All caught up" while word reviews were actually due)
  are scrubbed, so Recognition comes back as the default drill.

### Fixed
- **Sift stopped advertising phantom words (v140):** after a big sift
  session, Sift still showed hundreds of "due words" while Start
  honestly said 0 — those words' only due rows were character-kind
  (mostly Write, which a right-swipe deliberately leaves alone), so
  sifting them again would change nothing. Sift now counts only
  word-level due rows. And a genuinely clear day reads "All caught up
  for today ✓" (plus a ✓ on the goal counter) instead of the
  confusing "Start review · 0 cards".
- **Stats history was stuck at 1000 reviews (v139):** the review-log
  query silently hit PostgREST's 1000-row response cap and, being
  unordered, returned the OLDEST rows of the window — heavy weeks
  rendered as one giant bar on day one and "0 today". The query now
  pages through newest-first, so the last-14-days chart is honest.

### Changed
- **No more counts on the launch screen (v139):** the per-drill due
  chips and the "50 of 802 cards" denominator are gone — the header's
  "N / 30 today" is the only number left. The full breakdown moved to
  the Stats page ("Due by drill"), where numbers are welcome.
- **New-words game over your WHOLE character set (v138):** the 60-
  character limit is gone — a new `words_from_chars` database function
  finds every real two-character word buildable from all your
  characters in one query (migration 0015; the old client-side pair
  probe stays as fallback until it deploys). Words that combine a
  freshly learned character with an older one lead the pool — that
  cross-pollination is the point of the game.

### Added
- **Daily goal instead of backlog dread (v137):** the review badge
  now counts down a modest 30-cards-a-day goal (fed by review, Sift
  and Focus) instead of showing the whole 1000+ backlog; the launch
  screen shows "done / goal today". Everything due stays one tap away
  — only the expectation changed, not availability.
- **Build-the-word mode (v137):** New-words cards randomly flip
  between guess-the-meaning and the new build mode — translation
  shown, assemble the hanzi from a tray of its characters plus
  decoys. Clean build credits the characters like a correct guess.

### Changed
- **New words + Family sweep are games now (v137):** both live under
  "Just for fun · ungraded" on the launch screen, don't count as due
  review and don't feed the daily goal. Family sweep stopped grading
  entirely, dropped its FSRS rows, and draws 4 random components per
  session from ALL 250 (it used to cycle the same few saved ones with
  the same words).
- **New-words pool ×3+ (v137):** candidate pairs now come from your
  60 most recent distinct characters (was 36) and the pool holds up
  to 100 discovered words (was 30).
- **Character↔word attention loop (v136,
  [ADR-0016](docs/decisions/0016-character-word-attention-loop.md)):**
  - *Blame the characters:* after missing a multi-character word
    (recognition or Reverse), the "Which characters threw you?" panel
    lets you mark any number of them; Fill-the-gap attributes its
    masked character automatically. Each mark is a real Again on that
    character's own card.
  - *Problem characters in Focus:* characters blamed repeatedly that
    never stabilize join the Focus pool — even when they're not saved
    as words. A Focus session teaches and re-tests them like any
    problem word.
  - *Known-parts head start:* a newly saved word whose every
    character is already strong (≥7 days stability, cascade-earned
    counts) starts a few days out instead of due immediately — words
    of well-known characters need less attention.
  - *Urgent-first ordering:* words containing a problem character
    lead their group in the session queue, so attention lands where
    failure is likeliest.

### Changed
- **"Include word characters" (v135):** the launch toggle that used
  to surface deep cascade components (豕 from 家) now does what its
  name says — each character of your multi-character words joins the
  queue as its own recognition card (你好 → 你 and 好), even before
  it has any review history. Deep components no longer surface as
  cards (they still receive cascade credit quietly).

### Fixed
- **笑 no longer means "variant of 笑" (v134):** CC-CEDICT has two
  entries with the same simplified form (咲 "old variant of 笑" and 笑
  "to laugh"), and the seed pipeline's duplicate rule kept the
  pointer entry, erasing "to laugh" from the dictionary — same story
  for every simplified form shadowed by a variant entry. The dedup
  now prefers the entry with real definitions (`scripts/seed-rules.mjs`,
  regression-tested), and the words table was re-seeded.

### Added
- **Six hanzi fonts + random-font drills (v133):** the Brush toggle
  became a font picker — System, Kai 楷体, FangSong 仿宋, Ming 明體,
  JiXiang Song 吉祥宋, WeiBei 魏碑 (owner-supplied faces, subsetted
  to the app's ~10k characters, self-hosted, downloaded only when
  used and cached offline). A separate "Random font in drills"
  switch renders every drill card in a deterministic-random face so
  recognition stops overfitting one typeface; fonts that can't cover
  a card's characters are skipped automatically.

### Fixed
- **Brush font now actually changes the glyphs on iPhone (v132):**
  iOS ships Kaiti as a "document support only" font that Safari CSS
  cannot see, so the v114 toggle silently did nothing on the phone.
  Turning it on now lazy-loads the LXGW WenKai webfont (sliced —
  only the glyphs on screen download; cached by the service worker
  for offline). Native Kaiti still wins where available (macOS).
- **No more white plate behind the drill hero (v132):** the
  recognition card's focal character sits directly on the page
  background like every other big glyph; the dark-mode ink pin that
  white tile required (BUG-13) is gone with it.

### Changed
- **Grade buttons say what you mean (v131):** Again/Good/Easy →
  "Didn't know" / "Know" / "Confident" — the buttons describe your
  relationship with the word; the FSRS rating names stay the data
  vocabulary underneath.
- **Color semantics enforced (v131):** red only for errors, green
  only for correct answers; selecting before submitting (family
  sweep tiles, forge pieces) is a neutral ink outline instead of the
  red accent.
- **Lesson page absorbs the bottom sheet (v130):** lesson, sheet, and
  tree were three surfaces saying the same thing. The lesson page now
  carries the sheet's elements — status star, part-of-speech chip,
  related words grouped per character, the editable mnemonic
  ("make it stick"), and "Explore from here" — so a lesson is the one
  full study page (the tree stays as the visual view).
- **No more bare "variant of X" meanings:** every meaning shown on an
  Entity card or lesson line now resolves the cross-reference and
  shows X's actual meaning (e.g. 么 shows "variant of 麼: suffix,
  used to form interrogative 什么" instead of a dead reference).
- **Drill design pass (v129):** bigger hanzi, terser prompts, more
  distinct layouts. Family sweep shows its component huge above the
  grid ("Tap all that contain:"); the cloze word grows to near-hero
  size ("Fill the gap"); cluster/confusable cards get large glyphs on
  full-width cells; Reverse says just "Translate:" with the gloss
  bold and larger; the Write drill drops its redundant prompt line
  (the header tag already says Write); inference says "Guess the
  meaning"; Sift's swipe hint shrinks to one line.

### Added
- **Lesson breakdown unfolds in place, any depth (v128):** every
  character card in a lesson (Learn mode, Sift lessons, Focus) now
  has a ▾ button that splices its components into the list right
  below it, indented — and those components can be unfolded further,
  layer after layer. The whole word also gets its own ⤢ tree button
  next to replay, opening the full decomposition tree.
- **Focus mode (v127):** finds problem words — seen 8+ times, still
  failing (4+ lapses or a 30%+ lapse rate), never stabilizing — and
  gives the worst 5 concentrated attention: each word's lesson, then
  a practice re-test, then one graded test, spaced within the session
  ([ADR-0015](docs/decisions/0015-focus-mode-same-session-repetition.md)).
  Only the final test touches the schedule; failing it prompts for a
  memory hook. Launch-screen button shows the current problem count.

### Changed
- **Sift's lesson counts as seeing the word (v126):** finishing the
  lesson after a left-swipe now gives the same "introduced" credit
  Learn mode gives AND moves the word's remaining due cards to
  tomorrow — you just studied it, so it isn't re-tested minutes
  later. Nothing else about the schedule changes (no rep, no grade).
- **Sift teaches what you don't know (v125):** left-swiping a word in
  Sift now opens the same lesson page Learn mode shows — sound,
  per-character breakdown with etymology, related words you already
  know — before the next sift card. No schedule change: the word
  still stays in today's drills. (`LearnCard` extracted from
  `LearnPage` and reused.)
- **Reverse drill options stack in one column (v124):** the
  choose-1-of-4 card looked too much like cluster recall's grid of 4
  related words. The four options are now full-width rows, so
  "pick the answer" and "recall each of these" read as different
  tasks at a glance.
- **"Just start" no longer opens with Sift (v123):** Sift is triage —
  sifting out words that are too simple — not a workout, so the
  one-tap flow now goes straight into the drills (then the Learn
  lesson). Sift keeps its own launch button.
- **Exercise-system rebalance, stages 1–4 (v122)** ([plan](docs/product/exercise-system-rebalance.md)):
  drill grades now reflect how much evidence each drill actually
  provides.
  - **Cluster recall grades what you actually knew:** the single
    group grade ("Knew most" → Good for everyone) is gone — mark
    missed words with a ✗ chip and each member is graded
    individually (missed → Again). Only rows due right now are
    touched, and a component shared by several cluster members gets
    cascade credit once, not once per member.
  - **Sift right-swipe no longer clears the Writing card:** "I know
    this" is a recognition self-report; the production drill stays
    due.
  - **Auto-graded drills score in percent, rate at the boundary:**
    reverse/cloze/family-sweep/production compute a 0–1 score mapped
    to FSRS ratings (100% → Good, ≥75% → Hard, else Again — never
    Easy). Family sweep gets partial credit (5/6 recalled is no
    longer a full lapse); production mistakes cost proportionally to
    stroke count; a clean trace earns Good instead of Easy; wrong
    picks on the two multiple-choice drills grade Hard once a card
    is already lapsing (≥2), so mis-taps stop feeding leech
    detection. Raw scores land in a new additive
    `user_review_log.score` column (migration 0014).
  - **Cloze hides the gloss until after the pick** — with it visible
    the drill was reverse recognition in disguise; now it tests
    knowing which character belongs in the word.
  - **Cascade credit survives sync:** credited cards stamp
    `last_review` so a re-sync can't revert the boost, and a
    never-reviewed card now stays New until its first real grade.
- **Chain: build the next word from loose characters (v121):**
  nothing is offered to recognize any more — no candidate words, no
  meanings. The link character sits on the build row and you produce
  the continuation from a tray of loose characters (生 + 日). Any of
  your unused words starting with the link counts, longer words are
  built character by character, and tray decoys are guaranteed never
  to start a word you know — so a dead tile really does mean you
  couldn't produce one, and the chain breaks with the intended word
  revealed.
- **Chain asked for meanings (v120, superseded by v121):** picking among hanzi tiles
  was solvable by matching the link character without knowing any of
  the words. The four options are now English meanings — "which of
  your words starts with 生 and means…" — and the hanzi is revealed
  only when you pick right. A wrong pick shows what you tapped and
  the word the chain wanted. Words with no dictionary gloss are kept
  out of the deck.
- **Games get their own launch section (v119):** Forge / Pairs /
  Chain moved out of the bottom action bar (where they squeezed into
  one row) into a "Games" section in the scrollable body — one
  full-width button per game with a one-line description.
- **Forge is now a word game (v118, Smush-style):** the component
  forge didn't land — replaced. The tray now scatters the characters
  of your saved two-character words (duplicates are real tiles); tap
  two to smush them into ANY saved word, either order. Cross-
  combinations count (学 from 学生 + 习 = 学习). Round ends when
  nothing combines; an empty tray is a perfect clear. Misses counted,
  still nothing graded.

### Added
- **⛓ 词语接龙 word chain (v117):** third game — the next word must
  start with the previous word's last character (学生 → 生日 → 日子),
  picked among 4 tiles from the saved set. A wrong tap breaks the
  chain (with the intended link revealed); exhausting the pool is a
  perfect chain. Score = links; best-this-visit shown.

### Added
- **Games (v116):** two owner-picked games on the workout launch
  screen, pure play — nothing is graded. **⚒ Forge:** loose
  components scatter in a tray; tap a valid pair to forge a character
  you know (讠 + 青 = 请) — forged characters line up with reading +
  meaning and speak. **🀄 Pairs:** classic memory match, six hanzi
  tiles against their meanings (due words first), moves + time score,
  deal again.

### Added
- **Stats page (v115):** hamburger → Stats. Words collected + learned
  + due now, a word-strength breakdown (solid / growing / shaky / not
  started by FSRS stability), and — signed in — reviews-per-day bars
  for the last 14 days with today's count and the current streak
  (reads `user_review_log`).
- **Tree button on Learn cards (v115):** each per-character panel in
  a lesson gets the ⤢ button that opens the full d3 decomposition
  tree, same as the sheet's.

### Changed
- **Sift hero (v115):** the character now renders at full hero size
  with real air around it, and the dotted "explorable" underline is
  gone app-wide (it read as ugly noise; glyphs stay tappable).
- **Component formula (v115):** sound components now show meaning too
  — 特 = 牛 cow + 寺 sì *temple*, not just the bare reading.
- **Cross-reference glosses resolved (v115):** definitions like
  "erhua variant of 一塊|一块[yīkuài]" now render as "casual 儿-form
  of 一块: lump; piece" — the referenced word's real meaning is
  fetched and inlined (sheet, recognition reveal, Sift, Learn,
  reverse/cloze prompts).

### Added
- **"Just start" (v114):** one-tap session on the launch screen — a
  quick Sift pass first when ≥ 20 words are due (capped at 15), then
  the usual mixed drills with the saved settings, then a 2-word Learn
  lesson. Stages auto-advance as each deck drains; backing out
  cancels the rest.
- **Brush font (v114):** hamburger toggle that renders big hanzi in
  Kaiti (brush-form, built into iOS/macOS — zero download). Persisted
  per device.
- **Component formula in the EntitySheet (v114):** single characters
  now show the Learn-style role-colored one-liner (请 = 讠 speech +
  青 qīng) right under the header; each piece opens its own sheet.
- **Sound toggle (v114):** "Speak answers automatically" on the
  launch screen (default on) now gates every drill's auto-play; Sift
  cards also speak their word as they appear. 🔊 buttons always work.

### Changed
- **Ink-and-paper tokens (v114):** light background warmed a step
  (`--bg` #faf6ee), accent nudged to seal-stamp vermillion
  (`--accent` #c3272b).

### Added
- **Sift — Tinder-style triage (v113):** for working through a big
  due backlog fast. "Sift · N due words" on the launch screen shows
  each due word with pinyin and meaning visible (a self-judgement,
  not a test); swipe right / ✓ = "I know this" — grades Good on every
  facet of the word that's due today, clearing it from all of today's
  workouts with proper rescheduling; swipe left / ✗ = keep for
  practice — no schedule change, hidden from Sift until tomorrow but
  still due in the other drills. The deck runs strongest-words-first
  so the easy yeses come fast. (Per-day left-swipe list is local-only,
  like the old per-day counter.)

### Fixed
- **Setup Supabase workflow pointed auth at a dead URL:** `SITE_URL`
  still read `decobots.github.io/Ai-/` (pre-rename, pre-transfer), so
  every run PATCHed a stale redirect URL + allow-list into Supabase
  auth config. Now `miapritchina.github.io/chineseapp/`. Sign-in was
  unaffected (OTP codes, no link clicking), but email links would have
  404ed. Stale `decobots` URLs in README / CLAUDE.md / vite comment
  updated too.

### Changed
- **No same-day retry after a mistake (v112,
  [ADR-0014](docs/decisions/0014-no-same-day-retry.md)):** a card
  answered wrong now leaves the session and comes back tomorrow (the
  scheduler puts an Again exactly 24 h out) instead of re-queuing in
  the same session — an immediate retry only tests short-term memory.
  Session totals no longer grow after mistakes.
- **Etymology boilerplate stripped (v112):** template sentences like
  "Phonosemantic compound. 口 represents the meaning and 厅 represents
  the sound." and bare "Simplified form of 聽." no longer render in
  character descriptions (Learn cards, entity sheet, decomposition
  tree) — they repeat what the role-colored component formula already
  shows and bury the genuinely helpful notes ("The right side looks
  like 斤 (axe) but is actually a corruption of 厅."). Longer
  simplified-form sentences that carry real content are kept; when
  nothing survives, the "Originally: …" line steps in.

### Fixed
- **Learn card: word cut off at the top and no touch scrolling
  (v112, BUG-19):** the drill body centers its content (a centered
  flex child that overflows clips above the scroll origin) and
  wasn't a working iOS scroll surface. The lesson is now its own
  scroll container — same pattern as Explore/Classic — so it starts
  at the top and scrolls with momentum.
- **Wrong answer could freeze the drill (v111, BUG-18):** after a
  mistake, tapping to continue advanced the counter but kept showing
  the answered card whenever the retry resurfaced immediately (short
  queue / last card) — the retry copy shared the old card's React
  key, so the drill never reset. Cards are now keyed per attempt, and
  fast double-taps can no longer double-grade an attempt.

### Added
- **Learn mode (v110):** an exercise that teaches instead of testing.
  "Learn · N words" on the review launch screen walks your
  never-reviewed (then weakest) words through lesson cards: word +
  pinyin + audio, each character broken into role-colored components
  (请 = 讠 speech + 青 qīng) with the dictionary's etymology story,
  plus related words you already know. No grading — finishing a card
  marks the word "introduced" (small schedule nudge, no repetition),
  so its first real review comes soon but not cold. Every glyph opens
  its sheet.

### Changed
- **Session size is your choice (v110):** the launch screen offers
  10 / 25 / 50 / All (default 25, remembered) — replaces the fixed
  25-card session from v107.
- **New-word drill shows pinyin before answering (v110):** the word
  is new — its sound is fair help for guessing the meaning.
- **Every character in every drill is explorable (v110):** once a
  card is answered/revealed, tapping any glyph — the recognition
  focal card, reverse/cloze/sweep option tiles, the New-word
  breakdown, cluster words, confusable-compare cells, the traced
  character — opens its bottom sheet over the session (dotted
  underline marks tappable glyphs where they aren't already cards).
  Close the sheet and the card is exactly where you left it. The
  passive-view credit does NOT apply to sheets opened mid-review —
  it would have silently completed the current card before grading.
- **Sharing shares the profile, not a snapshot (v110, migration
  0013):** "Share my words" now hands out ONE stable short link per
  account. Opening it imports the sharer's saved words **as they are
  at that moment** — resolved live via a new `get_profile_words` RPC
  — so re-opening the same link later picks up everything saved
  since. Words are no longer encoded into the URL when signed in;
  the inline-blob link remains only as the signed-out fallback, and
  old links (short and inline) keep working.

### Added
- **Explore page (v109,
  [spec](docs/product/explore-page.md)):** one browsing surface for
  words ↔ characters ↔ components. Component index (the old Phonetics
  list, now tappable through to focus views) + My-words tab; every
  focus screen shows "in my words" first, then sound family /
  built-with / made-of sections as readable cards; a tappable
  breadcrumb trail (青 › 情 › 情人) tracks the path; `→N` badges count
  connections within the saved set and `end` marks dead ends — the
  graph's "which direction is worth walking" signal without the
  graph. "Explore from here" replaces "Show in network" in the entity
  sheet. Saving components (family-sweep seeding) still works from
  the index rows and focus cards.

### Removed
- **Network, Components, and Phonetics pages (v109):** replaced by
  Explore. The static Cytoscape pages (and the vendored cytoscape.js)
  are gone; the app is a single React surface now.

### Added
- **Browsing counts a little (v108):** opening a saved word/character
  from the main page gives its recognition schedule a partial credit —
  half a Good's stability gain, due date pushed at most 2 days, no
  repetition recorded — throttled to once per item per day. Reading
  through your words is study; it just isn't a full answer.

### Changed
- **Justified word grid (v108):** shelf cards pack as many per row as
  fit, then stretch to fill the row — no more ragged right edge.
  Character sizes and no-truncation behavior unchanged.

### Fixed
- **Graph pages dead on mobile (v108, BUG-17):** network/components
  loaded Cytoscape from the jsdelivr CDN with no error handling — any
  failed or stale fetch left "cytoscape is not defined" and a blank
  page. The library is now vendored into the site
  (`network/vendor/cytoscape.min.js`), no runtime CDN dependency.

### Changed
- **Cluster recall is a drill type (v107):** it joins the launch
  screen toggles and mixes into the session queue (one card per
  cluster of related saved words) instead of being a separate button
  at the bottom.
- **Sessions are 25 cards (v107):** a comfortable visible end — the
  launch button says "25 of N", the progress shows /25, and the
  session actually finishes. Purely UI: every card still grades and
  syncs individually; Again-retries stay in past the cap.
- **Exiting a session returns to the workout chooser (v107)**, not
  the home page.
- **Family sweep reworded (v107):** the prompt now says "tap every
  character that contains 青" — the decoys never contain the
  component, so it's a component-spotting task; the old "takes its
  sound from" framing oversold it.
- **Writing counts distinct wrong strokes (v107, BUG-16):** repeated
  misses on the same stroke cost ONE mistake — the recognizer often
  rejects a correct second attempt, and that shouldn't read as two
  errors. Grade thresholds unchanged (0 → Easy, ≤2 → Good, >2 →
  Again), now over distinct strokes.

### Removed
- **Family transfer drill (v107):** owner saw no value in it. The
  facet is retired like phoneticTap/componentSound — legacy rows are
  scrubbed on load and never seed again.

### Fixed
- **Writing card took seconds to show the character (v106, BUG-15):**
  stroke data was fetched from the CDN only when the card appeared.
  The session now prefetches stroke data for upcoming Writing cards
  in the background, and the service worker keeps it cached — so
  after the first sighting a character's quiz paints instantly, even
  offline.

### Changed
- **Fill-the-gap solved character shows green, not red (v106):** the
  filled-in character used the vermillion accent, which read as "you
  got it wrong" even on a correct pick.
- **Sessions mix activity types by default (v106):** with several
  drills enabled, the queue now round-robins across them (word →
  reverse → cloze → word …) instead of running each type to
  exhaustion. Not a shuffle — within each type the most overdue card
  still comes first, and the neediest type leads. The Shuffle toggle
  still gives a fully random order.
- **Bigger glyphs in picking drills (v106):** family-sweep and
  fill-the-gap option tiles show characters at card size (52 px, were
  22 px); cluster-recall and confusable-compare cells step up to
  36 px. Audited every drill — recognition hero, reverse tiles,
  cloze target, family-transfer target, New-word card, and the
  writing canvas were already large.
- **Review audio switched to neural MP3s (v106):** words are spoken
  with Youdao's dictionary voice (fetched per word, cached by the
  service worker — instant + offline after first play) instead of the
  device speech engine, whose voices distort even at their best
  (owner-verified in the iOS Settings preview). Device TTS remains as
  the automatic fallback when offline or if the endpoint fails.
- **Recognition card asks meaning and sound separately (v105,
  [ADR-0013](docs/decisions/0013-split-meaning-sound-grades-on-one-card.md)):**
  one card, two answers — the reveal shows a Meaning row and a Sound
  row, each grading its own schedule, and the card advances as soon
  as both are picked. Swiping right/left still grades both at once
  (Good/Again). Again on either dimension re-queues the card.
  Character cards that only tracked meaning now grow a sound schedule
  on first grade.
- **Reverse review harder + easier to read (v105):** the word tiles
  show card-size characters (were chip-size), and wrong options are
  now picked to be confusable — preferring words that share a
  character with the answer, match its length, or share a component
  (e.g. 清 baiting 情).
- **Skip moved to the page header (v105):** every review surface now
  shows Skip next to the progress counter, out of the thumb zone, so
  it can't be tapped by mistake while grading. The in-card and
  bottom-row Skip buttons are gone; Skip is also available after
  reveal now. Skipping a recognition card skips both its meaning and
  sound rows (previously the sound sibling popped back up as its own
  card).

### Fixed
- **TTS sounds like an old radio (v105, BUG-14):** three causes —
  the voice picker took the FIRST installed Chinese voice, which on
  iOS is the low-bitrate "compact" Siri voice; the 0.85 playback rate
  forced resampling (warble); and Safari could garbage-collect the
  utterance mid-playback (stutter). Now the highest-quality voice is
  picked (Enhanced/Premium preferred, zh-CN over other regions),
  playback is native-rate, and the utterance is held until it ends.
- **Review glyph invisible in dark mode (v105, BUG-13):** the focal
  character tile stays white in both themes, but the glyph inherited
  the dark-theme text color (near-white on white). The tile now pins
  light-theme ink, so the character reads in both themes.
- **Answered "New words" stay done (v104, BUG-12):** answering an
  inference word — right or wrong — now counts immediately, not at
  session end. Exiting mid-session no longer resets the count: the
  word rests for 14 days (localStorage, plus a `user_review_log` row
  under facet `wordInference` so the rest-period follows the account
  across devices when signed in).

### Changed
- **Cluster recall is now a full session (v103):** one launch walks
  EVERY cluster your saved set can form — phonetic families first,
  then shared-character groups, then random fill, each word used once
  — with cluster-N-of-M progress. Previously it showed a single group
  (and, due to deterministic picking, usually the SAME group) and
  closed after one grade.
- **"New words" is now multiple choice (v103):** pick the meaning
  among 4 options (distractors drawn from your other words); a correct
  pick credits the constituent characters. The reveal shows each
  character as a pinyin → hanzi → meaning stack (the sheet treatment)
  so you see WHY the word means what it means.

### Changed
- **Review overhaul (v102, [ADR-0012](docs/decisions/0012-no-daily-cap-repeat-until-correct.md)):**
  - **No daily cap** — every due card surfaces; the 25/day new-card
    machinery is gone. This also fixes **BUG-9**: Reverse and
    Fill-the-gap always showed 0 because new meaning/sound cards ate
    every cap slot ahead of them.
  - **Repeat until correct** — a card graded Again re-enters the
    session queue at the end and keeps returning until answered
    without Again.
  - **One grade per recognition card** — meaning + sound are answered
    with a single Again/Good/Easy applied to both FSRS rows; the
    launch screen shows one "Recognition" toggle. Swipe right = Good,
    left = Again still works.
  - **"New words" fixed (BUG-10)** — the whole discovered pool
    surfaces (was capped at 5) with a fresh per-session rotation (was
    the same 5 words every time).
  - **Audio fix (BUG-11)** — TTS start was clipped because cancel()
    and speak() fired in the same tick; the utterance is now deferred
    after a cancel and an installed zh voice is selected explicitly.
  - **"Weakest" shelf sort** — new sort pill on the home grid ordering
    words by FSRS stability (never-reviewed and shaky words first).

### Added
- **三字经 v2 (v101):** couplets numbered (№ 1–178); each 3-character
  phrase is now ONE card using the EntitySheet's pinyin → hanzi →
  meaning character stacks (known characters in learned-green, the
  rest muted); a **modern plain-English interpretation** written for
  this app is the primary line with Giles 1900 kept beneath in italic;
  and a **reading bookmark** — scrolling advances a furthest-read
  marker (accent bar on the couplet, "Continue reading at № N" pill on
  return), synced to the new `user_classic_progress` table (migration
  **0012**, RLS, max(local, remote) merge) with a localStorage cache.

### Changed
- **Two-tier status model** ([ADR-0011](docs/decisions/0011-two-tier-status-model.md)):
  the ❗ Need-to-learn and ✒ Wrote statuses are gone from the UI —
  the star menu now offers Saved / Learned only, and the shelf has two
  sections. No data loss: the columns stay and legacy rows map on read
  (wrote → Learned, review → Saved), including on the graph pages. The
  Write (trace) drill now seeds for every saved single character
  instead of the removed Wrote tier (still opt-in).

### Added
- **三字经 reader (v100):** new full-screen page (hamburger → 三字经 ·
  Classic, `#/classic`). The standard 1068-character edition rendered
  as one `<Entity>` card per character (pinyin + gloss from
  data-chars, tap for the full sheet), grouped in couplets with
  Herbert Giles' public-domain translation. Characters that appear in
  your saved words are highlighted, and the header tracks coverage
  ("know N / 513"). Data ships as `public/sanzijing.json` (curated
  from Wikisource/ctext, simplified) with integrity tests.
- **Storybook coverage expanded to the full surface:** SearchBar (all
  modes), ResultsList, ComponentTable, SavedShelf, HamburgerMenu,
  EntitySheet (word/char/back-stack), ReviewLaunch, the complete drill
  catalog (inference, reverse, cloze, family sweep, family transfer,
  production, disambiguation), PhoneticsPage, SentenceStudio,
  DrillShell/SpeakButton/HanziGlyph — all with autodocs prop tables.
- **`user_review_log` table (migration 0011) + grade logging:** every
  direct grade appends `(item, kind, facet, rating, prev_card, time)`.
  This is the raw material the FSRS optimizer needs — current card
  state alone can't train per-user parameters. Insert-only, RLS-owner,
  fire-and-forget; the app never reads it yet.
- **Four new recognition drills** (v98 — [spec](docs/product/recognition-drills.md)),
  all opt-in toggles on the review launch screen:
  - **New words** (`wordInference`, owner's idea): a real word you
    have *not* saved, built entirely from characters inside your saved
    words (电话 + 大脑 → 电脑) — guess the meaning, reveal, self-grade.
    Session-only (no FSRS row); "Got it" cascade-credits the
    constituent characters' cards. Material discovered per session by
    probing known-char pairs against the dictionary
    (`useWordInference` + `lib/drillGen`).
  - **Reverse** (`reverseRecognition`): gloss → pick the hanzi among
    saved-word tiles; distractors prefer words sharing a character.
  - **Fill the gap** (`clozeChar`): a saved word with one character
    masked (你▢) — pick it among confusion-cluster distractors.
  - **Family sweep** (`familySweep`): tap every character that takes
    its sound from a saved phonetic component, decoys mixed in; exact
    set → Good.
  New word-kind facets sit in a lower daily-new-cap tier so they can
  never starve the meaning/sound queue (BUG-6 lesson, enforced by a
  seeding test).

### Fixed
- **Sign-in code input rejected codes longer than 6 digits** (BUG-8):
  Supabase's OTP length is a project setting (6–10 digits; this project
  issues 8), but the input hard-capped at `maxLength=6` so the code
  could not be typed at all. Now accepts up to 10 digits; copy no
  longer promises "6-digit".

## [v96]

### Added
- **PWA (v96):** the app is installable and works offline across all
  three surfaces. `vite-plugin-pwa` service worker (auto-update,
  scope `/chineseapp/`): app shell precached; dictionary JSONs
  stale-while-revalidate; graph pages network-first; jsdelivr CDN
  (hanzi-writer, cytoscape, stroke data) cache-first 30 days. Supabase
  is never SW-cached — user data stays cloud-first. Manifest + iOS
  meta tags on all three pages; new 中 app icon (favicon + 192/512 +
  maskable + apple-touch, drawn as SVG shapes and rasterized).
- **Storybook (v96):** `npm run storybook` /
  `/chineseapp/storybook/` on Pages. Stories for `<Entity>` (all
  sizes + drill flash states), GradeButtons, StatusButton, PageHeader,
  EmptyState, Eyebrow/SectionHeader, CombinedRecognitionCard
  (interactive), SignInModal — rendered inside `AppStateProvider` with
  fixture data. Automated documentation: autodocs prop tables generated
  from TypeScript, plus a token gallery that reads the live
  `styles.css` custom properties at runtime.

### Changed
- **Design-system docs reconciled:** DESIGN-SYSTEM.md §7.1 now
  documents `<Entity>` (the `Card` it described was deleted in v92),
  new §7.24 covers the `src/components/ui/` primitives, and the six
  §8 proposals that shipped in v91 (DrillShell, PageHeader,
  SectionHeader, Eyebrow, EmptyState, SpeakButton) are marked shipped.
  Token audit: no value drift between `design-tokens.css` and
  `styles.css`; doc-only tokens remain the known aspirational set.
- **Sign-in with an emailed 6-digit code** instead of the magic link.
  The modal now has a second step: enter the code
  (`supabase.auth.verifyOtp`, `autocomplete="one-time-code"` so iOS
  autofills from Mail), with a Resend button. Requires the Supabase
  "Magic Link" email template to include `{{ .Token }}`.

### Fixed
- **Review queue no longer clogged by retired drills** (BUG-6): the
  phoneticTap / componentSound drills were dropped from the launch
  screen in v85 but their cards kept seeding — inflating the "N due"
  badge and permanently consuming the 25/day new-card slots (char
  cards sort ahead of words), which starved word reviews entirely once
  enough were queued. Seeding removed; legacy rows are ignored on
  load/sync and scrubbed locally.
- **Daily new-card cap now counts word cards only** — familyTransfer /
  production / cascade char seeds no longer eat intro slots meant for
  new words.
- **Sound-facet grades now reach Supabase** (BUG-7): the second of two
  same-tick grades (combined card fires meaning + sound together) was
  persisted locally but its remote upsert silently no-oped. `useReview`
  now mirrors the cards map in a ref ([ADR-0010](docs/decisions/0010-ref-mirrored-cards-map-in-usereview.md),
  supersedes ADR-0008).
- **Cascade credit applied once per combined review** — previously both
  the meaning and sound grade cascaded to constituent chars, doubling
  the damped credit.

### Removed
- `PhoneticTapCard` + `ComponentSoundCard` components and their
  `ReviewPage` branches (unreachable since v85; completes the TODO P2
  "drop 2 drill types" item — 4 drill types remain).

## [v94]

### Added
- **EntitySheet stack-aware controls:** the dismiss control is now two
  buttons — a back arrow (←) on the left, only shown when the modal
  stack has more than one entry, and a close (✕) on the right that
  empties the stack. Replaces the old single down-chevron.
- **"RELATED WORDS" columns** in the EntitySheet — one column per
  unique character in the key (multi-char-word OR single-char view),
  each listing the user's saved words containing that character via
  `<Entity size="sm">`. Empty columns show a dashed `…` placeholder
  card. Used for both multi-char words and single chars; replaces the
  old "CHARACTERS" / "IN YOUR SAVED WORDS" lists in one component.
- **`<Entity showPos>` opt-in** — POS pill (adj / noun / pronoun …)
  is now off by default. Callers that want it pass `showPos`.
- **Hamburger drawer + in-page entity popup** on `network/` and
  `components/` static pages: replaces the `← 中文` back link with a
  slide-in nav drawer; tap-once-to-focus, tap-again-to-open a popup
  that mirrors the EntitySheet shape (pinyin / hanzi / meaning + MADE
  OF / ETYMOLOGY row) — no redirect to the main app. The components
  page drawer also embeds the role-color legend and word-tier legend
  that previously lived in the bottom-left corner.

### Changed
- **Etymology row** in the EntitySheet is now a true equation: each
  piece (and the result) renders as a pinyin / hanzi / meaning stack,
  pieces sit on a shared hanzi baseline (3-row CSS grid per piece),
  `+` and `=` operators are siblings of the pieces (centered on the
  hanzi row, not on the pinyin row). For multi-char-word "MADE OF"
  the hanzi are plain text — only character → component decomposition
  ("ETYMOLOGY") carries role color.
- **Main-page section alignment:** sort pills and the saved-grid now
  use the same 18px page inset as the search bar interior and the
  `SAVED · N` label — every section starts at the same x.
- **"Make it stick" section removed** from the EntitySheet for now.
  The `MnemonicSection` file still lives under `src/components/sheet/`
  and can be re-mounted when needed.

### Removed
- `src/components/sheet/RelatedSection.tsx` — superseded by
  `RelatedWordsColumns.tsx`. Both `CHARACTERS` (multi-char) and
  `IN YOUR SAVED WORDS` (single-char) presentations are now unified
  into one component.

## [v93]

### Added
- `<Entity hanziSlot>` prop — opt-in escape hatch that replaces Entity's default key-as-text content inside `.entity-hanzi`. Lets callers (e.g. a future M3 sheet-header migration) embed `<HanziGlyph mode="animate">` inside Entity's pinyin → hanzi → meaning DNA without losing stroke animation. Unused so far.

### Changed
- **EntitySheet split (refactor stage E):** 417 → 214 lines. Four content blocks pulled into focused sub-components under `src/components/sheet/`:
  - `SheetHeader.tsx` — eyebrow + glyph (HanziGlyph stroke-anim for single chars; plain + 🔊 for multi-char words) + POS · defs row.
  - `EtymologySection.tsx` — "Nº NN · ETYMOLOGY / MADE OF" + role-colored decomposition equation + etym note.
  - `RelatedSection.tsx` — "Nº NN · CHARACTERS / IN YOUR SAVED WORDS" list; resolves chars + word lookups from context.
  - `MnemonicSection.tsx` — "Nº NN · 💡 MAKE IT STICK" with the edit/reset/persist lifecycle (extracted `MnemonicEditor`-equivalent).
  - `helpers.ts` — `commonnessLabel` + `roleColor` (were inline in EntitySheet).

  EntitySheet.tsx is now the shell: identity resolution, drag-to-dismiss, Escape handler, status corner, section numbering, and slots in the four sub-components. Browser-verified — multi-char + single-char sheets render identically to v92 (stroke animation, etym role colors, related rows, mnemonic editor all work).

## [v92]

### Changed
- **`<Entity>` component wired into 7 call sites** (refactor stages C + D, browser-verified per migration):
  - M1 saved-shelf card → `<Entity size="md">` (deletes `Card.tsx` / `CharOnlyCard`).
  - M10 ComponentTable chip → `<Entity size="tiny" showPinyin>` with count via `trailing`.
  - M7 SentenceStudio bank chip → `<Entity size="sm">` with `roleColor={POS_COLOR[pos]}`.
  - M8 SentenceStudio composer token → `<Entity size="tiny" showPinyin>` with POS color border.
  - M13 ClusterRecall cell → `<Entity size="sm">` with reveal-state disclosure (hidden = hanzi only; revealed = pinyin + meaning + accent border).
  - M14 DisambiguationCard cell → `<Entity size="sm">` with `var(--accent)` border on the focus cell.
  - M11 CombinedRecognitionCard's focal `.review-hanzi` → `<Entity size="hero">` (white-bg card, 120px hero hanzi).
  - M12 PhoneticTapCard hanzi picks → `<Entity size="tiny">` with `.is-correct` / `.is-wrong` / `.is-reveal` flash modifiers (CSS added).
- `EntitySheet` glyph + ProductionCard tracer already consume `<HanziGlyph>` from stage B; no new sheet-header migration (M3 → P4 is deferred — would lose HanziWriter stroke animation; needs owner sign-off).
- FamilyTransferCard + ComponentSoundCard pick buttons stay as-is — their choices are pinyin syllables, not entities.

### Removed
- `src/components/Card.tsx` (and `CharOnlyCard`) — fully replaced by Entity md in `SavedShelf`.

### Notes
- All migrations browser-verified at `http://localhost:5173/chineseapp/` via Chrome DevTools MCP (clicks, taps, navigation snapshots). Zero console errors after each commit.

## [v91]

### Added
- Shared UI primitives in `src/components/ui/`: `PageHeader`, `EmptyState`, `Eyebrow`, `SectionHeader`, `SpeakButton` — drop-ins emitting the existing classes. Adopted by `ReviewPage`, `ClusterRecall`, `PhoneticsPage`, `ResultsList` (refactor stage A). 8 component tests; RTL auto-cleanup wired in `vitest.setup.ts`.
- Drill chrome components (refactor stage B): `DrillShell` (replaces ReviewPage's inline `DrillFrame`), `GradeButtons` (the Again/Good/Easy trio, used by `CombinedRecognitionCard` + `ClusterRecall`), `HanziGlyph` (unifies the HanziWriter animate-mode mount in `EntitySheet` and trace-quiz mount in `ProductionCard`). 8 component tests incl. a mocked HanziWriter global.
- `src/components/Entity.tsx` — unified character/word tile (redesign §0), sizes tiny/sm/md/lg/hero with shared visual DNA (pinyin → hanzi → meaning + POS, status corner at md+), role-color border via `--entity-role`, context-resolved data. `.entity` CSS in `styles.css` (refactor stage C scaffolding). 7 component tests. **Not yet wired into any call site** — the M→P migrations change pixels and need a browser pass.
- Vitest + React Testing Library alongside the existing `scripts/test-*.mjs` suite. New scripts: `test:unit`, `test:watch`, `typecheck`, `lint`, `format`.
- ESLint (flat config) + Prettier + Husky pre-commit (lint-staged + `npm test`).
- `src/lib/localCache.ts` — generic localStorage map primitives (timestamp / object / versioned). 12 unit tests.
- `src/hooks/useReconcileTriggers.ts` — reconcile-on-sign-in + reconcile-on-focus (throttled), used by `useSaved`/`useMnemonics`/`useReview`. 6 unit tests.
- `src/lib/withErrorLog.ts` — Supabase `{data, error}` wrapper (`withErrorLog`, `logAndForget`).
- `ItemKind`, `Facet`, `GradeEvent`, `GradeHandler` types in `src/lib/types.ts`.
- `zustand` dependency (for the upcoming state-store refactor).
- `docs/` tree with INDEX files: `architecture/`, `decisions/`, `design-system/`, `product/`, `archive/`.
- Nine ADRs under `docs/decisions/` (Supabase-source-of-truth, FSRS short-term-off, 4-tier status model, cascade-on-Good-not-Again, additive migrations, daily cap + leech interleave, tap-anywhere-to-advance, functional setState pattern, chars-static-words-in-DB).
- `docs/product/` with the May 12 2026 UX redesign spec, the v84 QA fix prompt, the card-type catalog, and the full QA report PDF.
- `TODO.md`, `BUGS.md`, `CHANGELOG.md` at repo root — living trackers, updated in the same commit as the work.
- CLAUDE.md sections for **doc-review-before-push** and **tracker maintenance**.

### Changed
- `useSaved`, `useMnemonics`, `useReview` now share `useReconcileTriggers` and localCache primitives instead of each re-implementing them. ~120 lines of duplicated cloud-sync skeleton removed.
- Prop-drilling pyramid replaced with contexts. `Card`, `ResultsList`, `SavedShelf`, `PhoneticsPage`, `TreeModal`, `EntitySheet`, `SentenceStudio`, `ClusterRecall`, `ReviewPage` now consume `useSavedCtx` / `useDictCtx` / `useCharsCtx` / `useMnemonicsCtx` directly. App.tsx no longer threads `saved` / `findWord` / `chars` / `getStatus` / `setStatus` through children.
- `App.tsx` UI state migrated to `useUIStore` (Zustand): `query` / `debouncedQuery` / `searchMode` / `searching` / page flags / sign-in modal. Modal stack stays in `useModalStack` (owns `history.pushState`).
- Auto-import effects extracted to `src/hooks/useAutoImport.ts` (handles `?import=` / `?share=` / `?clear=1`). App.tsx down from ~620 → ~420 lines.
- Documentation reorganized: `DESIGN.md` → `docs/architecture/ARCHITECTURE.md` (trimmed; rationale lives in ADRs).
- `CLAUDE.md` rewritten as a working agreement: project context, dev rules, doc rules, communication preferences, quick reference.
- `README.md` replaced (the prior content described an unrelated "RIPsV Editor" project).
- `design-system/` → `docs/design-system/` (DESIGN-SYSTEM.md, design-tokens.css, style-guide.html).
- Framing corrected throughout: this is **one app with three surfaces** (main React UI + two Cytoscape views), not three separate apps. Updated CLAUDE.md, ARCHITECTURE.md, README.md, ADR-0009.
- Docs reconciled with the shipped v90 UX pass: redesign spec now has a **Shipped (as of v90)** section; `DESIGN-SYSTEM.md` / `design-tokens.css` / `style-guide.html` add `--surface` + `--grade-hard` and the canonical type-scale tokens, and drop the resolved `--surface`-undefined / role-hex-duplication notes; `ARCHITECTURE.md` drops the stale "localStorage for now" framing. `BUG-3` and `BUG-5` moved to Fixed (code-verified); `BUG-1` annotated as wired-pending-live-check. `TODO.md` reframed around the `<Entity>` + shared-component plan.

### Removed
- `palette/` watercolor app — unrelated to the Chinese app; source delivered out-of-band as a zip.
- `design-system/style-report-slavic-deck.html` — unrelated project's style report.

### Notes
- No app-behavior changes in this release. Documentation + foundation for the multi-stage refactor (cloud-sync extraction → contexts/zustand → App.tsx split → drill-card shell → EntitySheet split → CSS reorg).

---

## [v90] — pre-existing baseline

Initial entry. Pre-v90 history is not back-filled; see git log for
detail. From here forward, every push to main appends to this file.
