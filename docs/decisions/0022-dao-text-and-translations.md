# ADR-0022 — Dao page: received text, own glosses, no copyrighted translation

**Status:** Superseded by [ADR-0023](0023-dao-book-private-import.md) · **Date:** 2026-12-24

## Context

The owner asked for a 道德经 page based on an earlier three-chapter
reader and on Bradford Hatcher's word-by-word *Laozi* PDF, with the
PDF's translation under each line. The PDF is "Copyright © 2009, All
Rights Reserved" and grants no reuse. This repository and the deployed
site are public, so committing its text would republish it.

## Decision

- Take the PDF's **method** (every character with its classical
  senses, plus where else it occurs), not its text. The page links to it.
- `scripts/daodejing/` holds the sources: `text.txt` (received Wang Bi
  text, one line per row, with a plain-English line written for this
  app), `glosses.txt` (classical senses for all 802 characters, written
  for this app) and `legge.txt` (James Legge 1891, public domain, from
  Project Gutenberg #216).
- `scripts/build-daodejing.mjs` turns them into `public/daodejing.json`.
  Simplified forms come from `opencc-js` at build time. A reading that
  differs from a character's first gloss is marked in the text: 惡(wù).
- Finished lines live in `user_daodejing_lines`, keyed
  `<chapter>.<line>`; an unmark is stored as `done = false` so the newer
  action wins across devices.

## Consequences

- The English and glosses are ours to correct; edit the sources and
  rerun the script.
- Re-cutting a chapter's lines shifts the ids after the cut and with
  them the owner's marks. Treat line breaks as fixed once shipped.
- Hatcher's own wording could only appear privately (text the owner
  supplies, stored under their account), never in the repo.
