import {
  DECKS,
  DeckId,
  DIFFICULTIES,
  DifficultyId,
  getDifficulty,
  pairsFor,
} from "./config";
import { dailyDay } from "./daily";
import { IDayRun, advanceRun, dayKey, emptyRun, isDay, parseRun } from "./days";
import { Stars, scoreOf, starsOf } from "./score";

/* how much is kept: storage stays small however long somebody plays */
export const HISTORY_LIMIT = 50;
export const DAILY_LIMIT = 30;
const DECK_LIMIT = 32;
/* room for every achievement there is and for a few that are gone */
const ACHIEVEMENT_LIMIT = 128;
const ID_LENGTH = 40;
/* misses before each pair, one digit a pair */
const PATTERN = /^\d{1,64}$/;

export interface IDifficultyStats {
  games: number;
  totalTurns: number;
  bestTimeMs: number | null;
  /* unknown for games from before these were counted */
  bestTurns: number | null;
  totalTimeMs: number;
  /* games without a single miss, and games worth three stars */
  perfectGames: number;
  threeStarGames: number;
  bestStreak: number;
  bestScore: number;
}

export interface IHistoryEntry {
  /* when the game ended, milliseconds since 1970 */
  at: number;
  difficultyId: DifficultyId;
  /* decks come and go, an old game may name one that is gone */
  deckId: string;
  turns: number;
  misses: number;
  timeMs: number;
  score: number;
  stars: Stars;
  daily: boolean;
}

/* the first finished attempt of a day's challenge */
export interface IDailyResult {
  day: string;
  difficultyId: DifficultyId;
  deckId: string;
  turns: number;
  misses: number;
  timeMs: number;
  score: number;
  stars: Stars;
  /* empty when nobody watched the game being played */
  pattern: string;
}

export interface IDailyStats {
  run: IDayRun;
  /* newest day first */
  results: IDailyResult[];
}

/*
 * Version 1 only had games, totalTurns and bestTimeMs for every difficulty.
 * Those are still where they were, everything else has been added around them.
 */
export interface IStatistics extends Record<DifficultyId, IDifficultyStats> {
  version: 2;
  /* pairs found in games played alone */
  pairs: number;
  /* finished games for every deck */
  decks: Record<string, number>;
  /* games worth three stars for every deck */
  deckStars: Record<string, number>;
  days: IDayRun;
  firstGameAt: number | null;
  lastGameAt: number | null;
  /* newest first */
  history: IHistoryEntry[];
  /* when each achievement was unlocked, see achievements.ts */
  achievements: Record<string, number>;
  daily: IDailyStats;
  multiplayerGames: number;
}

export type Statistics = IStatistics;

/* everything that is known about a game when it ends */
export interface IGameResult {
  difficultyId: DifficultyId;
  deckId: DeckId;
  pairs: number;
  turns: number;
  /* turns that did not match */
  misses: number;
  /* the most matches in a row */
  bestStreak: number;
  timeMs: number;
  /* when it ended, milliseconds since 1970 */
  finishedAt: number;
  /* 1 for a game played alone */
  players: number;
  /* what the board was dealt from when it was not random, e.g. a daily challenge */
  seed: string | null;
  /* misses before each pair, see share.ts */
  pattern?: string;
  /* spells cast in the game, by spell id (boards with spells only) */
  casts?: Record<string, number>;
}

const emptyStats = (): IDifficultyStats => ({
  games: 0,
  totalTurns: 0,
  bestTimeMs: null,
  bestTurns: null,
  totalTimeMs: 0,
  perfectGames: 0,
  threeStarGames: 0,
  bestStreak: 0,
  bestScore: 0,
});

export const emptyStatistics = (): Statistics => ({
  version: 2,
  easy: emptyStats(),
  casual: emptyStats(),
  hard: emptyStats(),
  ultra: emptyStats(),
  mega: emptyStats(),
  giga: emptyStats(),
  titan: emptyStats(),
  pairs: 0,
  decks: {},
  deckStars: {},
  days: emptyRun(),
  firstGameAt: null,
  lastGameAt: null,
  history: [],
  achievements: {},
  daily: { run: emptyRun(), results: [] },
  multiplayerGames: 0,
});

const whole = (value: number): number =>
  Number.isFinite(value) && value > 0
    ? Math.min(Math.floor(value), Number.MAX_SAFE_INTEGER)
    : 0;

const least = (best: number | null, value: number): number =>
  best === null ? value : Math.min(best, value);

/*
 * A daily challenge counts once. Dealing the same board again is practice:
 * it would be far too easy to set records on a board that is already known.
 */
export const isPractice = (
  statistics: Statistics,
  { seed, players }: Pick<IGameResult, "seed" | "players">
): boolean => {
  const day = dailyDay(seed);
  return (
    players === 1 &&
    day !== null &&
    statistics.daily.results.some((result) => result.day === day)
  );
};

const insertDaily = (
  results: IDailyResult[],
  result: IDailyResult
): IDailyResult[] =>
  [...results, result]
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0))
    .slice(0, DAILY_LIMIT);

export const addResult = (
  statistics: Statistics,
  result: IGameResult
): Statistics => {
  const previous = statistics[result.difficultyId];
  if (!previous) return statistics;

  /* records are for games played alone */
  if (result.players !== 1) {
    return {
      ...statistics,
      multiplayerGames: statistics.multiplayerGames + 1,
    };
  }
  if (isPractice(statistics, result)) return statistics;

  const pairs = whole(result.pairs);
  const turns = whole(result.turns);
  const misses = Math.min(whole(result.misses), turns);
  const bestStreak = Math.min(whole(result.bestStreak), pairs);
  /* the device clock can be set back in the middle of a game */
  const timeMs = whole(result.timeMs);
  const at = Number.isFinite(result.finishedAt) ? result.finishedAt : null;
  const today = at === null ? null : dayKey(at);

  const score = scoreOf({ pairs, misses, bestStreak, timeMs });
  const stars = starsOf({ pairs, misses });
  const deckId = String(result.deckId).slice(0, ID_LENGTH);
  const challenge = dailyDay(result.seed);

  const entry = {
    difficultyId: result.difficultyId,
    deckId,
    turns,
    misses,
    timeMs,
    score,
    stars,
  };
  /* a deck is counted when it is known or there is still room for it */
  const counts = (decks: Record<string, number>): boolean =>
    deckId in decks || Object.keys(decks).length < DECK_LIMIT;
  const pattern =
    result.pattern !== undefined &&
    PATTERN.test(result.pattern) &&
    result.pattern.length === pairs
      ? result.pattern
      : "";

  return {
    ...statistics,
    [result.difficultyId]: {
      games: previous.games + 1,
      totalTurns: previous.totalTurns + turns,
      bestTimeMs: least(previous.bestTimeMs, timeMs),
      bestTurns: least(previous.bestTurns, turns),
      totalTimeMs: previous.totalTimeMs + timeMs,
      /* a miss that a Ward forgave was still a miss: not a perfect game */
      perfectGames:
        previous.perfectGames + (misses === 0 && !result.casts?.ward ? 1 : 0),
      threeStarGames: previous.threeStarGames + (stars === 3 ? 1 : 0),
      bestStreak: Math.max(previous.bestStreak, bestStreak),
      bestScore: Math.max(previous.bestScore, score),
    },
    pairs: statistics.pairs + pairs,
    decks: counts(statistics.decks)
      ? { ...statistics.decks, [deckId]: (statistics.decks[deckId] ?? 0) + 1 }
      : statistics.decks,
    deckStars:
      stars === 3 && counts(statistics.deckStars)
        ? {
            ...statistics.deckStars,
            [deckId]: (statistics.deckStars[deckId] ?? 0) + 1,
          }
        : statistics.deckStars,
    days: today === null ? statistics.days : advanceRun(statistics.days, today),
    firstGameAt:
      at === null ? statistics.firstGameAt : least(statistics.firstGameAt, at),
    lastGameAt:
      at === null
        ? statistics.lastGameAt
        : Math.max(statistics.lastGameAt ?? at, at),
    history:
      at === null
        ? statistics.history
        : [
            { at, ...entry, daily: challenge !== null },
            ...statistics.history,
          ].slice(0, HISTORY_LIMIT),
    daily:
      challenge === null
        ? statistics.daily
        : {
            run: advanceRun(statistics.daily.run, challenge),
            results: insertDaily(statistics.daily.results, {
              day: challenge,
              ...entry,
              pattern,
            }),
          },
  };
};

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

const count = (value: unknown): number => (isCount(value) ? whole(value) : 0);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isDifficultyId = (value: unknown): value is DifficultyId =>
  DIFFICULTIES.some(({ id }) => id === value);

const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= ID_LENGTH;

const parseStats = (value: unknown): IDifficultyStats => {
  const stats = emptyStats();
  if (!isRecord(value)) return stats;
  if (!isCount(value.games) || !isCount(value.totalTurns)) return stats;

  const games = whole(value.games);
  return {
    games,
    totalTurns: whole(value.totalTurns),
    bestTimeMs: isCount(value.bestTimeMs) ? whole(value.bestTimeMs) : null,
    bestTurns: count(value.bestTurns) || null,
    totalTimeMs: count(value.totalTimeMs),
    /* never more special games than games */
    perfectGames: Math.min(games, count(value.perfectGames)),
    threeStarGames: Math.min(games, count(value.threeStarGames)),
    bestStreak: count(value.bestStreak),
    bestScore: count(value.bestScore),
  };
};

/* the part that a game in the history and a daily result share */
const parseEntry = (value: Record<string, unknown>) => {
  if (!isDifficultyId(value.difficultyId) || !isId(value.deckId)) return null;
  if (!isCount(value.turns) || value.turns < 1) return null;

  const turns = whole(value.turns);
  const stars = count(value.stars);
  return {
    difficultyId: value.difficultyId,
    deckId: value.deckId,
    turns,
    misses: Math.min(turns, count(value.misses)),
    timeMs: count(value.timeMs),
    score: count(value.score),
    stars: (stars >= 3 ? 3 : stars === 2 ? 2 : 1) as Stars,
  };
};

const parseHistory = (value: unknown): IHistoryEntry[] => {
  if (!Array.isArray(value)) return [];

  const history: IHistoryEntry[] = [];
  for (const item of value) {
    if (history.length === HISTORY_LIMIT) break;
    if (!isRecord(item) || typeof item.at !== "number") continue;
    if (!Number.isFinite(item.at)) continue;

    const entry = parseEntry(item);
    if (entry)
      history.push({ at: item.at, ...entry, daily: item.daily === true });
  }
  return history;
};

const parseDaily = (value: unknown): IDailyStats => {
  if (!isRecord(value)) return { run: emptyRun(), results: [] };

  let results: IDailyResult[] = [];
  const days = new Set<string>();
  for (const item of Array.isArray(value.results) ? value.results : []) {
    if (!isRecord(item) || !isDay(item.day) || days.has(item.day)) continue;

    const entry = parseEntry(item);
    if (!entry) continue;
    days.add(item.day);
    results = insertDaily(results, {
      day: item.day,
      ...entry,
      pattern:
        typeof item.pattern === "string" && PATTERN.test(item.pattern)
          ? item.pattern
          : "",
    });
  }
  return { run: parseRun(value.run), results };
};

/* keeps the entries that are a name with a number, up to a limit */
const parseNumbers = (
  value: unknown,
  limit: number,
  keep: (entry: number) => boolean
): Record<string, number> => {
  const numbers: Record<string, number> = {};
  if (!isRecord(value)) return numbers;

  Object.entries(value)
    .filter(
      (entry): entry is [string, number] =>
        isId(entry[0]) &&
        typeof entry[1] === "number" &&
        Number.isFinite(entry[1]) &&
        keep(entry[1])
    )
    .slice(0, limit)
    .forEach(([id, entry]) => (numbers[id] = entry));
  return numbers;
};

const parseTime = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/* localStorage can hold anything, keep only what looks right */
export const parseStatistics = (value: unknown): Statistics => {
  const statistics = emptyStatistics();
  if (!isRecord(value)) return statistics;

  DIFFICULTIES.forEach(({ id }) => (statistics[id] = parseStats(value[id])));

  /* version 1 did not count pairs: every game it counted was a full board */
  const pairs = DIFFICULTIES.reduce(
    (sum, difficulty) =>
      sum + statistics[difficulty.id].games * pairsFor(difficulty),
    0
  );
  const decks = parseNumbers(value.decks, DECK_LIMIT, (games) => games >= 1);
  Object.keys(decks).forEach((id) => (decks[id] = whole(decks[id])));
  const history = parseHistory(value.history);
  /* not kept by older versions: the history knows about the last games */
  const starred: Record<string, number> = isRecord(value.deckStars)
    ? parseNumbers(value.deckStars, DECK_LIMIT, (games) => games >= 1)
    : history.reduce<Record<string, number>>(
        (sum, game) =>
          game.stars === 3
            ? { ...sum, [game.deckId]: (sum[game.deckId] ?? 0) + 1 }
            : sum,
        {}
      );
  /* never more three-star games than games of the deck */
  const deckStars: Record<string, number> = {};
  Object.entries(starred).forEach(([id, games]) => {
    if (id in decks) deckStars[id] = Math.min(decks[id], whole(games));
  });

  return {
    ...statistics,
    pairs: isCount(value.pairs) && value.pairs > 0 ? whole(value.pairs) : pairs,
    decks,
    deckStars,
    days: parseRun(value.days),
    firstGameAt: parseTime(value.firstGameAt),
    lastGameAt: parseTime(value.lastGameAt),
    history,
    achievements: parseNumbers(
      value.achievements,
      ACHIEVEMENT_LIMIT,
      () => true
    ),
    daily: parseDaily(value.daily),
    multiplayerGames: count(value.multiplayerGames),
  };
};

export const totalGames = (statistics: Statistics): number =>
  DIFFICULTIES.reduce((sum, { id }) => sum + statistics[id].games, 0);

export const averageTurns = ({ games, totalTurns }: IDifficultyStats) =>
  games ? String(Math.round(totalTurns / games)) : "—";

export const formatTime = (timeMs: number | null): string => {
  if (timeMs === null) return "—";
  const seconds = Math.round(timeMs / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/* a long time, as "42s", "12m 05s" or "3h 20m" */
export const formatDuration = (timeMs: number): string => {
  const seconds = Math.round(Math.max(0, timeMs) / 1000);
  const minutes = Math.floor(seconds / 60);
  const pad = (value: number) => String(value).padStart(2, "0");

  if (minutes >= 60)
    return `${Math.floor(minutes / 60)}h ${pad(minutes % 60)}m`;
  if (minutes >= 1) return `${minutes}m ${pad(seconds % 60)}s`;
  return `${seconds}s`;
};

/* the share of turns that found a pair, null before the first turn */
export const accuracyOf = (pairs: number, turns: number): number | null =>
  turns > 0 ? Math.min(1, pairs / turns) : null;

export const formatPercent = (share: number | null): string =>
  share === null ? "—" : `${Math.round(share * 100)}%`;

export const deckLabel = (deckId: string): string =>
  DECKS.find(({ id }) => id === deckId)?.label ?? deckId.toUpperCase();

export const boardLabel = (difficultyId: DifficultyId): string => {
  const { label, rows, cols } = getDifficulty(difficultyId);
  return `${label} ${rows}x${cols}`;
};

export interface IOverview {
  games: number;
  timeMs: number;
  pairs: number;
  turns: number;
  accuracy: number | null;
  longestStreak: number;
  perfectGames: number;
  threeStarGames: number;
  bestScore: number;
  /* the deck with the most games, the first one played wins a tie */
  favouriteDeck: string | null;
}

/* the numbers over all boards, added up from what is kept for each */
export const overviewOf = (statistics: Statistics): IOverview => {
  const boards = DIFFICULTIES.map(({ id }) => statistics[id]);
  const sum = (pick: (stats: IDifficultyStats) => number) =>
    boards.reduce((total, stats) => total + pick(stats), 0);
  const most = (pick: (stats: IDifficultyStats) => number) =>
    Math.max(0, ...boards.map(pick));

  const turns = sum((stats) => stats.totalTurns);
  const [favourite] = Object.entries(statistics.decks).sort(
    (a, b) => b[1] - a[1]
  );

  return {
    games: sum((stats) => stats.games),
    timeMs: sum((stats) => stats.totalTimeMs),
    pairs: statistics.pairs,
    turns,
    accuracy: accuracyOf(statistics.pairs, turns),
    longestStreak: most((stats) => stats.bestStreak),
    perfectGames: sum((stats) => stats.perfectGames),
    threeStarGames: sum((stats) => stats.threeStarGames),
    bestScore: most((stats) => stats.bestScore),
    favouriteDeck: favourite ? favourite[0] : null,
  };
};
