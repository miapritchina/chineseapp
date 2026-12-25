# Product specs

UX redesign work, QA findings, and owner interviews. Status of each
doc is called out below — some are active specs being implemented,
others are reference snapshots.

## Active specs

These describe work the project intends to do. Treat as authoritative
until superseded.

- **[`exercise-system-rebalance.md`](exercise-system-rebalance.md)** —
  Aug 16 2026. Review of the drill system's proficiency imbalance
  (weak-evidence grades leaking across FSRS rows) + staged fix plan:
  cluster grading, Sift/production exclusion, percent scoring for
  auto-graded drills (mapped to FSRS ratings at the boundary),
  cascade bookkeeping, audio-first drill. **Stages 1–4 built
  Aug 16 2026; stage 5 in TODO P2.**

- **[`recognition-drills.md`](recognition-drills.md)** — July 2026
  drill candidates; drills 1–4 (new-word inference, reverse
  recognition, masked-char cloze, family sweep) shipped in v98,
  5–6 remain backlog.

## Reference

The current design is
[ADR-0024](../decisions/0024-characters-first-design.md) and
[DESIGN-SYSTEM.md](../design-system/DESIGN-SYSTEM.md). These describe the
app before v174:

- **[`explore-page.md`](explore-page.md)** — the Explore page (v109),
  merged into Words in v174.

- **[`chinese-app-ux-redesign.md`](chinese-app-ux-redesign.md)** — the May
  2026 redesign that introduced `<Entity>`.

- **[`qa-fix-prompt.md`](qa-fix-prompt.md)** — v84 QA findings.

- **[`card-type-catalog.html`](card-type-catalog.html)** — Visual
  inventory of every existing card type (M1–M16) and the proposed
  `<Entity>` variants (P1–P5), with the M→P mapping table. Open in a
  browser. The redesign spec links here.

- **`Chinese_App_QA_Report.pdf`** — Full QA report (48 tests across v84).
  Source for the issues called out in `qa-fix-prompt.md`.
