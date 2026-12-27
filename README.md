# Memory Card Game

A card matching game built with Next.js, React, TypeScript and SCSS.

- four board sizes: 3x4, 4x5, 5x6 and 6x7
- four card decks: ghosts, monsters, neon signs and a small one that covers
  the 3x4 board only
- games, average turns and best time per board, saved in the browser
- ten color themes, four of them neon, each in a dark and a light mode
  (or follow the device)
- lightning on the board: cards near the cursor turn to face it and sparks jump
  between them, a matched pair is struck. Mouse and pen only, off when the
  device asks for less motion, and there is a switch in the settings
- playable with mouse, touch or keyboard

![themes and board effects](docs/preview.png)

![all cards](docs/cards.png)

## Cards

The monsters and neon decks are drawn by `scripts/generate-cards.js`: each card
is an SVG (kept in `art/cards`) turned into a 400px WebP in `public`. To change
or add a card, edit the script and run `node scripts/generate-cards.js`, then
add the new file to `src/game/config.ts` and to the list in `public/sw.js`.

## Themes

Colors are in `src/app/_themes.scss`, one entry per theme with a dark and a
light variant; add the name to `THEMES` in `src/game/config.ts` (and to the
same list in `e2e/run.js`) and it shows up
in the settings. Surfaces (page, panels, overlays) are variables in
`src/app/index.scss`. The device tests check that every theme is readable in
both modes.

## Running it

```bash
yarn install
yarn dev
```

## Checks

```bash
yarn test
yarn typecheck
yarn lint
yarn build
```

## Layout

- `src/game` - rules, settings and statistics, no React
- `src/hooks` - `useMemoryGame` and `useStatistics`
- `src/app/components` - the interface

## Devices

Works on phones, tablets and desktop, in portrait and landscape. Below 900px
wide or 500px tall the sidebar becomes a drawer. It can be installed to the
home screen and plays offline after the first visit.

`yarn test:e2e` runs the device tests, see `e2e/README.md`.

## Ideas, not built yet

- accounts: saved progress, reset and delete account
- unlocking cards: two sets free, more through quests or watching ads
- quests, e.g. five Easy wins in a row under 10 turns
- a background and mode per deck
