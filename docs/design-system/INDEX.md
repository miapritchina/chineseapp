# Design system

- **[`DESIGN-SYSTEM.md`](DESIGN-SYSTEM.md)** — the rules: principles,
  colour, type, building blocks.
- **Storybook** (`npm run storybook`, deployed at `/chineseapp/storybook/`)
  — the real components against fixture data, and a gallery of the live
  tokens. Stories live next to their components; shared fixtures are in
  `.storybook/`.

## Sync rule

`src/styles.css` holds the only copy of every value. Change
`DESIGN-SYSTEM.md` in the same commit when a rule, a token or a shared
component changes.
