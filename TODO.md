# TODO

Active work and planned features. Bugs live in [`BUGS.md`](BUGS.md);
shipped items move to [`CHANGELOG.md`](CHANGELOG.md).

Priority: **P0** (do now) · **P1** (next) · **P2** (planned) ·
**P3** (someday / deferred)

---

## P0 — now

*(nothing)*

## P1 — next

| Item | Notes |
|---|---|
| **Two-door reorganization** (after ~3 weeks of PostHog data, ≈ mid-Dec 2026) | Agreed shape ([ADR-0019](docs/decisions/0019-measure-usage-before-reorganizing.md)): Practice = one **▶ 5 minutes** button (a short finite session absorbing Review, Just start, Flashcards, Focus, Learn; drill toggles + size move to Settings; ends with a "what you gained" summary) + **Games** trimmed to ~3 games by usage. Also: a 20-second intro card right after saving a word; Sift → a "too easy" swipe inside the session; Compare data to the owner's baseline guesses in the ADR first. |

## P2 — planned

| Item | Notes |
|---|---|
| **Remaining drill candidates** — audio-first + speed sprint | Drills 1–4 shipped v98 ([spec](docs/product/recognition-drills.md)). Left: **audio-first** (TTS-only prompt → pick the hanzi; fold into ReverseRecognitionCard as a prompt mode; doubles as [rebalance stage 5](docs/product/exercise-system-rebalance.md) — grades `soundRecognition` via the percent path) and **speed sprint** (timed binary pass over reps>0 cards, no FSRS writes). |
| Audio still lags on iOS? (follow-up to v153) | The v153 warm-up assumes an `<audio>` request is served from the service worker's `tts-audio` cache. WebKit has historically not routed media-element requests through the SW, and the endpoint sends no cache headers, so on iOS the warm fetch may not be reused. If cards 2+ still lag on device: play from an `Audio` element preloaded during the warm-up, or serve the MP3s through our own origin (Supabase edge function) with cache headers + CORS, which would also allow blob playback. |
| Cross-device deletion propagation | Tombstone column or "wholesale replace" pass. [Open work in ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md#open-work--explicitly-deferred). |
| Partners game: widen the data | Shipped v169 with 221 nouns (verb + noun pairs seen ≥3 times in ~61k sentences). Not covered: one-character nouns (吃饭, 喝水, 开车 — single dictionary words, so the corpus never shows them apart), measure words (一本书 / 一张纸 — the dictionary's `CL:` field has them ready), and 过-type partners (过生日) dropped by the verb test. A bigger corpus or a hand-checked list would lift the count. |
| Sentence pinyin: polyphones | Pinyin over sentence words is the dictionary's citation reading per word, patched for ~55 common one-character words (`RUNNING_READING` in `lib/sentences.ts`). Rarer polyphones can still show the wrong reading; a build-time pinyin pass (e.g. `pinyin-pro`) stored per sentence would fix it at the cost of file size. |
| **Sentence bank — remaining surfaces** | The bank and the Context game shipped v168 ([ADR-0021](docs/decisions/0021-static-tatoeba-sentence-bank.md)). Left from the original request (grammar-practice research, 2026-09): example sentences on the word page ranked by known-word coverage, and an i+1 drill (sentences of saved words + exactly one new). |
| Context game: sentence audio in the good voice | Youdao's `dictvoice` returns 500 for most whole sentences, so the card autoplays only the marked word and the 🔊 sentence button falls back to the device voice (Partners has the same limit for phrases without a recording: it then plays the verb alone). Options: an own-origin TTS endpoint, or pre-generated audio for the bank. |
| **Grammar points as first-class content** | Owner request (same research). Backbone: official HSK 3.0 grammar lists ([krmanik/HSK-3.0](https://github.com/krmanik/HSK-3.0), JSON). Richer explanations + tagged example sentences: Chinese Grammar Wiki dumps ([krmanik/Chinese-Grammar](https://github.com/krmanik/Chinese-Grammar)) — **CC BY-NC-SA: adopting it permanently forecloses monetizing; needs an ADR**. Surface as Learn lesson cards + link to sentence-bank sentences exhibiting each pattern. |

## P3 — someday

| Item | Notes |
|---|---|
| `scripts/verify-chinese.mjs` is out of date | A hand-run browser script from before v90 that looks for screens that no longer exist. Rewrite it against the current pages or delete it. |
| Reading-tap incidental review | Tap a char in a reading view → soft Again. Needs a reading surface first. |
| Multi-char production drill | Chain Hanzi Writer quizzes across all chars of a saved word at ✒ Wrote tier. |
| FSRS optimizer | Train custom params from the review log. Wait until ~1000 reviews. `@open-spaced-repetition/binding`. |

## Deferred / cut

| Item | Why |
|---|---|
| Tone-colored pinyin | Explicitly cut from the original brief. |

---

## Conventions

- One line per item in the table. Detail can go inline or link to a
  doc.
- When starting work on an item, no need to move it between
  priorities — change priorities only when external priority changes.
- When done, **remove from this file** and add a `CHANGELOG.md` entry
  in the same commit.
- When a new ADR is needed for the work, write it under
  `docs/decisions/` and link from the TODO entry.
