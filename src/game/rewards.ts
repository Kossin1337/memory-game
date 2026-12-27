import { ACHIEVEMENTS, getAchievement, unlock } from "./achievements";
import { getDifficulty, pairsFor } from "./config";
import { IRecorded } from "./record";
import { Stars } from "./score";
import { Statistics } from "./statistics";
import { IWallet, earn, pay, wasPaid } from "./wallet";

/*
 * What playing pays, in sparks. An achievement pays its reward once, a
 * finished game pays a little every time, and the first finish of the daily
 * challenge pays a bonus once a day.
 */
export const DAILY_BONUS = 25;

/* the ids rewards are remembered by in the wallet: paid once each */
export const awardRewardId = (achievementId: string): string =>
  `achievement:${achievementId}`;

export const dailyRewardId = (day: string): string => `daily:${day}`;

const whole = (value: number): number =>
  Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;

/* a third of a spark for every pair and star: 6 on Easy, 45 on Titan at best */
export const gameSparks = (pairs: number, stars: Stars): number =>
  Math.round((whole(pairs) * stars) / 3);

/* a game with more players: a token, whoever won */
export const tableSparks = (pairs: number): number =>
  Math.max(2, Math.round(whole(pairs) / 6));

/* everything all the achievements pay together */
export const AWARDS_TOTAL = ACHIEVEMENTS.reduce(
  (sum, { reward }) => sum + reward,
  0
);

/* the sparks that came from achievements so far */
export const awardsPaid = (wallet: IWallet): number =>
  ACHIEVEMENTS.reduce(
    (sum, { id, reward }) =>
      sum + (wasPaid(wallet, awardRewardId(id)) ? reward : 0),
    0
  );

export interface IPayment {
  achievementId: string;
  rewardId: string;
  amount: number;
}

export interface ISettled {
  statistics: Statistics;
  wallet: IWallet;
  /* ids of the achievements the wallet unlocked, oldest first */
  unlocked: string[];
  /* the rewards that were paid: unlocked now, or earlier and not paid yet */
  payments: IPayment[];
}

/*
 * Brings achievements and wallet in line: unlocks what the wallet has earned
 * (sparks, purchases, spells) and pays every unlocked achievement that was not
 * paid yet. A payment can unlock the next achievement, so this goes round
 * until nothing moves. Every round unlocks or pays something new, and each
 * achievement does both once: it ends, and running it again changes nothing.
 */
export const settle = (
  statistics: Statistics,
  wallet: IWallet,
  at: number
): ISettled => {
  const settled: ISettled = { statistics, wallet, unlocked: [], payments: [] };

  for (let round = 0; round <= ACHIEVEMENTS.length; round++) {
    const next = unlock(settled.statistics, undefined, settled.wallet, at);
    settled.statistics = next.statistics;
    settled.unlocked.push(...next.unlocked);

    const before = settled.wallet;
    ACHIEVEMENTS.forEach(({ id, reward }) => {
      const rewardId = awardRewardId(id);
      if (!(id in settled.statistics.achievements)) return;
      if (wasPaid(settled.wallet, rewardId)) return;

      settled.wallet = pay(settled.wallet, rewardId, reward);
      if (wasPaid(settled.wallet, rewardId)) {
        settled.payments.push({ achievementId: id, rewardId, amount: reward });
      }
    });
    if (!next.unlocked.length && settled.wallet === before) break;
  }
  return settled;
};

export interface IGamePayout {
  /* for the game itself */
  game: number;
  /* for the first finish of the day's challenge, 0 when there is none */
  daily: number;
  dailyRewardId: string | null;
  /*
   * what the game unlocked, also through the sparks it paid, with the sparks
   * for each: 0 for one that was paid before the statistics were reset
   */
  awards: { id: string; amount: number }[];
  total: number;
}

/*
 * What a finished game pays into a wallet, and the wallet and statistics
 * after all of it. Practice pays nothing: the board was known.
 */
export const payGame = (
  recorded: IRecorded,
  wallet: IWallet
): { payout: IGamePayout; wallet: IWallet; statistics: Statistics } => {
  const { result, kind, stars, daily } = recorded;
  const pairs = Math.min(
    whole(result.pairs),
    pairsFor(getDifficulty(result.difficultyId))
  );
  const game =
    kind === "solo"
      ? gameSparks(pairs, stars)
      : kind === "multiplayer"
        ? tableSparks(pairs)
        : 0;

  let purse = earn(wallet, game);
  const dailyId = daily === null ? null : dailyRewardId(daily.day);
  const bonus = dailyId !== null && !wasPaid(purse, dailyId) ? DAILY_BONUS : 0;
  if (dailyId !== null) purse = pay(purse, dailyId, DAILY_BONUS);

  const settled = settle(recorded.statistics, purse, result.finishedAt);
  const awards = [...recorded.unlocked, ...settled.unlocked]
    .filter((id) => getAchievement(id) !== undefined)
    .map((id) => ({
      id,
      amount:
        settled.payments.find(({ achievementId }) => achievementId === id)
          ?.amount ?? 0,
    }));

  return {
    payout: {
      game,
      daily: bonus,
      dailyRewardId: bonus > 0 ? dailyId : null,
      awards,
      total: game + bonus + awards.reduce((sum, { amount }) => sum + amount, 0),
    },
    wallet: settled.wallet,
    statistics: settled.statistics,
  };
};
