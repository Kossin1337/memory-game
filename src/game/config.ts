/*
 * The boards from MEGA up are too big for one deck (they borrow cards from the
 * other decks) and too big to play on memory alone: they come with spells.
 */
export const DIFFICULTIES = [
  { id: "easy", label: "EASY", rows: 3, cols: 4, spells: false },
  { id: "casual", label: "CASUAL", rows: 4, cols: 5, spells: false },
  { id: "hard", label: "HARD", rows: 5, cols: 6, spells: false },
  { id: "ultra", label: "ULTRA", rows: 6, cols: 7, spells: false },
  { id: "mega", label: "MEGA", rows: 7, cols: 8, spells: true },
  { id: "giga", label: "GIGA", rows: 8, cols: 9, spells: true },
  { id: "titan", label: "TITAN", rows: 9, cols: 10, spells: true },
] as const;

export type Difficulty = (typeof DIFFICULTIES)[number];
export type DifficultyId = Difficulty["id"];

/* drawn by scripts/generate-cards.js */
const ghosts = [
  "pirate",
  "dj",
  "chef",
  "wizard",
  "cowboy",
  "diver",
  "punk",
  "king",
  "ninja",
  "detective",
  "surfer",
  "rocker",
  "boxer",
  "juggler",
  "dogwalk",
  "bath",
  "jar",
  "trenchcoat",
  "spaghetti",
  "umbrella",
  "candle",
].map((name) => `/ghosts/${name}.png`);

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
].map((name) => `/monsters/${name}.png`);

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
].map((name) => `/neon/${name}.png`);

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
].map((name) => `/trippy/${name}.png`);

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
].map((name) => `/freaks/${name}.png`);

const vices = [
  "cigarette",
  "cigar",
  "pipe",
  "lighter",
  "matches",
  "mushroom",
  "leaf",
  "cocktail",
  "beer",
  "wine",
  "whisky",
  "coffee",
  "energy",
  "pill",
  "dice",
  "cards",
  "chip",
  "slots",
  "roulette",
  "lollipop",
  "heart",
].map((name) => `/vices/${name}.png`);

const pixel = [
  "chest",
  "frog",
  "candle",
  "slime",
  "potion",
  "sword",
  "bat",
  "key",
  "shield",
  "bomb",
  "torch",
  "robot",
  "hut",
  "cactus",
  "snail",
  "lantern",
  "crystal",
  "boot",
  "fish",
  "plant",
  "coin",
].map((name) => `/pixel/${name}.png`);

const glass = [
  "rooster",
  "butterfly",
  "lemon",
  "swan",
  "tulip",
  "goldfish",
  "sun",
  "feather",
  "sailboat",
  "lighthouse",
  "hummingbird",
  "mountain",
  "apple",
  "cherries",
  "whale",
  "fox",
  "owl",
  "rose",
  "dragonfly",
  "parrot",
  "snail",
].map((name) => `/glass/${name}.png`);

const origami = [
  "crane",
  "fox",
  "sailboat",
  "frog",
  "butterfly",
  "elephant",
  "whale",
  "rabbit",
  "swan",
  "koi",
  "penguin",
  "cat",
  "plane",
  "dino",
  "pinwheel",
  "lotus",
  "owl",
  "heart",
  "helmet",
  "turtle",
  "snail",
].map((name) => `/origami/${name}.png`);

const arcana = [
  "moth",
  "sun",
  "hand",
  "key",
  "crescent",
  "serpent",
  "bottle",
  "crown",
  "spider",
  "hourglass",
  "snail",
  "dagger",
  "comet",
  "bell",
  "heart",
  "crow",
  "mask",
  "lantern",
  "chalice",
  "owl",
  "scales",
].map((name) => `/arcana/${name}.png`);

export const DECKS = [
  { id: "ghosts", label: "GHOSTS", images: ghosts },
  { id: "monsters", label: "MONSTERS", images: monsters },
  { id: "neon", label: "NEON", images: neon },
  { id: "trippy", label: "TRIPPY", images: trippy },
  { id: "freaks", label: "FREAKS", images: freaks },
  { id: "vices", label: "VICES", images: vices },
  { id: "pixel", label: "PIXEL", images: pixel },
  { id: "origami", label: "ORIGAMI", images: origami },
  { id: "glass", label: "GLASS", images: glass },
  { id: "arcana", label: "ARCANA", images: arcana },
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

export const CARD_BACK = "/images/cover.png";

/* how long a mismatched pair stays face up */
export const MISMATCH_DELAY_MS = 900;

export const getDifficulty = (id: DifficultyId): Difficulty =>
  DIFFICULTIES.find((difficulty) => difficulty.id === id) ?? DIFFICULTIES[0];

export const getDeck = (id: DeckId): Deck =>
  DECKS.find((deck) => deck.id === id) ?? DECKS[0];

export const pairsFor = ({ rows, cols }: Difficulty): number =>
  (rows * cols) / 2;

/*
 * The pictures a board is dealt from: as many of the deck as it takes, and
 * for a board with more pairs than the deck has cards, the rest from the other
 * decks. The same seed gives the same pictures on every device.
 */
export const dealImages = (
  deckId: DeckId,
  pairs: number,
  random: () => number = Math.random
): string[] => {
  const pick = (images: readonly string[], count: number): string[] => {
    const pool = [...images];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, Math.max(0, count));
  };

  const start = Math.max(
    0,
    DECKS.findIndex(({ id }) => id === deckId)
  );
  const own = pick(DECKS[start].images, pairs);
  if (own.length >= pairs) return own;

  const others = DECKS.flatMap(
    (_, i) => DECKS[(start + 1 + i) % DECKS.length].images
  ).slice(0, -DECKS[start].images.length);
  return [...own, ...pick(others, pairs - own.length)];
};

/* every deck can fill every board as long as the decks together can */
export const deckSupports = (deck: Deck, difficulty: Difficulty): boolean =>
  DECKS.some(({ id }) => id === deck.id) &&
  DECKS.reduce((sum, { images }) => sum + images.length, 0) >=
    pairsFor(difficulty);
