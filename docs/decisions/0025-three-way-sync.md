# ADR-0025 — Sync with three copies, and never write before reading

**Status:** Accepted · **Date:** 2026-12-26

## Context
Every synced hook compared two copies, the device's and Supabase's, and
uploaded whatever the cloud lacked. Two copies can't tell "removed on
another device" from "never uploaded", so removed words came back. A failed
upload was never tried again. Review cards had a worse case: a new device
made blank cards for the saved words and could upload them over real
progress. Queries were read in one answer, and Supabase cuts every answer at
1000 rows, so large accounts looked smaller than they were. Signing in to
another account uploaded the first account's words into it.

## Decision
- **Lists the user edits** (saved words, saved sentences) go through
  `useCloudMap`. It stores a third copy, `base`: what the cloud held at the
  last sync. `mergeWithCloud` compares all three: a row equal to `base` on
  one side and gone on the other was deleted there; a row that differs from
  `base` is a change to send. A failed write leaves `base` as it was, so the
  next sync sends it again. A change beats a deletion.
- **Review cards** (`useReview`) are never deleted, so they need no `base`:
  more answers win, then the later one. Nothing is written until the
  account's cards have been read, and new cards use insert-only writes that
  leave an existing row alone.
- **Reads** go through `selectAll`: page by page, and a failed page fails
  the whole read. A partial list never counts as the list.
- **The device copy has an owner** (`claimCache`). Another account signing
  in clears it and reloads. Data from before the first sign-in joins the
  first account.

## Consequences
- Cards of a word that is no longer saved stay stored but aren't asked.
  Saving the word again brings its progress back.
- A word marked on one device and removed on another at the same time stays.
- Changes made offline on a shared device are lost if another account signs
  in there before they are sent.
- The saved list is stored under a new key, `chinese.saves.v3`; the old keys
  are read once.
