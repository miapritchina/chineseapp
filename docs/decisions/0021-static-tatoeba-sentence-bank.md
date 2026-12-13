# ADR-0021 — Sentence bank: Tatoeba, cut into words at build time, shipped static

**Status:** Accepted · **Date:** 2026-12-13

## Context

Two owner ideas need real sentences: recalling a word's meaning in
context, and practising which words couple (打/接 + 电话). The app had
none — only what the owner builds in Sentence Studio — and the
dictionary lacks most verb–object phrases (接电话, 看电影, 听音乐).
Options: an LLM writing sentences (needs a key holder and billing,
fails offline — the ADR-0018 objection), the owner's own saved
sentences (far too few), or an open corpus.

## Decision

Use Tatoeba's Mandarin sentences that have an English translation.
`scripts/build-sentence-bank.mjs` downloads the exports, converts to
simplified script, keeps short clean sentences, cuts them into words
with jieba and re-cuts anything outside the app's lexicon
(`scripts/sentence-rules.mjs`), then keeps the easiest ≤8 sentences per
word. Output: `public/sentences.json` (~42k sentences, 3.6 MB, ~1.5 MB
gzipped), committed, loaded lazily by `useSentenceBank` the first time
a surface needs it and kept by the service worker's `app-data` cache.

- **Static, not Supabase.** It is public derivable data (ADR-0001
  allows it local), the same shape of choice as `data-chars.json`
  (ADR-0009): no seed job, works offline, ranking by known-word
  coverage runs on the device without sending the saved list anywhere.
- **Segmenter and converter are build-time only.** `@node-rs/jieba`
  and `opencc-js` are devDependencies; neither reaches the browser.
- **Licence: CC BY 2.0 FR.** Each sentence keeps its Tatoeba id and the
  card links to its page (which names the author); the README credits
  the corpus.

## Consequences

- First open of a sentence surface downloads ~1.5 MB once.
- Refreshing the data is a manual script run plus a commit.
- Word cuts are automatic and occasionally wrong; a wrong cut only
  costs a word its sentence or shows an odd word boundary.
- Translations are volunteer-written and loose in places — fine as a
  check on meaning, not as a gloss for a single word.
- Attribution is now a standing obligation for any surface that shows
  a bank sentence.
