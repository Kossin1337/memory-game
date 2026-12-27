# Memory Card Game

A card matching game built with Next.js, React, TypeScript and SCSS.

- four board sizes: 3x4, 4x5, 5x6 and 6x7
- two card decks (the small one covers the 3x4 board only)
- games, average turns and best time per board, saved in the browser
- five color themes
- playable with mouse, touch or keyboard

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
