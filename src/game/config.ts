export const DIFFICULTIES = [
  { id: "easy", label: "EASY", rows: 3, cols: 4 },
  { id: "casual", label: "CASUAL", rows: 4, cols: 5 },
  { id: "hard", label: "HARD", rows: 5, cols: 6 },
  { id: "ultra", label: "ULTRA", rows: 6, cols: 7 },
] as const;

export type Difficulty = (typeof DIFFICULTIES)[number];
export type DifficultyId = Difficulty["id"];

const ghosts = Array.from({ length: 21 }, (_, i) => `/ghosts/ghost${i + 1}.webp`);

const drugs = [
  "shroom",
  "weed",
  "ciggaretes",
  "zippo",
  "cygar",
  "white",
].map((name) => `/images/${name}-1.webp`);

export const DECKS = [
  { id: "ghosts", label: "GHOSTS", images: ghosts },
  { id: "drugs", label: "DRUGS", images: drugs },
] as const;

export type Deck = (typeof DECKS)[number];
export type DeckId = Deck["id"];

export const THEMES = ["green", "yellow", "purple", "blue", "magenta"] as const;
export type ThemeId = (typeof THEMES)[number];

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
