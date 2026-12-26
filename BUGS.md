# Bugs

Open defects. One line per bug at the top; details below the table.
Move to "Fixed" when resolved (with the vNN it shipped in), then to
`CHANGELOG.md` under the release.

ID format: `BUG-NNN`. Numbers are **immutable** — once assigned, never
reused, even for fixed/withdrawn bugs.

**In-app reports:** users file bugs from the app's 🐞 button. Each one
becomes a **GitHub issue labeled `bug-report`** (via Supabase +
the `bug-reports-to-issues` Action) — that's where you read and triage
them (`list_issues labels:["bug-report"]`). Promote a report to a
tracked `BUG-NNN` here only if it's worth long-term tracking; small
one-shot fixes can just close the issue. Full runbook:
[docs/architecture/bug-report-triage.md](docs/architecture/bug-report-triage.md).

Severity: **Critical** (data loss / app unusable) · **High** (core
feature broken) · **Medium** (annoying but workarounds exist) ·
**Low** (edge case) · **Cosmetic** (visual only)

---

## Open

| ID | Severity | Title | Source |
|---|---|---|---|
| BUG-23 | Cosmetic | WeiBei and Ming display fonts lack common simplified characters (开 学 电 视), so one word mixes two typefaces | Owner screenshot of Partners, v171 (font coverage checked) |

## Fixed

| ID | Severity | Title | Fixed in |
|---|---|---|---|
| BUG-26 | Critical | Marking a saved word "learned" never reached the account | v175 — `user_saves` had no UPDATE rule, so the database refused it (migration 0021). Found in review, proved against a local database |
| BUG-27 | Critical | With more than 1000 rows (about 250 words) part of the progress was ignored and could be overwritten | v175 — Supabase returns at most 1000 rows per answer; every read is paged now (`lib/cloudRows.ts`) |
| BUG-28 | Critical | A new device could overwrite review progress with blank cards | v175 — nothing is written before the account's cards are read, and new cards never replace a stored row ([ADR-0025](docs/decisions/0025-three-way-sync.md)) |
| BUG-29 | High | Signing in to a second account on one device copied the first account's words into it | v175 — the device copy belongs to one account (`lib/cacheOwner.ts`) |
| BUG-30 | High | Answers and marks made offline were never sent; words removed on one device came back from another | v175 — three-way sync ([ADR-0025](docs/decisions/0025-three-way-sync.md)) |
| BUG-31 | High | After "Easily confused", the look-alike cards could not be answered or skipped away | v175 — cards promoted into the session were never marked done, so the session didn't end |
| BUG-32 | Medium | A background error covered the working app with an error page | v175 — errors outside drawing are reported, not shown; a failed page offers "Start again" |
| BUG-33 | Medium | A cut-off word link (`#/w/%`) crashed the app at start | v175 — `parseHash` ignores it |
| BUG-1 | Medium | Deep links `#/c/<char>` and `#/w/<word>` don't open the word page | Confirmed fixed in v174 — both open on a cold load in a browser check |
| BUG-4 | Cosmetic | Hamburger menu dismiss: Escape causes layout shift; outside-click misses | v174 — the drawer is gone; the menu is a page |
| BUG-25 | High | Dao page crashed on the first visit after updating to v171 | v172 — the service worker served v170's `daodejing.json` (old shape) to the new code; the data URL is now versioned |
| BUG-24 | Medium | A closed word sheet reopened after a reload | v172 — `useModalStack.close()` cleared the stack but left `#/w/…` in the URL; it now rewinds the history entries |
| BUG-22 | High | Family sweep game always ended at once with "All caught up" | v165 — since v137 `ReviewPage` built the sweep rows but never added them to the session queue. They now join it like the other synthetic rows; a round is 12 components. Found while investigating BUG-21. |
| BUG-21 | Medium | Games padded with stray character cards (New words showed "1 / 154", not 150) | v165 — with "Include word characters" on, never-seen characters of saved words were added as recognition cards to EVERY session, including the single-facet games. Now only when recognition is one of the session's drills (`surfacesConstituents`). Reported live by owner. |
| BUG-20 | Critical | App covered by a "window error / undefined" screen on iPhone after v163 | v164 — the `index.html` diagnostic shim listens for `error` in the capture phase, so every failed resource load (an event with no error and no message) painted the full-screen overlay. v163 added PostHog's six helper scripts; when something on the device blocks them (reproduced by refusing all `posthog.com` requests, as a content blocker does) each one covered the app. Opaque events (no error/message, or a third-party "Script error.") no longer paint; they are listed only in the "app did not mount" dump, and `main.tsx` logs them as `opaque_error_event`. Reported live by owner. |
| BUG-2 | Medium | All user data persisted to localStorage instead of Supabase | (cloud-first hooks rework) — see [ADR-0001](docs/decisions/0001-supabase-source-of-truth.md). Cross-device deletion: BUG-30, v175. Was [open work](docs/architecture/ARCHITECTURE.md#open-work--explicitly-deferred). |
| BUG-6 | High | Retired phoneticTap/componentSound cards clog the review queue and starve word reviews | v95 — seeding removed in `useReview`; legacy rows ignored on load/sync + scrubbed locally; daily-new cap now counts word cards only. |
| BUG-7 | Medium | Sound-facet grade of the combined card never syncs to Supabase | v95 — ref-mirrored cards map ([ADR-0010](docs/decisions/0010-ref-mirrored-cards-map-in-usereview.md)); both same-tick grades upsert. |
| BUG-8 | High | Sign-in code input capped at 6 digits; Supabase issues 8-digit codes | v97 — `maxLength` 10, submit enabled from 6; copy no longer says "6-digit". Reported live by owner. |
| BUG-9 | High | Reverse + Fill-the-gap drills always empty | v102 — the daily cap + v98 facet tiers starved them to zero once >25 new meaning/sound cards existed; cap removed (ADR-0012). |
| BUG-10 | Medium | "New words" drill showed the same 5 words forever | v102 — per-session random rotation + the whole discovered pool surfaces (was a fixed day-keyed slice of 5). |
| BUG-11 | Medium | TTS audio clipped at the start in all drills | v102 — `speechSynthesis.cancel()` and `speak()` fired in the same tick; new utterance now deferred 120 ms after a cancel, and a zh voice is picked explicitly. |
| BUG-12 | Medium | Answered "New words" reset when exiting mid-session | v104 — done-state lived only in the session queue; answered words are now persisted (localStorage `chinese.inferenceSeen` + `user_review_log` facet `wordInference`, 14-day rest). Reported live by owner. |
| BUG-13 | High | Review focal glyph nearly invisible in dark mode | v105 — `.entity-hero` keeps a white tile but inherited the dark-theme text color (#ece7dc on #fff); ink pinned to light-theme `#1d1b18`. Reported live by owner with screenshot. |
| BUG-14 | Medium | Review TTS distorted, "like an old radio" | v105 voice-pick/rate/GC fixes helped but the owner confirmed the distortion exists in the iOS voices themselves (audible in the Settings preview). v106: review audio switched to Youdao neural MP3s (SW-cached per word); device TTS demoted to offline/failure fallback. Follow-up to BUG-11. |
| BUG-15 | Medium | Writing drill waits seconds before the character shows | v106 — HanziWriter fetched per-char stroke JSON from the CDN only at card mount. ReviewPage now prefetches stroke data for upcoming production cards (SW CacheFirst keeps it, so repeat sightings are instant/offline). Reported live by owner. |
| BUG-16 | Medium | Writing drill double-counts a retried stroke as two mistakes | v107 — HanziWriter fires onMistake per miss EVENT; a correct-but-unrecognized second attempt at the same stroke added another. ProductionCard now counts distinct wrong strokeNums. Reported live by owner. |
| BUG-17 | High | Network/components graphs blank on mobile | v108 — Cytoscape came from the jsdelivr CDN with no failure handling; any failed/stale fetch died with "cytoscape is not defined". Library vendored into `network/vendor/`; pages.yml copies it. Reported live by owner ("the graph doesn't work on mobile anymore"). Page retired in v109. |
| BUG-19 | Medium | Learn card: hero word clipped at top AND touch scroll dead on iOS | v112 — `.review-body` centers its child (overflow clips above the scroll origin) and was never a real iOS scroll surface. `.learn-body` is now its own scroll container (`align-self: stretch` + `overflow-y: auto` + webkit momentum), same pattern as the Explore/Classic bodies that scroll fine on-device. Reported live by owner (two reports). |
| BUG-18 | High | After a mistake, continuing advanced the counter but froze the card | v111 — an Again-retry that resurfaced immediately kept the same React key (`rid`), so the drill never remounted. Cards now keyed `rid#attempt`; `handleDrillGrade` also guards double-grading. Reported live by owner. (Superseded in v112: the in-session retry mechanism itself was removed, ADR-0014.) |
| BUG-3 | Low | Search "中国" ranks "发展中国家" above "中国" | v90 — client-side exact-match partition in `useDictionary.ts` (`search()`) surfaces an exact hanzi hit ahead of substring/compound matches. |
| BUG-5 | Medium | Review: grading "Easy" flashes red border (should be blue/green) | v90 — the picked grade button now takes an `outline` in its own `--grade-color` (`.combined-grade-row .review-btn.is-picked`, `styles.css`); Easy → `--grade-easy` blue. No card-surface red flash. |

## Withdrawn / not-a-bug

*(none yet)*

---

## Details

### BUG-1 · Medium · Deep links broken

Navigating to `#/c/好` or `#/w/你好` (both cold-load and in-page hash
change) does not open an EntitySheet. The hash changes in the URL bar
but the app ignores the `/c/` and `/w/` route patterns — it shows the
home screen. No console errors.

**Where:** `App.tsx` hash router. Cold-load parsing of `location.hash`
**and** the `hashchange` listener both need a handler for these
patterns.

**Reproduce:** Open `https://decobots.github.io/Ai-/#/c/好` in a fresh
tab.

---

### BUG-3 · Low · Search exact-match ranking

Searching "中国" and saving the first result saves "发展中国家"
(developing country) instead of "中国" (China). Substring matches are
preferred over exact ones in the current ranking.

**Where:** `search_words` RPC in
`supabase/migrations/0004_search_words_rich.sql`.

**Fix direction:** Add an `is_exact` tier above the existing prefix /
substring / pinyin / gloss tiers. Exact hanzi match → rank first.

**✅ Fixed (v90):** Resolved client-side instead — `useDictionary.ts`
`search()` partitions an exact-hanzi match to the front of the
hydrated results (stable), so it surfaces first regardless of the
RPC's tiering.

---

### BUG-4 · Cosmetic · Hamburger dismiss quirks

Escape closes the menu but causes a slight layout shift. Outside-click
sometimes does not register on the first tap (mobile).

**Where:** `HamburgerMenu` close handler.

**Fix direction:** Verify the close handler toggles `transform` /
`visibility` rather than `display` (avoids reflow). Add `touchstart`
to the outside-click listener in addition to `click`.

---

### BUG-5 · Medium · "Easy" grade flashes red

When grading a card **Easy**, the card border flashes red — the same
color used for **Again**. Should flash blue (per design tokens
`--grade-easy: #1d4ed8`) or bright green.

**Where:** Likely in `CombinedRecognitionCard` or the shared review
card surface — wherever the border-color transition is bound to the
grade event.

**Fix direction:** Map the flash color to the grade button that was
pressed:
- Again → `var(--grade-again)` (red)
- Hard  → orange (no token yet)
- Good  → `var(--grade-good)` (green)
- Easy  → `var(--grade-easy)` (blue)

**✅ Fixed (v90):** Each grade button now sets `--grade-color` to its
own tier color (`.review-btn-again/-good/-easy` in `styles.css`), and
the picked button takes `outline: 2px solid var(--grade-color)`. There
is no card-surface red flash bound to grading — Easy reads blue
(`--grade-easy`). The `--grade-hard` orange token now exists too.

---

### BUG-6 · High · Retired drill cards starved the review queue

The phoneticTap + componentSound drills were dropped from the launch
screen in v85 (they can never be enabled; stale settings are
scrubbed), but `useReview` kept seeding FSRS cards for them. The rows
were due-immediately, could never be graded, sorted ahead of word
cards (char/component kinds first), and counted as "new" — so they
permanently consumed the 25/day new-card cap. With 25+ such rows, no
new word ever surfaced in review, and the hamburger badge / "N due"
counts were inflated by cards the user could never see.

**✅ Fixed (v95):** seeding removed; `RETIRED_FACETS` filtered on
localStorage load and Supabase reconcile; legacy local rows deleted by
the expected-cards cleanup; the daily-new cap now applies to word
cards only.

---

### BUG-7 · Medium · Combined card's second grade never reached Supabase

`grade()` read its changed-rows list from a variable assigned inside
the `setCards` updater, synchronously after dispatch. React only runs
an updater eagerly for the first dispatch in a tick, so the combined
card's second call (sound facet) always saw an empty list — the grade
persisted to localStorage but the Supabase upsert no-oped, and the
`introducedToday` bookkeeping was skipped. Cross-device, sound-facet
progress silently lagged (localStorage-only state, contra ADR-0001).

**✅ Fixed (v95):** all card-map writes go through a ref-mirrored
`applyCards` helper; see [ADR-0010](docs/decisions/0010-ref-mirrored-cards-map-in-usereview.md).
Cascade credit also now fires once per combined review (meaning facet
only) instead of twice.
