# Device matrix end-to-end tests

`run.js` plays the game in Chromium on phones, tablets (both orientations) and
desktop sizes. It is a plain node script, not part of `yarn test`.

## Run

It needs Playwright and Chromium, which are not dependencies of this project
(install them globally, then point `NODE_PATH` at the global `node_modules` if
`require("playwright")` is not found). Test a production build: the service
worker is not registered by `yarn dev`.

```sh
yarn build
yarn start -p 3205
# in another terminal
BASE_URL=http://localhost:3205 node e2e/run.js
```

| Variable      | Meaning                                  | Default             |
| ------------- | ---------------------------------------- | ------------------- |
| `BASE_URL`    | app under test                           | `localhost:3000`    |
| `SHOT_DIR`    | screenshots and `results.json`           | `<tmp>/memory-e2e`  |
| `ONLY`        | regular expression on device names       | all (`pwa` is one)  |
| `SCENARIOS`   | regular expression on scenario names     | all                 |
| `CONCURRENCY` | devices tested in parallel               | `3`                 |

For example `ONLY=iphone SCENARIOS='drawer|modals' node e2e/run.js`, or
`ONLY=pwa` for the manifest and offline check alone.

The exit code is 1 if any check fails. Warnings (cards under 44px on the
densest boards of small phones) do not fail the run.

## Scenarios

- `boards`: all four difficulties: no overflow, cards on screen and uncovered,
  card size, portrait transposition, touch targets
- `game`: tap, mismatch, full win, statistics persist and reset
- `drawer`: the compact layout's sidebar drawer
- `modals`: settings, login and register fit and can be operated
- `rotation`: rotating mid-game keeps the state
- `keyboard`: Tab, arrows, Enter and Space, a full game
- `safearea`: emulated notch and home indicator on iPhones and iPad Pro
- `persistence`: theme and difficulty survive a reload
- `multiplayer`: 2 and 4 players on one device to the end: turns, scores, a
  tie, the summary, names after a reload, back to one player
- `multiplayerFit`: a full table with the longest names on every board
- `multiplayerRoom`: a room between two pages: join, same board, turns,
  a flip out of turn, the host leaving
- `pwa`: manifest, icons, offline reload and play; the first deck is whole
  offline right after the install, another deck once it has been played
- `sound`: nothing audio before the first gesture, which sources a flip, match,
  miss, win, button and dialog start, mute and volume, vibration, no nodes left
  behind (the Web Audio API is wrapped and counted, nobody has to listen)
- `soundlab`: every sound rendered with an `OfflineAudioContext` and measured:
  peak, loudness, length, silence before and after. Desktop sizes only, the
  samples are the same everywhere. Needs `esbuild`, which comes with vitest

The service worker is blocked everywhere except in `pwa`.

## Limits

Only Chromium is used, so the iOS device descriptors check layout, not Safari.
Real notches, on-screen keyboards and installing to the home screen still need
a physical device.
