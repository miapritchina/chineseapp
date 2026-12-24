# Chinese-character learning app

Mobile-first web app for learning Chinese characters — search,
decomposition tree, four-tier status model, FSRS-scheduled review.
Live at https://miapritchina.github.io/chineseapp/.

One React app: search, saved-words shelf, SRS review drills, the
Explore browser (words ↔ characters ↔ components), a 三字经 reader,
a 道德经 study page, and a sentence composer.

## Stack

- React + TypeScript + Vite for the main UI
- Supabase (Postgres + RLS) for dictionary + user-private state
- `ts-fsrs` for spaced-repetition scheduling
- `hanzi-writer` (CDN) for stroke animation + production drills

## Quick start

```bash
npm ci
npm run dev      # Vite dev server with HMR
npm run build    # writes dist/
npm test         # ~105 headless cases across scripts/test-*.mjs
```

## Documentation

The project's documentation lives in two places:

- **`CLAUDE.md`** (repo root) — file-tree reference and the working
  agreement for Claude Code (workflow, communication, doc-sync rules).
  Read this first if you're picking up the project.
- **[`docs/`](docs/INDEX.md)** — everything else, organized:
  - [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md) — how the app is shaped
  - [`docs/decisions/`](docs/decisions/INDEX.md) — ADRs (the *why* for specific calls)
  - [`docs/design-system/`](docs/design-system/INDEX.md) — tokens, type scale, component inventory
  - [`docs/product/`](docs/product/INDEX.md) — UX redesign spec, QA findings, card-type catalog
  - [`docs/archive/`](docs/INDEX.md) — historical handoff prompts

## Deployment

`.github/workflows/pages.yml` runs on every branch: its `build` job
tests and builds Vite + Storybook, so a red check is a real failure.
Only `claude/main` runs the `deploy` job that publishes to GitHub
Pages. Supabase
migrations apply automatically on pushes that touch
`supabase/migrations/**`.

## License

Unspecified.

## Data credits

- Example sentences (`public/sentences.json`) are from
  [Tatoeba](https://tatoeba.org), licensed
  [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/). Each
  sentence carries its Tatoeba id; the app links to the sentence's page,
  which names its author. The sentences were converted to simplified
  script and cut into words.
- Dao page fonts: [LXGW WenKai TC](https://github.com/lxgw/LxgwWenkaiTC)
  (subset) and [Cormorant Garamond](https://github.com/CatharsisFonts/Cormorant),
  both under the [SIL Open Font License 1.1](https://openfontlicense.org/).
