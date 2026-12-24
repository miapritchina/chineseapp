# ADR-0023 — Dao page: only Hatcher's wording, imported once into the owner's account

**Status:** Accepted · **Date:** 2026-12-24 · Supersedes [ADR-0022](0022-dao-text-and-translations.md)

## Context

The owner wants the page to be Bradford Hatcher's _Laozi_ PDF made
interactive: his meaning for each occurrence of a character, his
translation, his footnotes. The substitutes written for v170 (own English,
own glosses, Legge) were rejected. The PDF is all rights reserved, and this
repository and the site are public.

## Decision

- The page shows **no English of ours**. Without the book a line is its
  characters and pinyin.
- The text is extracted **once**, outside the app: the hand-run "Import
  Laozi" workflow downloads the PDF, `scripts/laozi-parser.mjs` reads the
  book out of its fixed columns, and `scripts/import-laozi.mjs` stores it as
  one private row for the owner, `user_daodejing_book` (RLS, owner only).
  No parser and no upload in the app (v171 briefly had both).
- The app reads that row and keeps a compressed offline copy in
  `localStorage`. The text must never appear in this repo or its public
  Actions logs: not in fixtures, stories or PR text.
- The PDF's Chinese fonts don't map to Unicode, so characters come from the
  Mathews dictionary number printed beside each one
  (`scripts/daodejing/mathews.txt`, a table of facts).

## Consequences

- Imported lines follow the PDF's clauses, ids `<chapter>.<letter>` (e.g.
  `1.b`). Marks made before the import carry over by aligning characters.
- Other accounts see only the Chinese; the import writes to the account with
  by far the most saved words and stops if that is ambiguous.
- The parser fits this one PDF; anything else is refused.
- One misprint is corrected in `lib/daodejing.ts` (80e, 徒 → 徙).
