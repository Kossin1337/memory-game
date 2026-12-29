# Where the pictures, fonts and icons come from

Every file in this repository that is not code, with its origin and what is
known about its licence. The rule for the last column:

- **ok**: made in this repository (its source or generator is here), or its
  licence file is here.
- **unknown**: supplied with the project without a source or a licence. It may
  well be fine, but nothing in the repository says so. The owner has to check
  before the game is published or sold.
- **replaced** / **removed**: was unknown, is gone now.

Nothing below is a legal opinion. "ok" says where a file comes from, not that
nobody could ever object to it.

## Card art

| Path | What | Origin | Licence | Status |
| --- | --- | --- | --- | --- |
| `public/monsters/*.png` (21) | "monsters" deck | drawn by `scripts/generate-cards.js`, sources in `art/cards/monsters/*.svg` | made here | ok |
| `public/neon/*.png` (21) | "neon" deck | drawn by `scripts/generate-cards.js`, sources in `art/cards/neon/*.svg` | made here | ok |
| `public/freaks/*.png` (21) | "freaks" deck | drawn by `scripts/decks/freaks.js`, sources in `art/cards/freaks/*.svg` | made here | ok |
| `public/trippy/*.png` (21) | "trippy" deck | drawn by `scripts/decks/trippy.js`, sources in `art/cards/trippy/*.svg` | made here | ok |
| `public/images/cover.png` | card back | drawn by `scripts/generate-cards.js`, source `art/cards/cover.svg` | made here | ok |
| `public/images/cover.webp` | old card back, a photo of a starry sky | in the project since its first commits (2023-03-24), no source named | none in the repository | removed, replaced by `cover.png` |
| `public/ghosts/*.png` (21) | "ghosts" deck | drawn by `scripts/decks/ghosts.js`, sources in `art/cards/ghosts/*.svg` | made here | ok |
| `public/vices/*.png` (21) | "vices" deck | drawn by `scripts/decks/vices.js`, sources in `art/cards/vices/*.svg` | made here | ok |
| `public/pixel/*.png` (21) | "pixel" deck | drawn by `scripts/decks/pixel.js`, sources in `art/cards/pixel/*.svg` | made here | ok |
| `public/origami/*.png` (21) | "origami" deck | drawn by `scripts/decks/origami.js`, sources in `art/cards/origami/*.svg` | made here | ok |
| `public/arcana/*.png` (21) | "arcana" deck | drawn by `scripts/decks/arcana.js`, sources in `art/cards/arcana/*.svg` | made here | ok |
| `public/glass/*.png` (21) | "glass" deck | drawn by `scripts/decks/glass.js`, sources in `art/cards/glass/*.svg` | made here | ok |
| `public/ghosts/ghost1.webp` to `ghost21.webp` | old "ghosts" deck | added by the owner as PNG ("Ghost collection added"), later only resized to WebP; no source named | none in the repository | removed, replaced by the deck drawn here |
| `public/images/shroom-1.webp`, `weed-1.webp`, `ciggaretes-1.webp`, `zippo-1.webp`, `cygar-1.webp`, `white-1.webp` | old "drugs" deck, six black pictograms | in the project since its first commits (2023-03-24) as PNG, later only resized to WebP; no source named | none in the repository | removed, replaced by the "vices" deck drawn here |
| `art/cards/**`, `art/icons/**` | vector sources of everything drawn here | written by `scripts/generate-cards.js` | made here | ok |

The decks drawn here were checked card by card for likeness to existing
characters, logos and marks. Cards that came close were redrawn: the one-eyed
monster (was round, green, with small horns), the triangle monster (was
one-eyed), the drop (was a smiling blue teardrop), the pink puff (was a pink
ball with feet), the toaster (had wings), the television (was teal with a
plain face), the melting face (was a yellow smiley), the lips (were red, with
teeth), the mushroom (was red with white spots), and the neon cat (had no
mouth).

The four later decks were made with the same rule. In the pixel deck the
bomb, the coin, the snapping plant and the mushroom hut were designed away
from well-known game sprites (the bomb is grey with one eye and legs, the coin
has a face, the plant is purple, the hut is a house with a door); a slime with
a crown is a common idea of the genre and is drawn here as a green dome with a
fang. In the origami deck the paper plane and the koi were redrawn so that
they are not a known app mark or a known pattern. The stained glass fox is a
plain geometric fox face. The arcana deck uses no tarot compositions and no
religious symbols: its stars have four or eight points, and the hand holds a
star in the palm, not an eye.

Some cards show things that exist as products or as old symbols: a lava lamp,
a melting clock, an eye in a pyramid, a sunset over a grid. They are drawn
from scratch as generic objects and copy no particular picture.

## App icons

| Path | What | Origin | Licence | Status |
| --- | --- | --- | --- | --- |
| `public/icons/icon-192.png`, `icon-512.png` | home screen icon | drawn by `scripts/generate-cards.js`, source `art/icons/icon.svg` | made here | ok |
| `public/icons/maskable-512.png`, `apple-touch-icon.png` | the same without rounded corners | source `art/icons/maskable.svg` | made here | ok |
| `public/favicon.ico` | browser tab icon, 16, 32 and 48px | source `art/icons/favicon.svg` | made here | ok |
| the icons before these | a ghost holding a drink | cut from `public/ghosts` art, whose origin is unknown | none | replaced |
| `public/manifest.webmanifest` | install information | written here | made here | ok |

## Fonts

| Path | What | Origin | Licence | Status |
| --- | --- | --- | --- | --- |
| `public/fonts/kanit-300.woff2` to `kanit-700.woff2` | text font | Kanit, by The Kanit Project Authors | SIL Open Font License 1.1, in `public/fonts/Kanit-LICENSE.txt` | ok |
| `public/fonts/Chopsic.otf` | display font: titles, buttons, numbers | in the project since its first commits (2023-03-24). The file names itself "Chopsic by Chequered Ink", designer Allison James, "2019. All Rights Reserved", http://chequered.ink/ | none in the repository | **unknown**, see below |
| `public/fonts/Origicide.ttf` | not used anywhere | file says "Typeface © Cpr.Sparhelt. 2009. All Rights Reserved" | none | removed |
| `public/fonts/VIMH.otf` | not used anywhere | file says "Voice In My Head by Chequered Ink", 2017, All Rights Reserved | none | removed |
| `public/fonts/VampireWars.otf` | not used anywhere | file says "Typeface © Darrell Flood. 2019. All Rights Reserved" | none | removed |

### The display font

`Chopsic.otf` gives the game its look, so it stays. Its licence could not be
checked from inside this repository: the file only says "All Rights Reserved"
and names its foundry. Many foundries allow free personal use and sell a
licence for anything commercial, and web embedding can be a licence of its
own. **Before the game is published commercially the owner has to look up the
foundry's terms for this font and keep the licence (or the receipt) next to
the font file.**

If it cannot be used: put another font file in `public/fonts`, point `src` of
`mainFont` in `src/app/layout.tsx` at it, and delete `Chopsic.otf`. That one
line sets the CSS variable `--main-font`, which every title, button and
number uses; nothing else names the font. Check the title, the sidebar
buttons and the turn counter afterwards, the letters will have other widths.

## Interface icons

| Path | What | Origin | Licence | Status |
| --- | --- | --- | --- | --- |
| `src/app/components/sidebar/sidebar-navigation/icons/ChartIcon.tsx`, `GemIcon.tsx` | animated chart and gem above the sidebar | drawn here as SVG, animated with CSS | made here | ok |
| `src/app/components/sidebar/sidebar-navigation/gifs/chart.gif`, `diamond.gif` | the animated icons before these | added by the owner on 2024-02-10, no source named; they look like files from an icon service | none | removed, replaced by the two above |
| `src/app/components/game/icons/CloseIcon.tsx`, `SettingsIcon.tsx` | close button, settings gear | drawn here | made here | ok |
| `src/app/components/sidebar/icons/DownArrow.tsx`, `UpArrow.tsx`, `MenuIcon.tsx` | section arrows, menu button | drawn here | made here | ok |
| `src/app/components/sidebar/bottom-menu/icons/JoinIcon.tsx`, `RegisterIcon.tsx` | login and register buttons | drawn here | made here | ok |
| `src/app/components/statistics/AchievementIcon.tsx`, `AwardBadge.tsx` | the icons and badge frames of the awards | drawn here as SVG | made here | ok |
| `src/app/components/wallet/Sparks.tsx`, `SpellIcon.tsx` | the spark of the currency, one sign per spell | drawn here as SVG | made here | ok |
| `src/app/components/game/spells/SpellIcon.tsx`, `src/app/components/shop/icons.tsx` | mana drop, locks, check mark | drawn here as SVG | made here | ok |
| the shapes those six components (all but `MenuIcon`) held before | | path data pasted in on 2023-05-01; it matched well-known open icon sets, but no name or licence came with it | none | replaced |

## Other

| Path | What | Origin | Licence | Status |
| --- | --- | --- | --- | --- |
| `docs/preview.png`, `docs/wild.png`, `docs/cards.png`, `docs/spells.png` | pictures in the README | screenshots of this app and a sheet of its cards | made here | ok |
| sounds, music | none in the repository | | | nothing to check |

Effects on the board (lightning, sparks, shockwaves) are drawn by code in
`src/app/components/game/grid`, there are no picture files behind them.

## For the owner to decide

1. `public/fonts/Chopsic.otf`: check the foundry's licence, see above.

## Keeping this list true

Add a row for every new picture, font or sound. Art belongs in
`scripts/generate-cards.js` or `scripts/decks`, so that its source is in the
repository; anything that comes from somewhere else needs its licence file
next to it.
