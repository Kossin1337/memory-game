import { DECKS, DIFFICULTIES, DifficultyId } from "./config";
import { DAILY_DIFFICULTY } from "./daily";
import { dayKey } from "./days";
import { starsOf } from "./score";
import { SHOP_ITEMS, itemId } from "./shop";
import { SPELLS, tierOf } from "./spells";
import { IGameResult, IOverview, Statistics, overviewOf } from "./statistics";
import { IWallet, owns } from "./wallet";

export type AchievementIcon =
  | "flag"
  | "boards"
  | "star"
  | "eye"
  | "clover"
  | "bolt"
  | "flame"
  | "cards"
  | "calendar"
  | "decks"
  | "sun"
  | "turn"
  | "crown"
  | "hourglass"
  | "trophy"
  | "target"
  | "mountain"
  | "summit"
  | "hand"
  | "medal"
  | "bag"
  | "coins"
  | "wand"
  | "evolve"
  | "orb"
  | "book"
  | "people"
  | "table"
  | "scales"
  | "compass"
  | "fish"
  | "clock"
  | "repeat"
  | "globe"
  | "prism"
  | "secret";

export const CATEGORY_IDS = [
  "journey",
  "mastery",
  "speed",
  "streaks",
  "boards",
  "collector",
  "daily",
  "spells",
  "together",
  "secret",
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export interface ICategory {
  id: CategoryId;
  title: string;
  icon: AchievementIcon;
}

/* secret: hidden until unlocked, found by playing */
export const CATEGORIES: readonly ICategory[] = [
  { id: "journey", title: "Journey", icon: "flag" },
  { id: "mastery", title: "Mastery", icon: "star" },
  { id: "speed", title: "Speed", icon: "bolt" },
  { id: "streaks", title: "Streaks", icon: "flame" },
  { id: "boards", title: "Boards", icon: "boards" },
  { id: "collector", title: "Collector", icon: "decks" },
  { id: "daily", title: "Daily", icon: "sun" },
  { id: "spells", title: "Spells", icon: "wand" },
  { id: "together", title: "Together", icon: "people" },
  { id: "secret", title: "Secret", icon: "secret" },
];

/* how hard it is to get, and the sparks it pays once */
export const RARITIES = [
  { id: "common", title: "Common", reward: 20 },
  { id: "rare", title: "Rare", reward: 40 },
  { id: "epic", title: "Epic", reward: 100 },
  { id: "legendary", title: "Legendary", reward: 250 },
] as const;

export type Rarity = (typeof RARITIES)[number]["id"];

export const rarityTitle = (rarity: Rarity): string =>
  RARITIES.find(({ id }) => id === rarity)?.title ?? "";

export interface IProgress {
  value: number;
  target: number;
}

/* everything an achievement can be told from */
export interface ISeen {
  statistics: Statistics;
  overview: IOverview;
  /* the game that just ended, when it was played alone and counted */
  game?: IGameResult;
  /* the game that just ended, when it had more players */
  table?: IGameResult;
  /* sparks, what was bought and how often spells were cast */
  wallet?: IWallet;
  /* ids that are unlocked so far, for the one that asks for all the others */
  unlocked: ReadonlySet<string>;
}

type Check = (seen: ISeen) => IProgress;

interface IDefinition {
  id: string;
  title: string;
  description: string;
  /* a secret one shows this until it is unlocked: no word on how to get it */
  hint?: string;
  icon: AchievementIcon;
  category: CategoryId;
  rarity: Rarity;
  /* unlocked when value reaches target */
  progress: Check;
}

export interface IAchievement extends IDefinition {
  /* sparks, paid once */
  reward: number;
  secret: boolean;
}

/* the best time has to be this or less */
export const SPEED_RUN_MS: Record<DifficultyId, number> = {
  easy: 20000,
  casual: 45000,
  hard: 90000,
  ultra: 150000,
  /* the big boards take longer a pair, spells or not: 8 to 11 seconds */
  mega: 240000,
  giga: 330000,
  titan: 480000,
};

/* the boards without spells, and the ones with */
const CLASSIC = DIFFICULTIES.filter(({ spells }) => !spells);
const BIG = DIFFICULTIES.filter(({ spells }) => spells);

const COMEBACK = { misses: 10, streak: 5 };
const HIGH_SCORE = 2000;
const GOLDFISH_MISSES = 20;
/* misses in a row before a pair: the most a pattern can tell */
const LOST = "9";
const DEJA_VU_GAMES = 3;
const COMPLETIONIST = "completionist";

const reached = (done: boolean): IProgress => ({
  value: done ? 1 : 0,
  target: 1,
});

const upTo = (value: number, target: number): IProgress => ({
  value: Math.max(0, Math.min(Math.floor(value), target)),
  target,
});

const games =
  (target: number): Check =>
  ({ overview }) =>
    upTo(overview.games, target);

const streak =
  (target: number): Check =>
  ({ overview }) =>
    upTo(overview.longestStreak, target);

const daysInARow =
  (target: number): Check =>
  ({ statistics }) =>
    upTo(statistics.days.longest, target);

const dailies =
  (target: number): Check =>
  ({ statistics }) =>
    upTo(statistics.daily.run.days, target);

const threeStars =
  (target: number): Check =>
  ({ overview }) =>
    upTo(overview.threeStarGames, target);

const threeStarsOn =
  (id: DifficultyId): Check =>
  ({ statistics }) =>
    reached(statistics[id].threeStarGames > 0);

const finished =
  (id: DifficultyId): Check =>
  ({ statistics }) =>
    reached(statistics[id].games > 0);

const together =
  (target: number): Check =>
  ({ statistics }) =>
    upTo(statistics.multiplayerGames, target);

/* decks that are gone do not count, and nobody has to play them */
const decksWith = (played: Record<string, number>): number =>
  DECKS.filter(({ id }) => (played[id] ?? 0) > 0).length;

/* a game can't be over in under a second, a time like that is a broken clock */
const inTime = (timeMs: number | null, id: DifficultyId): boolean =>
  timeMs !== null && timeMs >= 1000 && timeMs <= SPEED_RUN_MS[id];

const speedRun =
  (id: DifficultyId): Check =>
  ({ statistics }) =>
    reached(inTime(statistics[id].bestTimeMs, id));

const seconds = (id: DifficultyId): string => {
  const total = SPEED_RUN_MS[id] / 1000;
  return total < 60
    ? `${total} seconds`
    : `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

const count = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : 0;

/* the spells that were cast in a game; a game from before spells cast none */
const castIn = (game: IGameResult | undefined): string[] =>
  SPELLS.filter(({ id }) => count(game?.casts?.[id]) > 0).map(({ id }) => id);

const spellFree = (game: IGameResult): boolean =>
  Object.values(game.casts ?? {}).every((casts) => count(casts) === 0);

/* the wallet counts a cast when it happens, finished game or not */
const casts =
  (target: number): Check =>
  ({ wallet }) =>
    upTo(
      SPELLS.reduce((sum, { id }) => sum + count(wallet?.casts[id]), 0),
      target
    );

const spellsAtTier = (wallet: IWallet | undefined, tier: number): number =>
  wallet
    ? SPELLS.filter(({ id }) => tierOf(wallet.casts[id] ?? 0) >= tier).length
    : 0;

/* what the shop sells: the things with a price */
const FOR_SALE = SHOP_ITEMS.filter(({ price }) => price > 0);

const bought = (wallet: IWallet | undefined): number =>
  wallet ? FOR_SALE.filter(({ id }) => wallet.owned.includes(id)).length : 0;

const owned =
  (target: number): Check =>
  ({ wallet }) =>
    upTo(bought(wallet), target);

const earned =
  (target: number): Check =>
  ({ wallet }) =>
    upTo(wallet?.earned ?? 0, target);

/* the newest games that were all played on the day of the last one */
const lastDay = ({ history }: Statistics) => {
  const day = history.length ? dayKey(history[0].at) : null;
  return day === null ? [] : history.filter(({ at }) => dayKey(at) === day);
};

/* how many of the last games in a row each had a deck of its own */
const VARIETY = 5;
const variety = ({ history }: Statistics): number => {
  const seen = new Set<string>();
  for (const { deckId } of history.slice(0, VARIETY)) {
    if (seen.has(deckId)) break;
    seen.add(deckId);
  }
  return seen.size;
};

/* 1:11, 2:22 ... 5:55 on the clock of the summary, which shows whole seconds */
const sameDigits = (timeMs: number): boolean => {
  const total = Math.round(timeMs / 1000);
  return total >= 71 && total <= 355 && total % 71 === 0;
};

const DEFINITIONS: readonly IDefinition[] = [
  {
    id: "first-game",
    title: "First Win",
    description: "Finish a game.",
    icon: "flag",
    category: "journey",
    rarity: "common",
    progress: games(1),
  },
  {
    id: "games-10",
    title: "Warming Up",
    description: "Finish 10 games.",
    icon: "cards",
    category: "journey",
    rarity: "common",
    progress: games(10),
  },
  {
    id: "games-50",
    title: "Regular",
    description: "Finish 50 games.",
    icon: "cards",
    category: "journey",
    rarity: "rare",
    progress: games(50),
  },
  {
    id: "games-100",
    title: "Centurion",
    description: "Finish 100 games.",
    icon: "cards",
    category: "journey",
    rarity: "epic",
    progress: games(100),
  },
  {
    id: "games-500",
    title: "Five Hundred",
    description: "Finish 500 games.",
    icon: "crown",
    category: "journey",
    rarity: "legendary",
    progress: games(500),
  },
  {
    id: "time-1h",
    title: "Hour Glass",
    description: "Play for 60 minutes in total.",
    icon: "hourglass",
    category: "journey",
    rarity: "common",
    progress: ({ overview }) => upTo(overview.timeMs / 60000, 60),
  },
  {
    id: COMPLETIONIST,
    title: "Completionist",
    description: "Unlock every award that is not a secret.",
    icon: "trophy",
    category: "journey",
    rarity: "legendary",
    progress: ({ unlocked }) => {
      const others = DEFINITIONS.filter(
        ({ id, category }) => id !== COMPLETIONIST && category !== "secret"
      );
      return upTo(
        others.filter(({ id }) => unlocked.has(id)).length,
        others.length
      );
    },
  },

  {
    id: "three-stars",
    title: "Sharp",
    description: "Earn 3 stars.",
    icon: "star",
    category: "mastery",
    rarity: "common",
    progress: threeStars(1),
  },
  {
    id: "three-stars-hard",
    title: "Sharper",
    description: "Earn 3 stars on Hard.",
    icon: "star",
    category: "mastery",
    rarity: "rare",
    progress: threeStarsOn("hard"),
  },
  {
    id: "three-stars-ultra",
    title: "Sharpest",
    description: "Earn 3 stars on Ultra.",
    icon: "star",
    category: "mastery",
    rarity: "epic",
    progress: threeStarsOn("ultra"),
  },
  {
    id: "three-stars-10",
    title: "Steady Hand",
    description: "Earn 3 stars in 10 games.",
    icon: "medal",
    category: "mastery",
    rarity: "rare",
    progress: threeStars(10),
  },
  {
    id: "three-stars-25",
    title: "Star Shower",
    description: "Earn 3 stars in 25 games.",
    icon: "medal",
    category: "mastery",
    rarity: "epic",
    progress: threeStars(25),
  },
  {
    id: "score-2000",
    title: "High Score",
    description: "Score 2,000 points in one game.",
    icon: "target",
    category: "mastery",
    rarity: "rare",
    progress: ({ overview }) => upTo(overview.bestScore, HIGH_SCORE),
  },
  {
    id: "no-miss",
    title: "Sixth Sense",
    description: "Finish a game without a single miss.",
    icon: "eye",
    category: "mastery",
    rarity: "legendary",
    progress: ({ overview }) => reached(overview.perfectGames > 0),
  },

  {
    id: "speed-easy",
    title: "Quick Hands",
    description: `Finish Easy in ${seconds("easy")}.`,
    icon: "bolt",
    category: "speed",
    rarity: "common",
    progress: speedRun("easy"),
  },
  {
    id: "speed-casual",
    title: "Fast Lane",
    description: `Finish Casual in ${seconds("casual")}.`,
    icon: "bolt",
    category: "speed",
    rarity: "rare",
    progress: speedRun("casual"),
  },
  {
    id: "speed-hard",
    title: "Rush Hour",
    description: `Finish Hard in ${seconds("hard")}.`,
    icon: "bolt",
    category: "speed",
    rarity: "rare",
    progress: speedRun("hard"),
  },
  {
    id: "speed-ultra",
    title: "Light Speed",
    description: `Finish Ultra in ${seconds("ultra")}.`,
    icon: "bolt",
    category: "speed",
    rarity: "epic",
    progress: speedRun("ultra"),
  },
  {
    id: "speed-mega",
    title: "Mega Dash",
    description: `Finish Mega in ${seconds("mega")}.`,
    icon: "bolt",
    category: "speed",
    rarity: "rare",
    progress: speedRun("mega"),
  },
  {
    id: "speed-giga",
    title: "Giga Sprint",
    description: `Finish Giga in ${seconds("giga")}.`,
    icon: "bolt",
    category: "speed",
    rarity: "epic",
    progress: speedRun("giga"),
  },
  {
    id: "speed-titan",
    title: "Titan Run",
    description: `Finish Titan in ${seconds("titan")}.`,
    icon: "bolt",
    category: "speed",
    rarity: "epic",
    progress: speedRun("titan"),
  },

  {
    id: "streak-3",
    title: "Hat Trick",
    description: "Match 3 pairs in a row.",
    icon: "flame",
    category: "streaks",
    rarity: "common",
    progress: streak(3),
  },
  {
    id: "streak-5",
    title: "On Fire",
    description: "Match 5 pairs in a row.",
    icon: "flame",
    category: "streaks",
    rarity: "rare",
    progress: streak(5),
  },
  {
    id: "streak-8",
    title: "Unstoppable",
    description: "Match 8 pairs in a row.",
    icon: "flame",
    category: "streaks",
    rarity: "epic",
    progress: streak(8),
  },
  {
    id: "streak-12",
    title: "Wildfire",
    description: "Match 12 pairs in a row.",
    icon: "flame",
    category: "streaks",
    rarity: "legendary",
    progress: streak(12),
  },
  {
    id: "comeback",
    title: "Comeback",
    description: `Miss ${COMEBACK.misses} times, and still match ${COMEBACK.streak} pairs in a row.`,
    icon: "turn",
    category: "streaks",
    rarity: "rare",
    progress: ({ game }) =>
      reached(
        game !== undefined &&
          game.misses >= COMEBACK.misses &&
          game.bestStreak >= COMEBACK.streak
      ),
  },
  {
    id: "days-3",
    title: "Three Days",
    description: "Play 3 days in a row.",
    icon: "calendar",
    category: "streaks",
    rarity: "common",
    progress: daysInARow(3),
  },
  {
    id: "days-7",
    title: "Full Week",
    description: "Play 7 days in a row.",
    icon: "calendar",
    category: "streaks",
    rarity: "rare",
    progress: daysInARow(7),
  },
  {
    id: "days-14",
    title: "Fortnight",
    description: "Play 14 days in a row.",
    icon: "calendar",
    category: "streaks",
    rarity: "epic",
    progress: daysInARow(14),
  },
  {
    id: "days-30",
    title: "Thirty Days",
    description: "Play 30 days in a row.",
    icon: "calendar",
    category: "streaks",
    rarity: "legendary",
    progress: daysInARow(30),
  },

  {
    id: "all-boards",
    title: "Four Boards",
    description: "Finish a game on each of the four classic boards.",
    icon: "boards",
    category: "boards",
    rarity: "rare",
    progress: ({ statistics }) =>
      upTo(
        CLASSIC.filter(({ id }) => statistics[id].games > 0).length,
        CLASSIC.length
      ),
  },
  {
    id: "mega-1",
    title: "Going Big",
    description: "Finish a game on Mega.",
    icon: "mountain",
    category: "boards",
    rarity: "common",
    progress: finished("mega"),
  },
  {
    id: "giga-1",
    title: "Even Bigger",
    description: "Finish a game on Giga.",
    icon: "mountain",
    category: "boards",
    rarity: "rare",
    progress: finished("giga"),
  },
  {
    id: "titan-1",
    title: "Summit",
    description: "Finish a game on Titan.",
    icon: "summit",
    category: "boards",
    rarity: "epic",
    progress: finished("titan"),
  },
  {
    id: "big-10",
    title: "High Altitude",
    description: "Finish 10 games on the big boards.",
    icon: "mountain",
    category: "boards",
    rarity: "rare",
    progress: ({ statistics }) =>
      upTo(
        BIG.reduce((sum, { id }) => sum + statistics[id].games, 0),
        10
      ),
  },
  {
    id: "three-stars-mega",
    title: "Mega Sharp",
    description: "Earn 3 stars on Mega.",
    icon: "star",
    category: "boards",
    rarity: "rare",
    progress: threeStarsOn("mega"),
  },
  {
    id: "three-stars-titan",
    title: "Titan Slayer",
    description: "Earn 3 stars on Titan.",
    icon: "summit",
    category: "boards",
    rarity: "legendary",
    progress: threeStarsOn("titan"),
  },
  {
    id: "titan-no-spells",
    title: "Bare Hands",
    description: "Earn 2 stars on Titan without casting a spell.",
    icon: "hand",
    category: "boards",
    rarity: "legendary",
    progress: ({ game }) =>
      reached(
        game !== undefined &&
          game.difficultyId === "titan" &&
          starsOf(game) >= 2 &&
          spellFree(game)
      ),
  },

  {
    id: "decks-3",
    title: "Sampler",
    description: "Finish games with 3 decks.",
    icon: "decks",
    category: "collector",
    rarity: "common",
    progress: ({ statistics }) =>
      upTo(decksWith(statistics.decks), Math.min(3, DECKS.length)),
  },
  {
    id: "decks-5",
    title: "Wanderer",
    description: "Finish games with 5 decks.",
    icon: "decks",
    category: "collector",
    rarity: "rare",
    progress: ({ statistics }) =>
      upTo(decksWith(statistics.decks), Math.min(5, DECKS.length)),
  },
  {
    id: "decks-all",
    title: "Collector",
    description: "Finish a game with every deck.",
    icon: "decks",
    category: "collector",
    rarity: "rare",
    progress: ({ statistics }) =>
      upTo(decksWith(statistics.decks), DECKS.length),
  },
  {
    id: "deck-stars-all",
    title: "Connoisseur",
    description: "Earn 3 stars with every deck.",
    icon: "medal",
    category: "collector",
    rarity: "epic",
    progress: ({ statistics }) =>
      upTo(decksWith(statistics.deckStars), DECKS.length),
  },
  {
    id: "variety-5",
    title: "Variety Show",
    description: "Finish 5 games in a row, each with another deck.",
    icon: "decks",
    category: "collector",
    rarity: "rare",
    progress: ({ statistics }) => upTo(variety(statistics), VARIETY),
  },
  {
    id: "owned-1",
    title: "First Pick",
    description: "Own something from the shop.",
    icon: "bag",
    category: "collector",
    rarity: "common",
    progress: owned(1),
  },
  {
    id: "owned-5",
    title: "Shopper",
    description: "Own 5 things from the shop.",
    icon: "bag",
    category: "collector",
    rarity: "rare",
    progress: owned(5),
  },
  {
    id: "decks-owned-all",
    title: "Full Shelf",
    description: "Own every deck.",
    icon: "bag",
    category: "collector",
    rarity: "epic",
    progress: ({ wallet }) =>
      upTo(
        wallet
          ? DECKS.filter(({ id }) => owns(wallet, itemId("deck", id))).length
          : 0,
        DECKS.length
      ),
  },
  {
    id: "owned-all",
    title: "Sold Out",
    description: "Own everything the shop sells.",
    icon: "bag",
    category: "collector",
    rarity: "epic",
    progress: owned(FOR_SALE.length),
  },
  {
    id: "sparks-500",
    title: "Pocket Money",
    description: "Earn 500 sparks.",
    icon: "coins",
    category: "collector",
    rarity: "common",
    progress: earned(500),
  },
  {
    id: "sparks-2500",
    title: "Treasure",
    description: "Earn 2,500 sparks.",
    icon: "coins",
    category: "collector",
    rarity: "rare",
    progress: earned(2500),
  },

  {
    id: "daily-1",
    title: "Daily Player",
    description: "Finish a daily challenge.",
    icon: "sun",
    category: "daily",
    rarity: "common",
    progress: dailies(1),
  },
  {
    id: "daily-stars",
    title: "Sunny Day",
    description: "Earn 3 stars in a daily challenge.",
    icon: "sun",
    category: "daily",
    rarity: "common",
    progress: ({ statistics }) =>
      reached(statistics.daily.results.some(({ stars }) => stars === 3)),
  },
  {
    id: "daily-7",
    title: "Daily Habit",
    description: "Finish 7 daily challenges.",
    icon: "sun",
    category: "daily",
    rarity: "rare",
    progress: dailies(7),
  },
  {
    id: "daily-fast",
    title: "Sun Dash",
    description: `Finish a daily challenge in ${seconds(DAILY_DIFFICULTY)}.`,
    icon: "bolt",
    category: "daily",
    rarity: "rare",
    progress: ({ statistics }) =>
      reached(
        statistics.daily.results.some(({ timeMs, difficultyId }) =>
          inTime(timeMs, difficultyId)
        )
      ),
  },
  {
    id: "daily-run-7",
    title: "Seven Suns",
    description: "Finish the daily challenge 7 days in a row.",
    icon: "calendar",
    category: "daily",
    rarity: "epic",
    progress: ({ statistics }) => upTo(statistics.daily.run.longest, 7),
  },
  {
    id: "daily-30",
    title: "Sun Worshipper",
    description: "Finish 30 daily challenges.",
    icon: "sun",
    category: "daily",
    rarity: "epic",
    progress: dailies(30),
  },

  {
    id: "spell-1",
    title: "Apprentice",
    description: "Cast a spell.",
    icon: "wand",
    category: "spells",
    rarity: "common",
    progress: casts(1),
  },
  {
    id: "spell-25",
    title: "Sorcerer",
    description: "Cast 25 spells.",
    icon: "wand",
    category: "spells",
    rarity: "rare",
    progress: casts(25),
  },
  {
    id: "spell-100",
    title: "Archmage",
    description: "Cast 100 spells.",
    icon: "wand",
    category: "spells",
    rarity: "epic",
    progress: casts(100),
  },
  {
    id: "spell-tier-2",
    title: "Evolution",
    description: "Evolve a spell to tier 2.",
    icon: "evolve",
    category: "spells",
    rarity: "common",
    progress: ({ wallet }) => reached(spellsAtTier(wallet, 2) > 0),
  },
  {
    id: "spell-tier-3",
    title: "Final Form",
    description: "Evolve a spell to tier 3.",
    icon: "evolve",
    category: "spells",
    rarity: "rare",
    progress: ({ wallet }) => reached(spellsAtTier(wallet, 3) > 0),
  },
  {
    id: "spells-tier-3-all",
    title: "Grand Master",
    description: "Evolve every spell to tier 3.",
    icon: "orb",
    category: "spells",
    rarity: "epic",
    progress: ({ wallet }) => upTo(spellsAtTier(wallet, 3), SPELLS.length),
  },
  {
    id: "spells-own-all",
    title: "Spellbook",
    description: "Own every spell.",
    icon: "book",
    category: "spells",
    rarity: "rare",
    progress: ({ wallet }) =>
      upTo(
        wallet
          ? SPELLS.filter(({ id }) => owns(wallet, itemId("spell", id))).length
          : 0,
        SPELLS.length
      ),
  },
  {
    id: "spells-game-3",
    title: "Triple Cast",
    description: "Cast 3 different spells in one game.",
    icon: "wand",
    category: "spells",
    rarity: "rare",
    progress: ({ game }) => reached(castIn(game).length >= 3),
  },

  {
    id: "together-1",
    title: "Company",
    description: "Finish a game with more players.",
    icon: "people",
    category: "together",
    rarity: "common",
    progress: together(1),
  },
  {
    id: "together-4",
    title: "Full Table",
    description: "Finish a game with four players.",
    icon: "table",
    category: "together",
    rarity: "common",
    progress: ({ table }) => reached(table !== undefined && table.players >= 4),
  },
  {
    id: "together-10",
    title: "Game Night",
    description: "Finish 10 games with more players.",
    icon: "people",
    category: "together",
    rarity: "rare",
    progress: together(10),
  },
  {
    id: "together-25",
    title: "Old Friends",
    description: "Finish 25 games with more players.",
    icon: "people",
    category: "together",
    rarity: "epic",
    progress: together(25),
  },

  {
    id: "lucky-guess",
    title: "Lucky Guess",
    description: "Find a pair with the first two cards.",
    hint: "Some need no second try.",
    icon: "clover",
    category: "secret",
    rarity: "common",
    progress: ({ game }) =>
      reached(game?.pattern !== undefined && game.pattern[0] === "0"),
  },
  {
    id: "fifty-fifty",
    title: "Fifty-Fifty",
    description: "Finish with exactly twice as many turns as pairs.",
    hint: "Half right is right enough.",
    icon: "scales",
    category: "secret",
    rarity: "rare",
    progress: ({ game }) =>
      reached(
        game !== undefined && game.pairs > 0 && game.turns === 2 * game.pairs
      ),
  },
  {
    id: "lost",
    title: "Lost",
    description: "Miss nine times in a row.",
    hint: "It has to be here somewhere.",
    icon: "compass",
    category: "secret",
    rarity: "rare",
    progress: ({ game }) => reached(game?.pattern?.includes(LOST) === true),
  },
  {
    id: "goldfish",
    title: "Goldfish",
    description: `Miss ${GOLDFISH_MISSES} times on Easy.`,
    hint: "Forgetting is an art, too.",
    icon: "fish",
    category: "secret",
    rarity: "common",
    progress: ({ game }) =>
      reached(
        game !== undefined &&
          game.difficultyId === "easy" &&
          game.misses >= GOLDFISH_MISSES
      ),
  },
  {
    id: "jackpot",
    title: "Jackpot",
    description: "Stop the clock on three same digits, like 2:22.",
    hint: "The clock likes it when its digits agree.",
    icon: "clock",
    category: "secret",
    rarity: "rare",
    progress: ({ game }) =>
      reached(game !== undefined && sameDigits(game.timeMs)),
  },
  {
    id: "deja-vu",
    title: "Deja Vu",
    description: "Same board, same turns, three games in a row.",
    hint: "Have we been here before?",
    icon: "repeat",
    category: "secret",
    rarity: "rare",
    progress: ({ statistics }) => {
      const [last, ...before] = statistics.history.slice(0, DEJA_VU_GAMES);
      return reached(
        before.length === DEJA_VU_GAMES - 1 &&
          before.every(
            ({ difficultyId, turns }) =>
              difficultyId === last.difficultyId && turns === last.turns
          )
      );
    },
  },
  {
    id: "deck-tour",
    title: "Grand Tour",
    description: "Finish a game with every deck on one day.",
    hint: "See all the sights before the day ends.",
    icon: "globe",
    category: "secret",
    rarity: "epic",
    progress: ({ statistics }) => {
      const played = new Set(lastDay(statistics).map(({ deckId }) => deckId));
      return upTo(
        DECKS.filter(({ id }) => played.has(id)).length,
        DECKS.length
      );
    },
  },
  {
    id: "full-spectrum",
    title: "Full Spectrum",
    description: "Cast every spell in one game.",
    hint: "Every colour of magic, all at once.",
    icon: "prism",
    category: "secret",
    rarity: "epic",
    progress: ({ game }) => reached(castIn(game).length === SPELLS.length),
  },
];

const rewardOf = (rarity: Rarity): number =>
  RARITIES.find(({ id }) => id === rarity)?.reward ?? 0;

export const ACHIEVEMENTS: readonly IAchievement[] = DEFINITIONS.map(
  (definition) => ({
    ...definition,
    reward: rewardOf(definition.rarity),
    secret: definition.category === "secret",
  })
);

export const getAchievement = (id: string): IAchievement | undefined =>
  ACHIEVEMENTS.find((achievement) => achievement.id === id);

export interface IFace {
  title: string;
  description: string;
  icon: AchievementIcon;
}

const SECRET_HINT = "A secret. Keep playing.";

/*
 * What an achievement shows of itself. A secret that is still locked gives
 * nothing away: no name, no way to get it, at most its hint.
 */
export const faceOf = (
  { title, description, hint, icon, secret }: IAchievement,
  unlocked: boolean
): IFace =>
  secret && !unlocked
    ? { title: "???", description: hint ?? SECRET_HINT, icon: "secret" }
    : { title, description, icon };

export interface IEvaluation {
  /* ids, in the order of the list */
  unlocked: string[];
  progress: Record<string, IProgress>;
}

/*
 * What is unlocked now, and how far the rest is. Give it the game that just
 * ended: some achievements are about one game and can't be read from totals.
 * Give it the wallet: some are about sparks, the shop and spells. Without
 * either, those simply make no progress. Once unlocked is unlocked for good,
 * also when the numbers move away again.
 */
export const evaluate = (
  statistics: Statistics,
  result?: IGameResult,
  wallet?: IWallet
): IEvaluation => {
  const done = new Set<string>();
  const progress: Record<string, IProgress> = {};
  const seen: ISeen = {
    statistics,
    overview: overviewOf(statistics),
    game: result?.players === 1 ? result : undefined,
    table: result !== undefined && result.players > 1 ? result : undefined,
    wallet,
    unlocked: done,
  };

  const assess = (achievement: IAchievement) => {
    const { value, target } = achievement.progress(seen);
    const unlocked =
      achievement.id in statistics.achievements || value >= target;

    progress[achievement.id] = { value: unlocked ? target : value, target };
    if (unlocked) done.add(achievement.id);
  };

  /* the one that asks for the others comes last */
  ACHIEVEMENTS.filter(({ id }) => id !== COMPLETIONIST).forEach(assess);
  ACHIEVEMENTS.filter(({ id }) => id === COMPLETIONIST).forEach(assess);

  return {
    unlocked: ACHIEVEMENTS.filter(({ id }) => done.has(id)).map(({ id }) => id),
    progress,
  };
};

/*
 * Stamps what is newly unlocked with a time: the end of the game, or the
 * moment the wallet changed when there is no game.
 */
export const unlock = (
  statistics: Statistics,
  result?: IGameResult,
  wallet?: IWallet,
  at: number = result?.finishedAt ?? 0
): { statistics: Statistics; unlocked: string[] } => {
  const unlocked = evaluate(statistics, result, wallet).unlocked.filter(
    (id) => !(id in statistics.achievements)
  );
  if (!unlocked.length) return { statistics, unlocked };

  const time = Number.isFinite(at) ? at : 0;
  const achievements = { ...statistics.achievements };
  unlocked.forEach((id) => (achievements[id] = time));
  return { statistics: { ...statistics, achievements }, unlocked };
};
