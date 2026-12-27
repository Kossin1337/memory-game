// @vitest-environment jsdom
import React from "react";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  WalletProvider,
  useWalletContext,
} from "../src/app/components/wallet/WalletContext";
import { getAchievement } from "../src/game/achievements";
import { dailySeed } from "../src/game/daily";
import { DAILY_BONUS } from "../src/game/rewards";
import { IGameResult } from "../src/game/statistics";
import { useRewards } from "../src/hooks/useRewards";
import { useStatistics } from "../src/hooks/useStatistics";

import { gameResult } from "./helpers";

vi.mock("../src/app/sound/engine", () => ({ play: vi.fn() }));

const STATISTICS = "memory-game:statistics";
const WALLET = "memory-game:wallet";

const reward = (id: string) => getAchievement(id)!.reward;
const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? "null");

/* an ordinary game: one star, nothing unlocked but the first win */
const plain = (result: Partial<IGameResult> = {}) =>
  gameResult({
    turns: 16,
    misses: 10,
    bestStreak: 2,
    timeMs: 300000,
    finishedAt: new Date(2026, 2, 9, 12).getTime(),
    pattern: "343000",
    ...result,
  });

/* statistics, wallet and rewards as the application wires them */
const mount = () =>
  renderHook(
    () => {
      const statistics = useStatistics();
      const rewards = useRewards(statistics.statistics, statistics.last);
      return { ...statistics, ...rewards, purse: useWalletContext() };
    },
    {
      wrapper: ({ children }: { children: React.ReactNode }) =>
        React.createElement(WalletProvider, null, children),
    }
  );

describe("useRewards", () => {
  beforeEach(() => localStorage.clear());
  /* a hook left over from the test before would pay from its own wallet */
  afterEach(cleanup);

  it("pays a finished game and what it unlocked, once", () => {
    const { result, rerender } = mount();
    act(() => result.current.record(plain()));

    const total = 2 + reward("first-game");
    expect(result.current.paid?.payout).toMatchObject({
      game: 2,
      awards: [{ id: "first-game", amount: reward("first-game") }],
      total,
    });
    expect(result.current.purse.wallet.sparks).toBe(total);
    expect(stored(WALLET)).toMatchObject({
      sparks: total,
      earned: total,
      paid: ["achievement:first-game"],
    });
    expect(result.current.celebration.awards).toEqual(["first-game"]);
    expect(result.current.celebration.afterGame).toBe(true);

    /* drawing again, or a wallet that changes, is not another game */
    rerender();
    act(() => result.current.purse.earn(5));
    expect(stored(WALLET).sparks).toBe(total + 5);
    expect(stored(WALLET).paid).toEqual(["achievement:first-game"]);
  });

  it("pays every game, and each award only the first time", () => {
    const { result } = mount();
    act(() => result.current.record(plain()));
    act(() => result.current.record(plain({ finishedAt: Date.now() + 1 })));

    expect(stored(WALLET).sparks).toBe(2 + 2 + reward("first-game"));
    expect(result.current.paid?.payout).toMatchObject({ game: 2, awards: [] });
  });

  it("pays the daily bonus once, and nothing for practice", () => {
    const { result } = mount();
    const daily = {
      difficultyId: "hard",
      pairs: 15,
      turns: 40,
      misses: 25,
      seed: dailySeed("2026-03-09"),
    } as const;

    act(() => result.current.record(plain(daily)));
    expect(result.current.paid?.payout).toMatchObject({
      game: 5,
      daily: DAILY_BONUS,
    });
    const after = stored(WALLET);
    expect(after.paid).toContain("daily:2026-03-09");
    expect(after.sparks).toBe(
      5 + DAILY_BONUS + reward("first-game") + reward("daily-1")
    );

    act(() => result.current.record(plain({ ...daily, misses: 0, turns: 15 })));
    expect(result.current.last?.kind).toBe("practice");
    expect(result.current.paid?.payout.total).toBe(0);
    expect(stored(WALLET)).toEqual(after);
  });

  it("pays a token for a game with more players", () => {
    const { result } = mount();
    act(() => result.current.record(plain({ players: 2 })));

    expect(stored(WALLET).sparks).toBe(2 + reward("together-1"));
    expect(stored(STATISTICS).achievements).toHaveProperty("together-1");
    expect(stored(STATISTICS).easy.games).toBe(0);
  });

  it("makes up for awards that were unlocked before, once across reloads", () => {
    localStorage.setItem(
      STATISTICS,
      JSON.stringify({
        easy: { games: 12, totalTurns: 150, bestTimeMs: 40000 },
        achievements: { "first-game": 5, "games-10": 6, "streak-3": 7 },
      })
    );
    const sum = reward("first-game") + reward("games-10") + reward("streak-3");

    const first = mount();
    expect(stored(WALLET)).toMatchObject({ sparks: sum, earned: sum });
    expect(first.result.current.celebration).toMatchObject({
      awards: [],
      backPay: sum,
      afterGame: false,
    });
    first.unmount();

    /* the next visit */
    const second = mount();
    expect(stored(WALLET)).toMatchObject({ sparks: sum, earned: sum });
    expect(second.result.current.celebration.key).toBe(0);
    expect(stored(WALLET).paid).toHaveLength(3);
  });

  it("unlocks what the wallet earned when the wallet changes", () => {
    const { result } = mount();
    expect(stored(STATISTICS)).toBeNull();

    act(() => result.current.purse.cast("glimpse"));
    expect(stored(STATISTICS).achievements).toHaveProperty("spell-1");
    expect(result.current.statistics.achievements).toHaveProperty("spell-1");
    expect(stored(WALLET).sparks).toBe(reward("spell-1"));
    expect(result.current.celebration.awards).toEqual(["spell-1"]);
    expect(result.current.celebration.afterGame).toBe(false);

    /* four more casts: the spell evolves */
    for (let i = 0; i < 4; i++) {
      act(() => result.current.purse.cast("glimpse"));
    }
    expect(stored(STATISTICS).achievements).toHaveProperty("spell-tier-2");
    expect(stored(WALLET).sparks).toBe(
      reward("spell-1") + reward("spell-tier-2")
    );
  });

  it("follows a payment to the award it unlocks, and stops there", () => {
    localStorage.setItem(
      WALLET,
      JSON.stringify({ version: 1, sparks: 3, earned: 495, paid: [] })
    );
    const { result } = mount();
    act(() => result.current.record(plain()));

    /* 495 + 2 for the game + 20 for the first win: over 500 */
    const expected = 495 + 2 + reward("first-game") + reward("sparks-500");
    expect(stored(WALLET).earned).toBe(expected);
    expect(stored(STATISTICS).achievements).toHaveProperty("sparks-500");
    expect(result.current.paid?.payout.awards.map(({ id }) => id)).toEqual([
      "first-game",
      "sparks-500",
    ]);
    expect(result.current.celebration.awards).toEqual([
      "first-game",
      "sparks-500",
    ]);

    act(() => result.current.purse.earn(1));
    expect(stored(WALLET).earned).toBe(expected + 1);
    expect(stored(WALLET).paid).toHaveLength(2);
  });

  it("keeps the wallet through a reset, and does not pay twice after it", () => {
    const { result } = mount();
    act(() => result.current.record(plain()));
    const before = stored(WALLET);

    act(() => result.current.reset());
    expect(stored(STATISTICS).achievements).toEqual({});
    expect(stored(WALLET)).toEqual(before);

    act(() => result.current.record(plain({ finishedAt: Date.now() + 5 })));
    expect(result.current.last?.unlocked).toEqual(["first-game"]);
    expect(result.current.paid?.payout).toMatchObject({
      game: 2,
      awards: [{ id: "first-game", amount: 0 }],
      total: 2,
    });
    expect(stored(WALLET).sparks).toBe(before.sparks + 2);
    expect(stored(WALLET).paid).toEqual(before.paid);
  });
});
