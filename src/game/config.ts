export const DIFFICULTIES = [
  { id: "easy", label: "EASY", rows: 3, cols: 4 },
  { id: "casual", label: "CASUAL", rows: 4, cols: 5 },
  { id: "hard", label: "HARD", rows: 5, cols: 6 },
  { id: "ultra", label: "ULTRA", rows: 6, cols: 7 },
] as const;

export type Difficulty = (typeof DIFFICULTIES)[number];
export type DifficultyId = Difficulty["id"];

const ghosts = Array.from(
  { length: 21 },
  (_, i) => `/ghosts/ghost${i + 1}.webp`
);

const drugs = ["shroom", "weed", "ciggaretes", "zippo", "cygar", "white"].map(
  (name) => `/images/${name}-1.webp`
);

/* drawn by scripts/generate-cards.js */
const monsters = [
  "cyclops",
  "grump",
  "triclops",
  "drip",
  "spike",
  "fluff",
  "wedge",
  "stalks",
  "yeti",
  "slime",
  "bat",
  "octo",
  "golem",
  "flame",
  "cactus",
  "egg",
  "spider",
  "puffer",
  "snowball",
  "imp",
  "mop",
].map((name) => `/monsters/${name}.webp`);

const neon = [
  "heart",
  "bolt",
  "star",
  "cocktail",
  "cactus",
  "moon",
  "diamond",
  "crown",
  "skull",
  "cherries",
  "anchor",
  "eye",
  "key",
  "note",
  "cat",
  "cloud",
  "rocket",
  "planet",
  "flame",
  "pizza",
  "icecream",
].map((name) => `/neon/${name}.webp`);

const trippy = [
  "spiral",
  "rings",
  "tunnel",
  "sunburst",
  "checker",
  "chevrons",
  "waves",
  "halftone",
  "honeycomb",
  "diamonds",
  "pinwheel",
  "lava",
  "drips",
  "eye",
  "mushroom",
  "smiley",
  "daisy",
  "lips",
  "pyramid",
  "sunset",
  "lightning",
].map((name) => `/trippy/${name}.webp`);

const freaks = [
  "ufocow",
  "brainjar",
  "eyewalker",
  "toaster",
  "banana",
  "donut",
  "tv",
  "angler",
  "hotdog",
  "cupcake",
  "avocado",
  "lavalamp",
  "dice",
  "snail",
  "chili",
  "tooth",
  "clock",
  "burger",
  "bomb",
  "cheeseghost",
  "sushi",
].map((name) => `/freaks/${name}.webp`);

export const DECKS = [
  { id: "ghosts", label: "GHOSTS", images: ghosts },
  { id: "monsters", label: "MONSTERS", images: monsters },
  { id: "neon", label: "NEON", images: neon },
  { id: "trippy", label: "TRIPPY", images: trippy },
  { id: "freaks", label: "FREAKS", images: freaks },
  { id: "drugs", label: "DRUGS", images: drugs },
] as const;

export type Deck = (typeof DECKS)[number];
export type DeckId = Deck["id"];

/* colours live in src/app/_themes.scss, a neon theme also glows */
export const THEMES = [
  "green",
  "yellow",
  "purple",
  "blue",
  "magenta",
  "red",
  "neon-pink",
  "neon-cyan",
  "neon-lime",
  "neon-orange",
] as const;
export type ThemeId = (typeof THEMES)[number];

/*
 * Board animations. Calm: cards lean to the cursor and lightning plays around
 * it. Wild adds springy cards, shockwaves, sparks, combos and a storm on a win.
 */
export const EFFECTS = ["off", "calm", "wild"] as const;
export type EffectsId = (typeof EFFECTS)[number];

/* auto follows the device */
export const MODES = ["dark", "light", "auto"] as const;
export type ModeId = (typeof MODES)[number];

export const CARD_BACK = "/images/cover.webp";

/* how long a mismatched pair stays face up */
export const MISMATCH_DELAY_MS = 900;

export const getDifficulty = (id: DifficultyId): Difficulty =>
  DIFFICULTIES.find((difficulty) => difficulty.id === id) ?? DIFFICULTIES[0];

export const getDeck = (id: DeckId): Deck =>
  DECKS.find((deck) => deck.id === id) ?? DECKS[0];

export const pairsFor = ({ rows, cols }: Difficulty): number =>
  (rows * cols) / 2;

export const deckSupports = (deck: Deck, difficulty: Difficulty): boolean =>
  deck.images.length >= pairsFor(difficulty);
