# ADR-0023 — Dao page: only Hatcher's wording, imported privately from the PDF

**Status:** Accepted · **Date:** 2026-12-24 · Supersedes [ADR-0022](0022-dao-text-and-translations.md)

## Context

The owner wants the page to be Bradford Hatcher's _Laozi_ PDF made
interactive: his meaning for each occurrence of a character, his
translation, his footnotes. The substitutes written for v170 (own English,
own glosses, Legge) were rejected. The PDF is all rights reserved, and this
repository and the site are public.

## Decision

- The page shows **no English of ours**. Until the PDF is imported a line is
  its characters and pinyin.
- The reader picks their own copy of the PDF. `lib/pdfItems.ts` (pdf.js,
  loaded on demand) extracts positioned text on the device and
  `lib/hatcher.ts` reads the book out of its fixed columns. The file itself
  is never uploaded.
- The extracted text is one private row per user, `user_daodejing_book`
  (RLS, owner only), with a compressed offline copy in `localStorage`. It
  must never appear in this repo: not in fixtures, stories or PR text.
- The PDF's Chinese fonts don't map to Unicode, so characters come from the
  Mathews dictionary number printed beside each one
  (`scripts/daodejing/mathews.txt`, a table of facts).

## Consequences

- Imported lines follow the PDF's clauses, ids `<chapter>.<letter>` (e.g.
  `1.b`). Marks made before the import carry over by aligning characters.
- The parser fits this one PDF; any other file is refused.
- One misprint is corrected in `lib/daodejing.ts` (80e, 徒 → 徙).
