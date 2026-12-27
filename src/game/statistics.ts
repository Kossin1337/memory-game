import { DeckId, DIFFICULTIES, DifficultyId } from "./config";

export interface IDifficultyStats {
  games: number;
  totalTurns: number;
  bestTimeMs: number | null;
}

export type Statistics = Record<DifficultyId, IDifficultyStats>;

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
}

const emptyStats = (): IDifficultyStats => ({
  games: 0,
  totalTurns: 0,
  bestTimeMs: null,
});

export const emptyStatistics = (): Statistics => ({
  easy: emptyStats(),
  casual: emptyStats(),
  hard: emptyStats(),
  ultra: emptyStats(),
});

export const addResult = (
  statistics: Statistics,
  { difficultyId, turns, timeMs }: IGameResult
): Statistics => {
  const previous = statistics[difficultyId];
  /* the device clock can be set back in the middle of a game */
  const time = Math.max(0, timeMs);

  return {
    ...statistics,
    [difficultyId]: {
      games: previous.games + 1,
      totalTurns: previous.totalTurns + turns,
      bestTimeMs:
        previous.bestTimeMs === null
          ? time
          : Math.min(previous.bestTimeMs, time),
    },
  };
};

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

/* localStorage can hold anything, keep only what looks right */
export const parseStatistics = (value: unknown): Statistics => {
  const statistics = emptyStatistics();
  if (typeof value !== "object" || value === null) return statistics;

  DIFFICULTIES.forEach(({ id }) => {
    const entry = (value as Partial<Statistics>)[id];
    if (!entry || !isCount(entry.games) || !isCount(entry.totalTurns)) return;

    statistics[id] = {
      games: entry.games,
      totalTurns: entry.totalTurns,
      bestTimeMs: isCount(entry.bestTimeMs) ? entry.bestTimeMs : null,
    };
  });
  return statistics;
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
