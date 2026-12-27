import { unlock } from "./achievements";
import { dailyDay } from "./daily";
import { Stars, scoreOf, starsOf } from "./score";
import {
  IDailyResult,
  IGameResult,
  Statistics,
  addResult,
  isPractice,
} from "./statistics";

export interface IRecorded {
  statistics: Statistics;
  result: IGameResult;
  /* practice: a daily challenge played again, it leaves no trace */
  kind: "solo" | "multiplayer" | "practice";
  score: number;
  stars: Stars;
  /* personal bests on this board that the game beat */
  records: { time: boolean; turns: boolean; score: boolean };
  /* ids of the achievements this game unlocked */
  unlocked: string[];
  /* set when the game became the result of a day's challenge */
  daily: IDailyResult | null;
}

/* everything a finished game changes, and what there is to tell about it */
export const recordGame = (
  statistics: Statistics,
  result: IGameResult
): IRecorded => {
  const kind =
    result.players !== 1
      ? "multiplayer"
      : isPractice(statistics, result)
        ? "practice"
        : "solo";
  const counted = addResult(statistics, result);
  const recorded: Omit<IRecorded, "statistics"> = {
    result,
    kind,
    score: scoreOf(result),
    stars: starsOf(result),
    records: { time: false, turns: false, score: false },
    unlocked: [],
    daily: null,
  };

  if (kind === "practice" || counted === statistics) {
    return { ...recorded, statistics: counted };
  }
  /* a game with more players sets no records, but it can unlock something */
  if (kind === "multiplayer") {
    const shared = unlock(counted, result);
    return {
      ...recorded,
      statistics: shared.statistics,
      unlocked: shared.unlocked,
    };
  }

  const before = statistics[result.difficultyId];
  const after = counted[result.difficultyId];
  const day = dailyDay(result.seed);
  const next = unlock(counted, result);

  return {
    ...recorded,
    statistics: next.statistics,
    unlocked: next.unlocked,
    /* a first game on a board sets every record, that is no news */
    records: {
      time:
        before.bestTimeMs !== null &&
        after.bestTimeMs !== null &&
        after.bestTimeMs < before.bestTimeMs,
      turns:
        before.bestTurns !== null &&
        after.bestTurns !== null &&
        after.bestTurns < before.bestTurns,
      score: before.bestTurns !== null && after.bestScore > before.bestScore,
    },
    daily:
      (day !== null &&
        next.statistics.daily.results.find((entry) => entry.day === day)) ||
      null,
  };
};
