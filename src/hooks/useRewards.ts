import { useEffect, useRef, useState } from "react";

import { IRecorded } from "../game/record";
import { IGamePayout, payGame } from "../game/rewards";
import { Statistics } from "../game/statistics";
import { useWalletContext } from "../app/components/wallet/WalletContext";
import { settleStored } from "./useStatistics";

/* how long a celebration is on screen, see AchievementToasts */
export const CELEBRATION_MS = 6000;

/* what there is to cheer about: shown as toasts */
export interface ICelebration {
  /* goes up with every new one */
  key: number;
  /* ids of achievements, the first unlocked first */
  awards: string[];
  /* those of them that pay nothing: paid before the statistics were reset */
  unpaid: string[];
  /* sparks for achievements that were unlocked before rewards existed */
  backPay: number;
  /* after a win the fanfare plays first */
  afterGame: boolean;
  at: number;
}

const QUIET: ICelebration = {
  key: 0,
  awards: [],
  unpaid: [],
  backPay: 0,
  afterGame: false,
  at: 0,
};

/* one that is still on screen is added to, not replaced */
const cheer = (
  shown: ICelebration,
  more: Pick<ICelebration, "awards" | "unpaid" | "backPay" | "afterGame">,
  now: number
): ICelebration => {
  const running = now - shown.at < CELEBRATION_MS;
  return {
    key: shown.key + 1,
    awards: running
      ? [
          ...shown.awards,
          ...more.awards.filter((id) => !shown.awards.includes(id)),
        ]
      : more.awards,
    unpaid: running ? [...shown.unpaid, ...more.unpaid] : more.unpaid,
    backPay: (running ? shown.backPay : 0) + more.backPay,
    afterGame: more.afterGame,
    at: now,
  };
};

/*
 * Pays what playing earns. A finished game is paid when it is recorded, once:
 * a few sparks for the game and the bonus of the daily challenge. Achievements
 * are paid whenever one is unlocked and not paid yet, whatever unlocked it and
 * however long ago: the wallet remembers what it paid, so nothing is paid
 * twice and a payment that got lost is made up for.
 */
export const useRewards = (statistics: Statistics, last: IRecorded | null) => {
  const { wallet, ready, pay, earn } = useWalletContext();
  const [paid, setPaid] = useState<{
    recorded: IRecorded;
    payout: IGamePayout;
  } | null>(null);
  const [celebration, setCelebration] = useState<ICelebration>(QUIET);

  const paidGame = useRef<IRecorded | null>(null);
  /* achievements that have had their toast */
  const cheered = useRef(new Set<string>());

  useEffect(() => {
    if (last === null || paidGame.current === last) return;
    paidGame.current = last;

    const { payout } = payGame(last, wallet);
    setPaid({ recorded: last, payout });
    earn(payout.game);
    if (payout.dailyRewardId !== null) {
      pay(payout.dailyRewardId, payout.daily);
    }

    /* the achievements themselves are paid below, like all the others */
    const awards = payout.awards.map(({ id }) => id);
    awards.forEach((id) => cheered.current.add(id));
    if (awards.length) {
      const unpaid = payout.awards
        .filter(({ amount }) => amount === 0)
        .map(({ id }) => id);
      setCelebration((shown) =>
        cheer(
          shown,
          { awards, unpaid, backPay: 0, afterGame: true },
          Date.now()
        )
      );
    }
  }, [last, wallet, earn, pay]);

  useEffect(() => {
    /* an empty wallet that is only not read yet would be paid everything */
    if (!ready) return;

    const { unlocked, payments } = settleStored(wallet, Date.now());
    payments.forEach(({ rewardId, amount }) => pay(rewardId, amount));

    const awards = unlocked.filter((id) => !cheered.current.has(id));
    unlocked.forEach((id) => cheered.current.add(id));
    /* what is paid without a toast of its own was unlocked some time ago */
    const backPay = payments
      .filter(({ achievementId }) => !cheered.current.has(achievementId))
      .reduce((sum, { amount }) => sum + amount, 0);
    payments.forEach(({ achievementId }) => cheered.current.add(achievementId));

    if (awards.length || backPay > 0) {
      const unpaid = awards.filter(
        (id) => !payments.some(({ achievementId }) => achievementId === id)
      );
      setCelebration((shown) =>
        cheer(shown, { awards, unpaid, backPay, afterGame: false }, Date.now())
      );
    }
  }, [ready, wallet, statistics, pay]);

  return { paid, celebration };
};
