# ADR-0024 — Characters first: one quiet design for every screen

**Status:** Accepted · **Date:** 2026-12-25

Supersedes the word-page part of
[ADR-0018](0018-pregenerated-mnemonic-seeds.md) (mnemonic starters).

## Context

The owner liked what the app does but not how it looked: characters too
small, empty space, too many outlines, cards and counters. Every screen
was redrawn on a canvas, reviewed with comments, and approved
(2026-12-25).

## Decision

- **Characters fill the screen, each with its pinyin above it, in red.**
  Only a drill that tests the reading hides it, until the answer. A
  character is never decoration.
- **No boxes, outlines or cards.** Space groups things. Type size and four
  colours carry the rest: red is the accent, pinyin and a wrong answer,
  gold is the question, green is a right answer, grey is secondary.
- **No counters outside Stats.** Drills show no progress bar, tabs no badge.
- **Three tabs: Words, Practice, Read.** Explore is no longer a page:
  Words has two halves, Words and Components, and a word or character page
  carries its connections under the scroll.
- **One page per word, character or component** (`EntityPage`): the
  characters, the word type, every meaning in the dictionary, "Made of"
  (the full tree, in place), then other words. An arrow always opens
  another page.
- **The story / "Make it stick" section is gone** with its seed file. The
  `user_mnemonics` table and its rows stay (migrations are additive only).
- **Sizes are in units of a 393-wide phone** (`--u`), so every phone shows
  the same layout, scaled.
- **Typeface: LXGW WenKai GB 1.530** for characters, Cormorant Garamond for
  text, both OFL, self-hosted and subset (`src/fonts.css`). WenKai *TC*,
  used on the Dao page until v173, draws Taiwan forms, which look wrong in
  simplified text.

## Consequences

- Fewer things fit on a screen, so pages are longer. That is intended.
- The character font comes in five parts and only the parts a page needs
  are fetched. The first covers the most common characters and is
  preloaded; the service worker keeps them all.
- New screens follow
  [DESIGN-SYSTEM.md](../design-system/DESIGN-SYSTEM.md); anything that
  needs a border or a badge is a sign to rethink the layout.
