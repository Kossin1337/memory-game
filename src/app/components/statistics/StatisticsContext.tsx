import React, { createContext, useCallback, useContext, useMemo } from "react";

import { dailyChallenge, dailyDay } from "../../../game/daily";
import { dayKey } from "../../../game/days";
import { IRecorded } from "../../../game/record";
import { Statistics, emptyStatistics } from "../../../game/statistics";
import { useMemoryGame } from "../../../hooks/useMemoryGame";
import { useToday } from "../../../hooks/useToday";

import AchievementToasts from "./AchievementToasts";

interface IStatisticsContext {
  statistics: Statistics;
  /* what the last finished game changed */
  last: IRecorded | null;
  /* the same, but only while that game is still the one on the board */
  recorded: IRecorded | null;
  /* the calendar day of the device, null until the page runs in a browser */
  today: string | null;
  /* the day of the daily challenge being played, null for any other game */
  playing: string | null;
  startDaily: () => void;
}

const StatisticsContext = createContext<IStatisticsContext>({
  statistics: emptyStatistics(),
  last: null,
  recorded: null,
  today: null,
  playing: null,
  startDaily: () => undefined,
});

export const useStatisticsContext = () => useContext(StatisticsContext);

interface IStatisticsProvider {
  statistics: Statistics;
  last: IRecorded | null;
  game: ReturnType<typeof useMemoryGame>;
  children: React.ReactNode;
}

/*
 * Statistics are shown all over the place (sidebar, win summary, toasts), this
 * hands them down without a prop on every component in between.
 */
export const StatisticsProvider = ({
  statistics,
  last,
  game,
  children,
}: IStatisticsProvider) => {
  const today = useToday();
  const { start, seed, finishedAt } = game;

  /* deals without touching the saved difficulty and deck */
  const startDaily = useCallback(() => {
    const challenge = dailyChallenge(dayKey(Date.now()) ?? "");
    start(challenge.difficultyId, challenge.deckId, challenge.seed);
  }, [start]);

  const value = useMemo(
    () => ({
      statistics,
      last,
      recorded:
        last !== null && last.result.finishedAt === finishedAt ? last : null,
      today,
      playing: finishedAt === null ? dailyDay(seed) : null,
      startDaily,
    }),
    [statistics, last, finishedAt, today, seed, startDaily]
  );

  return (
    <StatisticsContext.Provider value={value}>
      {children}
      <AchievementToasts />
    </StatisticsContext.Provider>
  );
};
