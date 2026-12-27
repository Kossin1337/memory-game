# Memory Card Game

A card matching game built with Next.js, React, TypeScript and SCSS.

- four board sizes: 3x4, 4x5, 5x6 and 6x7
- six card decks of 21 cards each, all drawn for this game: ghosts, monsters,
  neon signs, trippy patterns, freaks and vices
- games, average turns and best time per board, saved in the browser
- ten color themes, four of them neon, each in a dark and a light mode
  (or follow the device)
- board effects in three levels, chosen in the settings:
  - calm: cards near the cursor turn to face it, lightning plays around it and
    strikes a matched pair
  - wild (the default): cards hang on loose springs and are thrown onto the
    board, a click or tap sends a shockwave over it, bolts fork and spit
    sparks, a foil sheen follows the cursor, matches in a row are a combo
    that rattles the board, a miss is shaken off, an idle board crackles and
    a win ends in a storm with fireworks
  - off, which is also what a device that asks for less motion gets
- playable with mouse, touch or keyboard

![wild board effects](docs/wild.png)

![themes and board effects](docs/preview.png)

![all cards](docs/cards.png)

## Cards

Every deck is drawn by `scripts/generate-cards.js`: monsters and neon in the
script itself, ghosts, trippy, freaks and vices in `scripts/decks`. Each card is an SVG (kept
in `art/cards`) turned into a 400px PNG in `public`. The same script draws the
card back and the app icons. To change or add a card, edit its drawing and run
`node scripts/generate-cards.js` (or `node scripts/generate-cards.js trippy`
for one deck, `cover` or `icons` for those), then add a new file to
`src/game/config.ts` and to the list in `public/sw.js`. A new deck is one more
file in `scripts/decks`.

The browser only draws the pictures. `scripts/png.js` reduces each one to 256
colors and packs it, so the files are about as small as WebP was: there is
nothing to install for it.

Where every picture, font and icon comes from is listed in `docs/ASSETS.md`.

## Effects

`src/app/components/game/grid/boardEffects.ts` runs everything that moves on
the board apart from the flip: one pointer listener, one canvas and a spring
per card, written straight to the DOM. The loop stops when the board is still.
The geometry and the springs are plain functions in `lightning.ts`, with unit
tests.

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
home screen and plays offline after the first visit: the deck a new player
starts with right away, every other deck once it has been played.

`yarn test:e2e` runs the device tests, see `e2e/README.md`.

## Playing together

Two to four players can share one device: PLAYERS in the sidebar. A match
scores and the player goes again, a miss passes the turn. "Play together"
also opens a room for tabs and windows of the same browser. Playing across
devices needs a server, which this project does not have:
`docs/MULTIPLAYER.md` describes the protocol and what such a server must do.

## Ideas, not built yet

- accounts: saved progress, reset and delete account
- unlocking cards: two sets free, more through quests or watching ads
- quests, e.g. five Easy wins in a row under 10 turns
- a background and mode per deck
