import { DECKS, DIFFICULTIES, DifficultyId } from "./config";
import { IGameResult, Statistics, overviewOf } from "./statistics";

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
  | "turn";

export interface IProgress {
  value: number;
  target: number;
}

export interface IAchievement {
  id: string;
  title: string;
  description: string;
  icon: AchievementIcon;
  /* 1 to 3 for the steps of a series */
  tier: 1 | 2 | 3;
  /* unlocked when value reaches target */
  progress: (statistics: Statistics, result?: IGameResult) => IProgress;
}

/* the best time has to be this or less, a second is about 4 to 7 a pair */
export const SPEED_RUN_MS: Record<DifficultyId, number> = {
  easy: 20000,
  casual: 45000,
  hard: 90000,
  ultra: 150000,
  mega: 240000,
  giga: 360000,
  titan: 540000,
};

/* the boards without spells */
const CLASSIC = DIFFICULTIES.filter(({ spells }) => !spells);

const COMEBACK = { misses: 10, streak: 5 };

const reached = (done: boolean): IProgress => ({
  value: done ? 1 : 0,
  target: 1,
});

const upTo = (value: number, target: number): IProgress => ({
  value: Math.min(value, target),
  target,
});

const games = (target: number) => (statistics: Statistics) =>
  upTo(overviewOf(statistics).games, target);

const streak = (target: number) => (statistics: Statistics) =>
  upTo(overviewOf(statistics).longestStreak, target);

const daysInARow = (target: number) => (statistics: Statistics) =>
  upTo(statistics.days.longest, target);

const dailies = (target: number) => (statistics: Statistics) =>
  upTo(statistics.daily.run.days, target);

/* decks that are gone do not count, and nobody has to play them */
const decksPlayed = (statistics: Statistics): number =>
  DECKS.filter(({ id }) => (statistics.decks[id] ?? 0) > 0).length;

/* a game can't be over in under a second, a time like that is a broken clock */
const speedRun = (id: DifficultyId) => (statistics: Statistics) => {
  const best = statistics[id].bestTimeMs;
  return reached(best !== null && best >= 1000 && best <= SPEED_RUN_MS[id]);
};

const seconds = (id: DifficultyId): string => {
  const total = SPEED_RUN_MS[id] / 1000;
  return total < 60
    ? `${total} seconds`
    : `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

export const ACHIEVEMENTS: readonly IAchievement[] = [
  {
    id: "first-game",
    title: "First Win",
    description: "Finish a game.",
    icon: "flag",
    tier: 1,
    progress: games(1),
  },
  {
    id: "games-10",
    title: "Warming Up",
    description: "Finish 10 games.",
    icon: "cards",
    tier: 1,
    progress: games(10),
  },
  {
    id: "games-50",
    title: "Regular",
    description: "Finish 50 games.",
    icon: "cards",
    tier: 2,
    progress: games(50),
  },
  {
    id: "games-100",
    title: "Centurion",
    description: "Finish 100 games.",
    icon: "cards",
    tier: 3,
    progress: games(100),
  },
  {
    id: "all-boards",
    title: "Four Boards",
    description: "Finish a game on each of the four classic boards.",
    icon: "boards",
    tier: 2,
    progress: (statistics) =>
      upTo(
        CLASSIC.filter(({ id }) => statistics[id].games > 0).length,
        CLASSIC.length
      ),
  },
  {
    id: "three-stars",
    title: "Sharp",
    description: "Earn 3 stars.",
    icon: "star",
    tier: 1,
    progress: (statistics) =>
      reached(overviewOf(statistics).threeStarGames > 0),
  },
  {
    id: "three-stars-hard",
    title: "Sharper",
    description: "Earn 3 stars on Hard.",
    icon: "star",
    tier: 2,
    progress: (statistics) => reached(statistics.hard.threeStarGames > 0),
  },
  {
    id: "three-stars-ultra",
    title: "Sharpest",
    description: "Earn 3 stars on Ultra.",
    icon: "star",
    tier: 3,
    progress: (statistics) => reached(statistics.ultra.threeStarGames > 0),
  },
  {
    id: "no-miss",
    title: "Sixth Sense",
    description: "Finish a game without a single miss.",
    icon: "eye",
    tier: 3,
    progress: (statistics) => reached(overviewOf(statistics).perfectGames > 0),
  },
  {
    id: "lucky-guess",
    title: "Lucky Guess",
    description: "Find a pair with the first two cards.",
    icon: "clover",
    tier: 1,
    progress: (_statistics, result) =>
      reached(result?.pattern !== undefined && result.pattern[0] === "0"),
  },
  {
    id: "streak-3",
    title: "Hat Trick",
    description: "Match 3 pairs in a row.",
    icon: "flame",
    tier: 1,
    progress: streak(3),
  },
  {
    id: "streak-5",
    title: "On Fire",
    description: "Match 5 pairs in a row.",
    icon: "flame",
    tier: 2,
    progress: streak(5),
  },
  {
    id: "streak-8",
    title: "Unstoppable",
    description: "Match 8 pairs in a row.",
    icon: "flame",
    tier: 3,
    progress: streak(8),
  },
  {
    id: "comeback",
    title: "Comeback",
    description: `Miss ${COMEBACK.misses} times, and still match ${COMEBACK.streak} pairs in a row.`,
    icon: "turn",
    tier: 2,
    progress: (_statistics, result) =>
      reached(
        result !== undefined &&
          result.misses >= COMEBACK.misses &&
          result.bestStreak >= COMEBACK.streak
      ),
  },
  {
    id: "speed-easy",
    title: "Quick Hands",
    description: `Finish Easy in ${seconds("easy")}.`,
    icon: "bolt",
    tier: 1,
    progress: speedRun("easy"),
  },
  {
    id: "speed-casual",
    title: "Fast Lane",
    description: `Finish Casual in ${seconds("casual")}.`,
    icon: "bolt",
    tier: 2,
    progress: speedRun("casual"),
  },
  {
    id: "speed-hard",
    title: "Rush Hour",
    description: `Finish Hard in ${seconds("hard")}.`,
    icon: "bolt",
    tier: 3,
    progress: speedRun("hard"),
  },
  {
    id: "speed-ultra",
    title: "Light Speed",
    description: `Finish Ultra in ${seconds("ultra")}.`,
    icon: "bolt",
    tier: 3,
    progress: speedRun("ultra"),
  },
  {
    id: "days-3",
    title: "Three Days",
    description: "Play 3 days in a row.",
    icon: "calendar",
    tier: 1,
    progress: daysInARow(3),
  },
  {
    id: "days-7",
    title: "Full Week",
    description: "Play 7 days in a row.",
    icon: "calendar",
    tier: 3,
    progress: daysInARow(7),
  },
  {
    id: "decks-3",
    title: "Sampler",
    description: "Finish games with 3 decks.",
    icon: "decks",
    tier: 1,
    progress: (statistics) =>
      upTo(decksPlayed(statistics), Math.min(3, DECKS.length)),
  },
  {
    id: "decks-all",
    title: "Collector",
    description: "Finish a game with every deck.",
    icon: "decks",
    tier: 3,
    progress: (statistics) => upTo(decksPlayed(statistics), DECKS.length),
  },
  {
    id: "daily-1",
    title: "Daily Player",
    description: "Finish a daily challenge.",
    icon: "sun",
    tier: 1,
    progress: dailies(1),
  },
  {
    id: "daily-7",
    title: "Daily Habit",
    description: "Finish 7 daily challenges.",
    icon: "sun",
    tier: 3,
    progress: dailies(7),
  },
];

export const getAchievement = (id: string): IAchievement | undefined =>
  ACHIEVEMENTS.find((achievement) => achievement.id === id);

export interface IEvaluation {
  /* ids, in the order of the list */
  unlocked: string[];
  progress: Record<string, IProgress>;
}

/*
 * What is unlocked now, and how far the rest is. Give it the game that just
 * ended: some achievements are about one game and can't be read from totals.
 * Once unlocked is unlocked for good, also when the numbers move away again.
 */
export const evaluate = (
  statistics: Statistics,
  result?: IGameResult
): IEvaluation => {
  const evaluation: IEvaluation = { unlocked: [], progress: {} };

  ACHIEVEMENTS.forEach(({ id, progress }) => {
    const { value, target } = progress(statistics, result);
    const done = id in statistics.achievements || value >= target;

    evaluation.progress[id] = { value: done ? target : value, target };
    if (done) evaluation.unlocked.push(id);
  });
  return evaluation;
};

/* stamps what the game unlocked with the time it ended */
export const unlock = (
  statistics: Statistics,
  result: IGameResult
): { statistics: Statistics; unlocked: string[] } => {
  const unlocked = evaluate(statistics, result).unlocked.filter(
    (id) => !(id in statistics.achievements)
  );
  if (!unlocked.length) return { statistics, unlocked };

  const at = Number.isFinite(result.finishedAt) ? result.finishedAt : 0;
  const achievements = { ...statistics.achievements };
  unlocked.forEach((id) => (achievements[id] = at));
  return { statistics: { ...statistics, achievements }, unlocked };
};
