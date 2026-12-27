import React, { createContext, useCallback, useContext, useMemo } from "react";

import { dailyChallenge, dailyDay } from "../../../game/daily";
import { dayKey } from "../../../game/days";
import { IRecorded } from "../../../game/record";
import { IGamePayout } from "../../../game/rewards";
import { Statistics, emptyStatistics } from "../../../game/statistics";
import { useMemoryGame } from "../../../hooks/useMemoryGame";
import { useRewards } from "../../../hooks/useRewards";
import { useToday } from "../../../hooks/useToday";

import AchievementToasts from "./AchievementToasts";

interface IStatisticsContext {
  statistics: Statistics;
  /* what the last finished game changed */
  last: IRecorded | null;
  /* the same, but only while that game is still the one on the board */
  recorded: IRecorded | null;
  /* the sparks that game paid */
  payout: IGamePayout | null;
  /* the calendar day of the device, null until the page runs in a browser */
  today: string | null;
  /* the day of the daily challenge being played, null for any other game */
  playing: string | null;
  startDaily: () => void;
  /* a room plays its own board, the daily one has to wait */
  locked: boolean;
}

const StatisticsContext = createContext<IStatisticsContext>({
  statistics: emptyStatistics(),
  last: null,
  recorded: null,
  payout: null,
  today: null,
  playing: null,
  startDaily: () => undefined,
  locked: false,
});

export const useStatisticsContext = () => useContext(StatisticsContext);

interface IStatisticsProvider {
  statistics: Statistics;
  last: IRecorded | null;
  game: Pick<ReturnType<typeof useMemoryGame>, "start" | "seed" | "finishedAt">;
  locked?: boolean;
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
  locked = false,
  children,
}: IStatisticsProvider) => {
  const today = useToday();
  const { paid, celebration } = useRewards(statistics, last);
  const { start, seed, finishedAt } = game;

  /* deals without touching the saved difficulty and deck */
  const startDaily = useCallback(() => {
    const challenge = dailyChallenge(dayKey(Date.now()) ?? "");
    start(challenge.difficultyId, challenge.deckId, challenge.seed);
  }, [start]);

  const value = useMemo(() => {
    const recorded =
      last !== null && last.result.finishedAt === finishedAt ? last : null;
    return {
      statistics,
      last,
      recorded,
      payout:
        recorded !== null && paid?.recorded === recorded ? paid.payout : null,
      today,
      playing: finishedAt === null ? dailyDay(seed) : null,
      startDaily,
      locked,
    };
  }, [statistics, last, paid, finishedAt, today, seed, startDaily, locked]);

  return (
    <StatisticsContext.Provider value={value}>
      {children}
      <AchievementToasts celebration={celebration} />
    </StatisticsContext.Provider>
  );
};
