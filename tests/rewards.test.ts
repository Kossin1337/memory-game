import { describe, expect, it } from "vitest";

import {
  ACHIEVEMENTS,
  evaluate,
  getAchievement,
} from "../src/game/achievements";
import { DIFFICULTIES, pairsFor } from "../src/game/config";
import { dailySeed } from "../src/game/daily";
import { recordGame } from "../src/game/record";
import {
  AWARDS_TOTAL,
  DAILY_BONUS,
  awardRewardId,
  awardsPaid,
  dailyRewardId,
  gameSparks,
  payGame,
  settle,
  tableSparks,
} from "../src/game/rewards";
import {
  IGameResult,
  Statistics,
  emptyStatistics,
} from "../src/game/statistics";
import { IWallet, emptyWallet, parseWallet, pay } from "../src/game/wallet";

import { gameResult } from "./helpers";

const noon = (date: number) => new Date(2025, 2, date, 12).getTime();

/* an ordinary game: one star, and nothing unlocked but the first win */
const plain = (result: Partial<IGameResult> = {}) =>
  gameResult({
    turns: 16,
    misses: 10,
    bestStreak: 2,
    timeMs: 300000,
    finishedAt: noon(9),
    pattern: "343000",
    ...result,
  });

const hard = {
  difficultyId: "hard",
  pairs: 15,
  turns: 40,
  misses: 25,
} as const;

const reward = (id: string) => getAchievement(id)!.reward;

const having = (...ids: string[]): Statistics => ({
  ...emptyStatistics(),
  achievements: Object.fromEntries(ids.map((id) => [id, 1])),
});

describe("what a game pays", () => {
  it("is a third of a spark for every pair and star", () => {
    const table = DIFFICULTIES.map((difficulty) => {
      const pairs = pairsFor(difficulty);
      return [
        difficulty.id,
        gameSparks(pairs, 1),
        gameSparks(pairs, 2),
        gameSparks(pairs, 3),
      ];
    });

    expect(table).toEqual([
      ["easy", 2, 4, 6],
      ["casual", 3, 7, 10],
      ["hard", 5, 10, 15],
      ["ultra", 7, 14, 21],
      ["mega", 9, 19, 28],
      ["giga", 12, 24, 36],
      ["titan", 15, 30, 45],
    ]);
    expect(gameSparks(-3, 3)).toBe(0);
    expect(gameSparks(NaN, 3)).toBe(0);
  });

  it("is a token for a game with more players", () => {
    expect(DIFFICULTIES.map((d) => tableSparks(pairsFor(d)))).toEqual([
      2, 2, 3, 4, 5, 6, 8,
    ]);
  });

  it("goes into the wallet with the reward of what it unlocked", () => {
    const recorded = recordGame(emptyStatistics(), plain());
    const { payout, wallet } = payGame(recorded, emptyWallet());

    expect(recorded.unlocked).toEqual(["first-game"]);
    expect(payout).toEqual({
      game: 2,
      daily: 0,
      dailyRewardId: null,
      awards: [{ id: "first-game", amount: reward("first-game") }],
      total: 2 + reward("first-game"),
    });
    expect(wallet.sparks).toBe(payout.total);
    expect(wallet.earned).toBe(payout.total);
    expect(wallet.paid).toEqual([awardRewardId("first-game")]);
  });

  it("is more for more stars", () => {
    const first = recordGame(emptyStatistics(), plain());
    const good = recordGame(first.statistics, plain({ turns: 10, misses: 4 }));
    expect(good.stars).toBe(3);
    expect(payGame(good, emptyWallet()).payout.game).toBe(6);
    expect(payGame(first, emptyWallet()).payout.game).toBe(2);
  });

  it("does not trust a game that claims more pairs than its board has", () => {
    const recorded = recordGame(emptyStatistics(), plain({ pairs: 5000 }));
    /* never more than the best game on its board */
    expect(payGame(recorded, emptyWallet()).payout.game).toBe(
      gameSparks(6, recorded.stars)
    );
    expect(payGame(recorded, emptyWallet()).payout.game).toBeLessThanOrEqual(6);
  });

  it("is a token and no more for a game with more players", () => {
    const recorded = recordGame(
      having("together-1"),
      plain({ ...hard, players: 3, misses: 0, turns: 15 })
    );
    expect(recorded.kind).toBe("multiplayer");

    const wallet = pay(emptyWallet(), awardRewardId("together-1"), 20);
    const { payout } = payGame(recorded, wallet);
    expect(payout).toMatchObject({ game: 3, daily: 0, awards: [], total: 3 });
  });
});

describe("the daily bonus", () => {
  const seed = dailySeed("2025-03-09");
  const first = recordGame(
    having("first-game", "daily-1"),
    plain({ ...hard, seed })
  );
  const settled = [
    awardRewardId("first-game"),
    awardRewardId("daily-1"),
  ].reduce((wallet, id) => pay(wallet, id, 20), emptyWallet());

  it("is paid for the first finish of the day", () => {
    const { payout, wallet } = payGame(first, settled);

    expect(first.daily?.day).toBe("2025-03-09");
    expect(payout).toMatchObject({
      game: 5,
      daily: DAILY_BONUS,
      dailyRewardId: dailyRewardId("2025-03-09"),
      total: 5 + DAILY_BONUS,
    });
    expect(wallet.sparks).toBe(settled.sparks + 5 + DAILY_BONUS);
    expect(wallet.paid).toContain("daily:2025-03-09");
  });

  it("is not paid for practice, and neither is the game", () => {
    const paid = payGame(first, settled).wallet;
    const again = recordGame(
      first.statistics,
      plain({ ...hard, seed, misses: 0, turns: 15, bestStreak: 15 })
    );
    expect(again.kind).toBe("practice");

    const { payout, wallet } = payGame(again, paid);
    expect(payout).toEqual({
      game: 0,
      daily: 0,
      dailyRewardId: null,
      awards: [],
      total: 0,
    });
    expect(wallet).toBe(paid);
  });

  it("is paid once a day, whatever the statistics say", () => {
    /* the statistics were reset and the challenge of the day played again */
    const paid = payGame(first, settled).wallet;
    const afresh = recordGame(emptyStatistics(), plain({ ...hard, seed }));
    expect(afresh.kind).toBe("solo");
    expect(afresh.daily).not.toBeNull();

    const { payout } = payGame(afresh, paid);
    expect(payout.daily).toBe(0);
    expect(payout.dailyRewardId).toBeNull();
    expect(payout.game).toBe(5);
  });

  it("comes again the next day", () => {
    const paid = payGame(first, settled).wallet;
    const next = recordGame(
      first.statistics,
      plain({
        ...hard,
        seed: dailySeed("2025-03-10"),
        finishedAt: noon(10),
      })
    );
    expect(payGame(next, paid).payout.daily).toBe(DAILY_BONUS);
  });
});

describe("paying the awards", () => {
  it("pays every unlocked one, once", () => {
    const stats = having("first-game", "games-100", "no-miss");
    const first = settle(stats, emptyWallet(), 5);
    const sum = reward("first-game") + reward("games-100") + reward("no-miss");

    expect(first.unlocked).toEqual([]);
    expect(first.payments.map(({ achievementId }) => achievementId)).toEqual([
      "first-game",
      "games-100",
      "no-miss",
    ]);
    expect(first.wallet.sparks).toBe(sum);
    expect(first.wallet.earned).toBe(sum);
    expect(awardsPaid(first.wallet)).toBe(sum);

    const again = settle(first.statistics, first.wallet, 6);
    expect(again.payments).toEqual([]);
    expect(again.unlocked).toEqual([]);
    expect(again.wallet).toBe(first.wallet);
    expect(again.statistics).toBe(first.statistics);
  });

  it("makes up for what was unlocked before there were sparks", () => {
    /* every award of the version before, and a wallet as the first run finds it */
    const before = [
      "first-game",
      "games-10",
      "games-50",
      "games-100",
      "all-boards",
      "three-stars",
      "three-stars-hard",
      "three-stars-ultra",
      "no-miss",
      "lucky-guess",
      "streak-3",
      "streak-5",
      "streak-8",
      "comeback",
      "speed-easy",
      "speed-casual",
      "speed-hard",
      "speed-ultra",
      "days-3",
      "days-7",
      "decks-3",
      "decks-all",
      "daily-1",
      "daily-7",
    ];
    const sum = before.reduce((total, id) => total + reward(id), 0);
    const { wallet, payments, unlocked } = settle(
      having(...before, "long-gone"),
      parseWallet(null),
      5
    );

    expect(sum).toBe(1230);
    /* so much at once is Pocket Money, too */
    expect(unlocked).toEqual(["sparks-500"]);
    expect(payments).toHaveLength(before.length + 1);
    expect(wallet.sparks).toBe(sum + reward("sparks-500"));
    /* an award that is gone pays nothing */
    expect(wallet.paid).not.toContain(awardRewardId("long-gone"));
  });

  it("does not pay again after a reset of the statistics", () => {
    const first = recordGame(emptyStatistics(), plain());
    const paid = payGame(first, emptyWallet()).wallet;

    /* Reset All Statistics: the wallet stays */
    const again = recordGame(emptyStatistics(), plain());
    expect(again.unlocked).toEqual(["first-game"]);

    const { payout, wallet } = payGame(again, paid);
    expect(payout.awards).toEqual([{ id: "first-game", amount: 0 }]);
    expect(payout.total).toBe(2);
    expect(wallet.sparks).toBe(paid.sparks + 2);
    expect(wallet.paid).toEqual(paid.paid);
  });

  it("unlocks what the wallet has earned, with the time it was told", () => {
    const wallet: IWallet = {
      ...emptyWallet(),
      owned: ["deck:neon"],
      casts: { glimpse: 5 },
    };
    const { statistics, unlocked, payments } = settle(
      emptyStatistics(),
      wallet,
      777
    );

    expect(unlocked).toEqual(["owned-1", "spell-1", "spell-tier-2"]);
    expect(statistics.achievements).toEqual({
      "owned-1": 777,
      "spell-1": 777,
      "spell-tier-2": 777,
    });
    expect(payments.map(({ amount }) => amount)).toEqual([20, 20, 20]);
  });

  it("goes on when a payment unlocks the next award, and then stops", () => {
    /* twenty short of Pocket Money, and a common award that was never paid */
    const wallet = { ...emptyWallet(), sparks: 0, earned: 480 };
    const settled = settle(having("first-game"), wallet, 9);

    expect(settled.unlocked).toEqual(["sparks-500"]);
    expect(settled.payments.map(({ achievementId }) => achievementId)).toEqual([
      "first-game",
      "sparks-500",
    ]);
    expect(settled.wallet.earned).toBe(
      480 + reward("first-game") + reward("sparks-500")
    );
    expect(settled.statistics.achievements["sparks-500"]).toBe(9);

    const again = settle(settled.statistics, settled.wallet, 10);
    expect(again.wallet).toBe(settled.wallet);
    expect(again.statistics).toBe(settled.statistics);
  });

  it("settles in the end even when everything unlocks at once", () => {
    const everything = having(
      ...ACHIEVEMENTS.filter(
        ({ id }) => !["sparks-500", "sparks-2500", "completionist"].includes(id)
      ).map(({ id }) => id)
    );
    const settled = settle(everything, emptyWallet(), 3);

    /* the rewards add up to both spark awards, and those to the last one */
    expect([...settled.unlocked].sort()).toEqual([
      "completionist",
      "sparks-2500",
      "sparks-500",
    ]);
    expect(settled.payments).toHaveLength(ACHIEVEMENTS.length);
    expect(settled.wallet.earned).toBe(AWARDS_TOTAL);
    expect(awardsPaid(settled.wallet)).toBe(AWARDS_TOTAL);
    expect(new Set(settled.wallet.paid).size).toBe(ACHIEVEMENTS.length);
    expect(settle(settled.statistics, settled.wallet, 4).payments).toEqual([]);
  });

  it("gives up quietly when the wallet can't note another payment", () => {
    const full: IWallet = {
      ...emptyWallet(),
      paid: Array.from({ length: 1000 }, (_, i) => `daily:${i}`),
    };
    const settled = settle(having("first-game"), full, 3);

    expect(settled.payments).toEqual([]);
    expect(settled.wallet).toBe(full);
  });

  it("shows up in what a game paid when the game tipped the scales", () => {
    /* six sparks short of Pocket Money: a three-star game on Easy is enough */
    const wallet = ["first-game", "three-stars", "streak-3"].reduce(
      (purse, id) => pay(purse, awardRewardId(id), 20),
      {
        ...emptyWallet(),
        sparks: 100,
        earned: 434,
      }
    );
    expect(wallet.earned).toBe(494);

    const recorded = recordGame(
      having("first-game", "three-stars", "streak-3"),
      plain({ turns: 10, misses: 4 })
    );
    expect(recorded.unlocked).toEqual([]);

    const { payout, statistics } = payGame(recorded, wallet);
    expect(payout.game).toBe(6);
    expect(payout.awards).toEqual([
      { id: "sparks-500", amount: reward("sparks-500") },
    ]);
    expect(payout.total).toBe(6 + reward("sparks-500"));
    expect(statistics.achievements).toHaveProperty("sparks-500");
  });
});

describe("a perfect game", () => {
  it("is not one a Ward helped with", async () => {
    const { addResult, emptyStatistics } =
      await import("../src/game/statistics");
    const { gameResult } = await import("./helpers");
    const clean = {
      difficultyId: "mega",
      pairs: 28,
      turns: 28,
      misses: 0,
    } as const;

    const warded = addResult(
      emptyStatistics(),
      gameResult({ ...clean, casts: { ward: 1 } })
    );
    expect(warded.mega.perfectGames).toBe(0);

    const other = addResult(
      emptyStatistics(),
      gameResult({ ...clean, casts: { glimpse: 2 } })
    );
    expect(other.mega.perfectGames).toBe(1);
  });
});

describe("five different decks in a row", () => {
  const after = (...decks: string[]) =>
    decks.reduce(
      (statistics, deckId, i) =>
        recordGame(
          statistics,
          gameResult({
            deckId: deckId as IGameResult["deckId"],
            finishedAt: Date.UTC(2026, 0, 5, 12, i),
          })
        ).statistics,
      emptyStatistics()
    );
  const variety = (...decks: string[]) =>
    evaluate(after(...decks)).progress["variety-5"].value;

  it("count back from the last game to the first deck seen twice", () => {
    expect(variety()).toBe(0);
    expect(variety("ghosts")).toBe(1);
    expect(variety("ghosts", "neon", "pixel")).toBe(3);
    expect(variety("ghosts", "neon", "ghosts")).toBe(2);
    expect(variety("ghosts", "ghosts")).toBe(1);
    expect(variety("ghosts", "neon", "pixel", "glass", "ghosts")).toBe(4);
  });

  it("are an award, and it stays after the same deck twice", () => {
    const five = after("ghosts", "neon", "pixel", "glass", "arcana");
    expect(five.achievements).toHaveProperty("variety-5");
    const more = recordGame(
      five,
      gameResult({ deckId: "arcana", finishedAt: Date.UTC(2026, 0, 5, 13) })
    ).statistics;
    expect(more.achievements).toHaveProperty("variety-5");
  });
});
