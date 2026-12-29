import { describe, expect, it } from "vitest";

import {
  ACHIEVEMENTS,
  SPEED_RUN_MS,
  evaluate,
  getAchievement,
  unlock,
} from "../src/game/achievements";
import { DECKS, DIFFICULTIES, pairsFor } from "../src/game/config";
import { dailySeed } from "../src/game/daily";
import { dayKey } from "../src/game/days";
import { recordGame } from "../src/game/record";
import { starLimits } from "../src/game/score";
import {
  IGameResult,
  Statistics,
  emptyStatistics,
  parseStatistics,
} from "../src/game/statistics";

import { gameResult } from "./helpers";

const noon = (date: number) => new Date(2025, 2, date, 12).getTime();

/* an ordinary game that unlocks nothing but the first win */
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

const play = (statistics: Statistics, ...results: Partial<IGameResult>[]) =>
  results.reduce(
    (stats, result) => recordGame(stats, plain(result)).statistics,
    statistics
  );

const unlockedBy = (...results: Partial<IGameResult>[]) =>
  Object.keys(play(emptyStatistics(), ...results).achievements);

const hard = {
  difficultyId: "hard",
  pairs: 15,
  turns: 40,
  misses: 25,
} as const;
const ultra = {
  difficultyId: "ultra",
  pairs: 21,
  turns: 60,
  misses: 39,
} as const;

describe("achievements", () => {
  it("are sixty and more, each with its own id, name and words", () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(60);
    expect(ACHIEVEMENTS.length).toBeLessThanOrEqual(75);
    for (const key of ["id", "title", "description"] as const) {
      expect(new Set(ACHIEVEMENTS.map((a) => a[key])).size).toBe(
        ACHIEVEMENTS.length
      );
    }
    ACHIEVEMENTS.forEach(({ title, description }) => {
      expect(title.length).toBeLessThanOrEqual(16);
      expect(description.length).toBeLessThanOrEqual(60);
    });
    expect(getAchievement("first-game")?.title).toBe("First Win");
    expect(getAchievement("nope")).toBeUndefined();
  });

  it("are all locked before the first game, with progress at nothing", () => {
    const { unlocked, progress } = evaluate(emptyStatistics());
    expect(unlocked).toEqual([]);
    ACHIEVEMENTS.forEach(({ id }) => {
      expect(progress[id].value).toBe(0);
      expect(progress[id].target).toBeGreaterThanOrEqual(1);
    });
  });

  it("start with the first win and nothing else for a plain game", () => {
    expect(unlockedBy({})).toEqual(["first-game"]);
  });

  it("count games: 10, 50 and 100", () => {
    let stats = emptyStatistics();
    const seen: Record<string, number> = {};
    for (let game = 1; game <= 100; game++) {
      stats = play(stats, {});
      ["games-10", "games-50", "games-100"].forEach((id) => {
        if (id in stats.achievements) seen[id] ??= game;
      });
      if (game === 7) {
        expect(evaluate(stats).progress["games-10"]).toEqual({
          value: 7,
          target: 10,
        });
        expect(evaluate(stats).progress["games-50"].value).toBe(7);
      }
    }
    expect(seen).toEqual({ "games-10": 10, "games-50": 50, "games-100": 100 });
  });

  it("want every board size for Four Boards", () => {
    const three = play(emptyStatistics(), {}, hard, ultra);
    expect(evaluate(three).progress["all-boards"]).toEqual({
      value: 3,
      target: 4,
    });
    expect(three.achievements).not.toHaveProperty("all-boards");

    const all = play(three, { difficultyId: "casual", pairs: 10 });
    expect(all.achievements).toHaveProperty("all-boards");
  });

  it("give Sharp for three stars, and its bigger brothers per board", () => {
    const limit = (id: "easy" | "hard" | "ultra") =>
      starLimits(pairsFor(DIFFICULTIES.find((d) => d.id === id)!)).three;

    expect(unlockedBy({ misses: limit("easy") + 1 })).not.toContain(
      "three-stars"
    );
    const easy = unlockedBy({ misses: limit("easy") });
    expect(easy).toContain("three-stars");
    expect(easy).not.toContain("three-stars-hard");

    expect(unlockedBy({ ...hard, misses: limit("hard") + 1 })).not.toContain(
      "three-stars-hard"
    );
    const onHard = unlockedBy({ ...hard, misses: limit("hard") });
    expect(onHard).toEqual(
      expect.arrayContaining(["three-stars", "three-stars-hard"])
    );
    expect(onHard).not.toContain("three-stars-ultra");

    expect(unlockedBy({ ...ultra, misses: limit("ultra") })).toEqual(
      expect.arrayContaining(["three-stars", "three-stars-ultra"])
    );
  });

  it("give Sixth Sense only for a game without a miss", () => {
    expect(unlockedBy({ turns: 7, misses: 1 })).not.toContain("no-miss");
    expect(unlockedBy({ turns: 6, misses: 0 })).toContain("no-miss");
  });

  it("give Lucky Guess when the first two cards are a pair", () => {
    expect(unlockedBy({ pattern: "100000" })).not.toContain("lucky-guess");
    expect(unlockedBy({ pattern: undefined })).not.toContain("lucky-guess");
    expect(unlockedBy({ pattern: "030000" })).toContain("lucky-guess");
  });

  it("give streaks of 3, 5 and 8 in one game", () => {
    const streaks = (bestStreak: number) =>
      unlockedBy({ ...hard, bestStreak }).filter((id) =>
        id.startsWith("streak")
      );

    expect(streaks(2)).toEqual([]);
    expect(streaks(3)).toEqual(["streak-3"]);
    expect(streaks(5)).toEqual(["streak-3", "streak-5"]);
    expect(streaks(7)).toEqual(["streak-3", "streak-5"]);
    expect(streaks(8)).toEqual(["streak-3", "streak-5", "streak-8"]);

    /* two short streaks do not add up */
    const twice = play(emptyStatistics(), { bestStreak: 2 }, { bestStreak: 2 });
    expect(evaluate(twice).progress["streak-3"]).toEqual({
      value: 2,
      target: 3,
    });
  });

  it("give Comeback for ten misses and five in a row in the same game", () => {
    expect(unlockedBy({ ...hard, misses: 9, bestStreak: 5 })).not.toContain(
      "comeback"
    );
    expect(unlockedBy({ ...hard, misses: 10, bestStreak: 4 })).not.toContain(
      "comeback"
    );
    expect(unlockedBy({ ...hard, misses: 10, bestStreak: 5 })).toContain(
      "comeback"
    );
    /* not from two different games */
    expect(
      unlockedBy({ ...hard, misses: 12 }, { ...hard, misses: 2, bestStreak: 6 })
    ).not.toContain("comeback");
  });

  it("give a speed run for each classic board at its own time", () => {
    DIFFICULTIES.filter(({ spells }) => !spells).forEach((difficulty) => {
      const game = {
        difficultyId: difficulty.id,
        pairs: pairsFor(difficulty),
        turns: 80,
        misses: 59,
      };
      const id = `speed-${difficulty.id}`;
      const limit = SPEED_RUN_MS[difficulty.id];

      expect(unlockedBy({ ...game, timeMs: limit + 1 })).not.toContain(id);
      const fast = unlockedBy({ ...game, timeMs: limit });
      expect(fast.filter((other) => other.startsWith("speed"))).toEqual([id]);
      /* a clock that ran backwards is not a record */
      expect(unlockedBy({ ...game, timeMs: -5 })).not.toContain(id);
    });
  });

  it("count days in a row: 3 and 7", () => {
    const days = (...dates: number[]) =>
      unlockedBy(...dates.map((date) => ({ finishedAt: noon(date) }))).filter(
        (id) => id.startsWith("days")
      );

    expect(days(9, 10)).toEqual([]);
    expect(days(9, 10, 12, 13)).toEqual([]);
    expect(days(9, 10, 11)).toEqual(["days-3"]);
    expect(days(9, 10, 11, 12, 13, 14)).toEqual(["days-3"]);
    expect(days(9, 10, 11, 12, 13, 14, 15)).toEqual(["days-3", "days-7"]);
    /* three games on one day are one day */
    expect(days(9, 9, 9)).toEqual([]);
  });

  it("count decks: three, then every deck there is", () => {
    const ids = DECKS.map(({ id }) => id);
    const decks = (count: number) =>
      unlockedBy(...ids.slice(0, count).map((deckId) => ({ deckId }))).filter(
        (id) => id.startsWith("decks")
      );

    expect(decks(2)).toEqual([]);
    expect(decks(3)).toEqual(["decks-3"]);
    expect(decks(4)).toEqual(["decks-3"]);
    expect(decks(ids.length - 1)).toEqual(["decks-3", "decks-5"]);
    expect(decks(ids.length)).toEqual(["decks-3", "decks-5", "decks-all"]);

    /* a deck that is no longer in the game does not help */
    const gone = play(
      emptyStatistics(),
      ...ids.slice(1).map((deckId) => ({ deckId })),
      { deckId: "long-gone" as "ghosts" }
    );
    expect(gone.achievements).not.toHaveProperty("decks-all");
    expect(evaluate(gone).progress["decks-all"]).toEqual({
      value: ids.length - 1,
      target: ids.length,
    });
  });

  it("count daily challenges: 1 and 7, a replay is not one more", () => {
    const daily = (date: number) => ({
      ...hard,
      seed: dailySeed(dayKey(noon(date))!),
      finishedAt: noon(date),
    });

    expect(unlockedBy(hard)).not.toContain("daily-1");
    expect(unlockedBy(daily(9))).toContain("daily-1");

    const six = play(emptyStatistics(), ...[1, 3, 5, 7, 9, 11].map(daily));
    const replayed = play(six, daily(11), daily(11));
    expect(replayed).toBe(six);
    expect(evaluate(replayed).progress["daily-7"]).toEqual({
      value: 6,
      target: 7,
    });
    expect(play(six, daily(20)).achievements).toHaveProperty("daily-7");
  });

  it("can all be unlocked, the ones there were from the start", () => {
    /* tests/awards.test.ts has a way to every one there is now */
    const original = [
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

    const every = (
      [
        ["first-game", {}],
        ["lucky-guess", { pattern: "000000" }],
        ["no-miss", { turns: 6, misses: 0 }],
        ["three-stars-hard", { ...hard, misses: 3 }],
        ["three-stars-ultra", { ...ultra, misses: 3 }],
        ["comeback", { ...hard, bestStreak: 8 }],
        ["daily-1", { ...hard, seed: dailySeed("2025-03-09") }],
      ] as const
    ).map(([, result]) => result);
    let stats = play(emptyStatistics(), ...every);

    DIFFICULTIES.forEach((difficulty) => {
      stats = play(stats, {
        difficultyId: difficulty.id,
        pairs: pairsFor(difficulty),
        timeMs: 15000,
      });
    });
    DECKS.forEach(({ id }) => (stats = play(stats, { deckId: id })));
    for (let date = 1; date <= 28; date++) {
      stats = play(
        stats,
        { finishedAt: noon(date) },
        {
          ...hard,
          seed: dailySeed(dayKey(noon(date))!),
          finishedAt: noon(date),
        },
        {},
        {}
      );
    }

    expect(Object.keys(stats.achievements)).toEqual(
      expect.arrayContaining(original)
    );
    const { unlocked, progress } = evaluate(stats);
    expect(unlocked).toEqual(expect.arrayContaining(original));
    expect(unlocked.sort()).toEqual(Object.keys(stats.achievements).sort());
    original.forEach((id) =>
      expect(progress[id].value).toBe(progress[id].target)
    );
  });
});

describe("unlocking", () => {
  it("remembers when, and tells what is new only once", () => {
    const first = recordGame(emptyStatistics(), plain({ finishedAt: 5000 }));
    expect(first.unlocked).toEqual(["first-game"]);
    expect(first.statistics.achievements).toEqual({ "first-game": 5000 });

    const second = recordGame(first.statistics, plain({ finishedAt: 9000 }));
    expect(second.unlocked).toEqual([]);
    expect(second.statistics.achievements).toEqual({ "first-game": 5000 });
  });

  it("stays unlocked when the numbers no longer say so", () => {
    const stats = { ...emptyStatistics(), achievements: { "games-100": 1 } };
    const { unlocked, progress } = evaluate(stats);

    expect(unlocked).toEqual(["games-100"]);
    expect(progress["games-100"]).toEqual({ value: 100, target: 100 });
    expect(unlock(stats, plain()).unlocked).not.toContain("games-100");
  });

  it("catches up on what saved numbers already earned", () => {
    const old = parseStatistics({
      easy: { games: 60, totalTurns: 700, bestTimeMs: 18000 },
    });
    const { unlocked } = recordGame(old, plain({ finishedAt: 7 }));

    expect(unlocked).toEqual([
      "first-game",
      "games-10",
      "games-50",
      "speed-easy",
    ]);
  });

  it("is only about the company in games with more players, and does not happen in practice", () => {
    const shared = recordGame(
      emptyStatistics(),
      plain({ players: 2, finishedAt: 5 })
    );
    expect(shared.kind).toBe("multiplayer");
    expect(shared.unlocked).toEqual(["together-1"]);
    expect(shared.statistics.achievements).toEqual({ "together-1": 5 });

    const seed = dailySeed("2025-03-09");
    const first = recordGame(emptyStatistics(), plain({ ...hard, seed }));
    const again = recordGame(
      first.statistics,
      plain({ ...hard, seed, misses: 0, turns: 15, bestStreak: 15 })
    );
    expect(again.kind).toBe("practice");
    expect(again.unlocked).toEqual([]);
    expect(again.statistics).toBe(first.statistics);
    expect(again.stars).toBe(3);
  });
});

describe("what a finished game has to tell", () => {
  it("has the score and the stars", () => {
    const { score, stars, kind } = recordGame(
      emptyStatistics(),
      plain({ timeMs: 100000 })
    );
    expect({ score, stars, kind }).toEqual({
      score: 600 + 20 - 120 - 200,
      stars: 1,
      kind: "solo",
    });
  });

  it("names the records that fell, but not on a first game", () => {
    const first = recordGame(emptyStatistics(), plain());
    expect(first.records).toEqual({ time: false, turns: false, score: false });

    const better = recordGame(
      first.statistics,
      plain({ turns: 12, misses: 6, timeMs: 100000 })
    );
    expect(better.records).toEqual({ time: true, turns: true, score: true });

    const slower = recordGame(
      better.statistics,
      plain({ turns: 11, misses: 5, timeMs: 400000 })
    );
    expect(slower.records).toEqual({ time: false, turns: true, score: false });

    const same = recordGame(slower.statistics, plain({ turns: 11, misses: 5 }));
    expect(same.records).toEqual({ time: false, turns: false, score: false });
  });

  it("does not call a record what old numbers can't show", () => {
    const old = parseStatistics({
      easy: { games: 3, totalTurns: 40, bestTimeMs: 90000 },
    });
    expect(recordGame(old, plain({ timeMs: 50000 })).records).toEqual({
      time: true,
      turns: false,
      score: false,
    });
  });

  it("hands over the result of a daily challenge", () => {
    const seed = dailySeed("2025-03-09");
    const { daily, statistics } = recordGame(
      emptyStatistics(),
      plain({ ...hard, seed, pattern: "012345678901234" })
    );

    expect(daily).toMatchObject({
      day: "2025-03-09",
      turns: 40,
      pattern: "012345678901234",
    });
    expect(recordGame(statistics, plain({ ...hard, seed })).daily).toBeNull();
    expect(recordGame(statistics, plain()).daily).toBeNull();
  });
});
