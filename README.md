# Memory Card Game

A card matching game built with Next.js, React, TypeScript and SCSS.

- seven board sizes: 3x4, 4x5, 5x6 and 6x7, and three big boards with
  spells: 7x8, 8x9 and 9x10
- ten card decks of 21 cards each, all drawn for this game: ghosts, monsters,
  neon signs, trippy patterns, freaks, vices, pixel art, origami, stained
  glass and fortune cards. A deck can be looked into in the shop, and a switch
  in the deck list deals another of your decks with every new game
- a score and one to three stars for every game, records per board, a history
  of the last 50 games and a statistics screen with charts, all saved in the
  browser
- 75 awards in ten categories, common to legendary, eight of them secret
- sparks: a currency paid for awards and finished games, and a shop that
  sells decks, boards and spells for it
- five spells for the big boards, paid with mana, that evolve as they are cast
- a daily challenge: one board a day, the same for everybody, with a result
  to share
- two to four players on one device, and rooms between tabs of one browser
- sound effects and vibration, made by code: there are no audio files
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

![spells on the biggest board, the shop and the awards](docs/spells.png)

## Cards

Every deck is drawn by `scripts/generate-cards.js`: monsters and neon in the
script itself, the other eight in `scripts/decks`. Each card
is an SVG (kept in `art/cards`) turned into a 400px PNG in `public`. The same
script draws the card back and the app icons. To change or add a card, edit
its drawing and run
`node scripts/generate-cards.js` (or `node scripts/generate-cards.js trippy`
for one deck, `cover` or `icons` for those), then add a new file to
`src/game/config.ts` and to the list in `public/sw.js`. A new deck is one more
file in `scripts/decks`, a list in those two files and a price in
`src/game/shop.ts`.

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

- `src/game` - rules, settings, statistics, score, achievements, the daily
  challenge, sparks and the shop, spells and the room protocol
  (`src/game/multiplayer`), no React
- `src/hooks` - `useMemoryGame`, `useStatistics`, `useTable` (who plays) and
  `useGameEvents` (what just happened in a game, for sound and the like)
- `src/app/sound` - the synthesiser
- `src/app/components` - the interface

## Devices

Works on phones, tablets and desktop, in portrait and landscape. Below 900px
wide or 500px tall the sidebar becomes a drawer. It can be installed to the
home screen and plays offline after the first visit: the deck a new player
starts with right away, the other decks a few seconds later in the background
(a few megabytes; not on a device that asks to save data, where a deck is
kept once it has been played).

`yarn test:e2e` runs the device tests, see `e2e/README.md`.

## Statistics

A finished solo game is scored (`src/game/score.ts`): 100 per pair and a
bonus for matches in a row, less 12 per miss and 2 per second. Stars depend on
misses only. `src/game/statistics.ts` keeps the records, the history and the
runs of days played under one key in `localStorage`; older saved data is read
and kept. Achievements are in `src/game/achievements.ts`, each one a small
function over the statistics.

The daily challenge (`src/game/daily.ts`) deals a 5x6 board from the date, so
it is the same on every device without a server. The first finish of the day
counts, later ones are practice.

## Sound

Every sound is synthesised in the browser with the Web Audio API: no audio
files, samples or borrowed tunes. `src/app/sound/engine.ts` owns one
`AudioContext` (created on the first tap, click or key press, asleep while the
page is hidden), a master volume and a limiter; `recipes.ts` holds the sounds:
flip, match (its pitch climbs with the streak and sparkles from combo x3),
miss, deal, win, the wild board's shockwave and crackle, button and dialog
blips, a turn chime and an achievement jingle.

- Mute with the speaker button next to the settings cog; volume and vibration
  are in the settings. Phones that can vibrate pulse on a match, a miss and a
  win, never when the device asks for less motion.
- To add a sound, follow the steps at the top of `engine.ts`, then run the
  `soundlab` device test: it renders every sound offline and checks loudness,
  clipping, length and silence before and after.

## Awards and sparks

There are 75 awards (`src/game/achievements.ts`) in ten categories: Journey,
Mastery, Speed, Streaks, Boards, Collector, Daily, Spells, Together and
Secret. Every award is common, rare, epic or legendary; seven are legendary.
The eight secret ones show "???" and a hint until they are unlocked.

Sparks are the currency (`src/game/wallet.ts`, `src/game/rewards.ts`):

- an award pays 20, 40, 100 or 250 sparks by its rarity, once: 5,230 in all
- a finished solo game pays stars x pairs / 3, from 2 on the smallest board
  up to 45 for three stars on the biggest
- the first daily challenge of a day pays 25 more

The shop (`src/game/shop.ts`, the gem in the sidebar or the balance in the
header) sells eight of the ten decks, the two biggest boards and three of the
five spells, about 5,550 sparks together: a little more than the awards pay,
the rest comes from playing. The picture of a deck in the shop opens all of
its cards. Sparks and purchases are kept apart
from the statistics: "Reset All Statistics" leaves them alone, and an award
unlocked a second time is not paid again. A player from before the shop
keeps every deck already played.

## Spells and big boards

Three boards are bigger than the rest: MEGA (7x8), GIGA (8x9) and TITAN
(9x10). They need more cards than a deck has, so they borrow from the other
decks. GIGA and TITAN are bought in the shop. On these boards you have spells.

Pairs fill your mana (up to 100, you start with 30). A pair gives 10, and
more for every match in a row. Spells cost mana:

- Glimpse (30): shows a card and its neighbours for a moment.
- Ward (35): your next miss does not count.
- Echo (20): tells where the twin of a card hides.
- Chain Lightning (50): strikes a card and its twin, the pair is found.
- Supernova (80): every hidden card flashes up at once.

Glimpse and Ward are yours from the start, the others are sold in the shop.
A spell you cast often evolves: after 5 casts it is tier II, after 15 tier
III, and each tier does more (`src/game/spells.ts` says what, and
`src/game/casting.ts` does it).

Press a spell, then a card, for the spells that need one. Keys 1 to 5 do the
same, Escape puts a spell down. On a phone a big board keeps its cards large
enough for a finger and scrolls one way instead of shrinking.

Spells also work in rooms: every player has mana of their own, and the host
checks every cast.

## Playing together

Two to four players can share one device: PLAYERS in the sidebar. A match
scores and the player goes again, a miss passes the turn. "Play together"
also opens a room for tabs and windows of the same browser. Playing across
devices needs a server, which this project does not have:
`docs/MULTIPLAYER.md` describes the protocol and what such a server must do.

## Ideas, not built yet

- accounts: saved progress, reset and delete account
- a server for rooms, so friends can play from their own devices
- a background and mode per deck
