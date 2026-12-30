# Design system

The rules behind every screen since v174
([ADR-0024](../decisions/0024-characters-first-design.md)). Values live in
`src/styles.css`; Storybook shows the components.

## Principles

1. **The characters are the design.** They are the largest thing on the
   screen, with red pinyin above, grey in drills, games and lessons. Hide the pinyin only while a drill tests
   it. Never use a character as an ornament or an icon.
2. **Space instead of boxes.** No outlines, cards, fills or shadows. What
   belongs together stands close; unrelated things stand apart. Everything
   aligns to one 22-unit margin.
3. **No noise.** No counters outside Stats, no titles that repeat what the
   page shows, no hints that explain the obvious. Drill instructions sit
   behind "?".
4. **Keep content in place.** Prefer a longer page to a link. An arrow
   always opens another page; a caret always opens a choice.
5. **Never cut the dictionary.** A word page shows all meanings. Lists may
   show the first one.

## Colour

Four colours, each with its own meaning. Light and dark values are in
`:root`.

| Token | Means |
|---|---|
| `--ink` / `--bg` | text and page |
| `--mut` | secondary text, pinyin in drills, games and lessons |
| `--dim`, `--line` | inactive characters, the few lines that remain (fields, tree) |
| `--red` | pinyin outside practice, the accent, a wrong answer |
| `--gold` | what is being asked, the current pick, a saved star |
| `--green` | a right answer, also where it fills the gap in the question |
| `--role-meaning`, `--role-sound` | clay and blue, only for lines and labels in "Made of" |

## Type

- `--font-hanzi`: LXGW WenKai GB, or the typeface picked in the menu.
  `.zh` applies it.
- `--font-text`: Cormorant Garamond (`TextSerif`). Italic for pinyin.
- One layout unit, `--u`, is 1/393 of the screen width, capped at 430 px.
  On short screens drills and games use a smaller one so a question stays
  in view.
- Character sizes are numbers in units, passed through `zhSize`
  (`lib/hanzi.ts`): 330 alone in a drill, 218 for a character page, 84 in
  grids, 64 in search results, 42 in lists. `fitSize` fits a word on one
  line and `fitLines` a sentence on three.
- Pinyin grows with its character (`pinyinSize`), 19 to 34 px.

## Building blocks

| Component | Use |
|---|---|
| `Entity` | Any character or word: pinyin, characters, optional first meaning, a tone (gold, right, wrong, off) |
| `EntityPage` | The page for a word, character or component: `WordHero`, `MadeOf`, `WordConnections` |
| `WordList` | Small rows with arrows |
| `SentenceLine` | A sentence set large, never breaking a word |
| `ui/PageHeader`, `ui/DrillShell` | Top of every full page: back on the left, quiet controls on the right |
| `ui/GradeButtons` | Forgot / Knew it / Confident, the same words everywhere |
| `ui/Gloss` | Meanings on the answer side of a card |
| `ui/SelectWord` | A choice behind one red word |
| `ui/EmptyState` | Nothing here, and why |
| `ui/Icon` | The line icons |
| `SearchBar` | The search field. A field always has its icon and underline |
| `TabBar` | Words, Practice, Read |

CSS classes shared by pages: `.shell` (a tab), `.page` (a full page over
it), `.grid`, `.row`, `.btn`, `.icon`, `.h` (quiet heading), `.py`, `.zh`.

## Layout and motion

- Tap targets are at least 44 px. Answer options leave 60 units between
  rows. When any option is longer than one character, the options stand in
  one column.
- Tabs scroll the document; every other page is its own scroll surface, so
  a tab keeps its place underneath.
- Motion only answers an action: a card following the finger, a shake for
  a wrong pair (off under `prefers-reduced-motion`).
