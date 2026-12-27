import { describe, expect, it } from "vitest";

import { DECKS, DIFFICULTIES, pairsFor } from "../src/game/config";
import { dailySeed } from "../src/game/daily";
import {
  advanceRun,
  dayKey,
  dayNumber,
  daysBetween,
  emptyRun,
  liveRun,
  parseRun,
} from "../src/game/days";
import { scoreOf } from "../src/game/score";
import {
  DAILY_LIMIT,
  HISTORY_LIMIT,
  IGameResult,
  Statistics,
  accuracyOf,
  addResult,
  emptyStatistics,
  formatDuration,
  formatPercent,
  isPractice,
  overviewOf,
  parseStatistics,
  totalGames,
} from "../src/game/statistics";

import { gameResult } from "./helpers";

/* noon, local time: far from midnight on any device */
const at = (year: number, month: number, date: number, hour = 12, minute = 0) =>
  new Date(year, month - 1, date, hour, minute).getTime();

const play = (statistics: Statistics, ...results: Partial<IGameResult>[]) =>
  results.reduce(
    (stats, result) => addResult(stats, gameResult(result)),
    statistics
  );

/* what the first version of the game saved */
const VERSION_1 = {
  easy: { games: 4, totalTurns: 40, bestTimeMs: 21000 },
  casual: { games: 2, totalTurns: 50, bestTimeMs: null },
  hard: { games: 0, totalTurns: 0, bestTimeMs: null },
  ultra: { games: 1, totalTurns: 70, bestTimeMs: 300000 },
};

describe("statistics from the first version", () => {
  it("keep their numbers", () => {
    const stats = parseStatistics(JSON.parse(JSON.stringify(VERSION_1)));

    expect(totalGames(stats)).toBe(7);
    expect(stats.easy).toMatchObject(VERSION_1.easy);
    expect(stats.casual).toMatchObject(VERSION_1.casual);
    expect(stats.ultra).toMatchObject(VERSION_1.ultra);
    expect(stats.version).toBe(2);
  });

  it("get what is new filled in with what can be known", () => {
    const stats = parseStatistics(VERSION_1);
    const overview = overviewOf(stats);

    /* every game counted was a whole board */
    expect(stats.pairs).toBe(4 * 6 + 2 * 10 + 21);
    expect(overview.turns).toBe(160);
    expect(overview.accuracy).toBeCloseTo(65 / 160);
    expect(overview.timeMs).toBe(0);
    expect(stats.easy.bestTurns).toBeNull();
    expect(stats.history).toEqual([]);
    expect(stats.days).toEqual(emptyRun());
    expect(stats.achievements).toEqual({});
  });

  it("go on counting", () => {
    const stats = play(parseStatistics(VERSION_1), {
      turns: 7,
      misses: 1,
      timeMs: 19000,
      finishedAt: at(2025, 3, 9),
    });

    expect(stats.easy.games).toBe(5);
    expect(stats.easy.totalTurns).toBe(47);
    expect(stats.easy.bestTimeMs).toBe(19000);
    expect(stats.easy.bestTurns).toBe(7);
    expect(stats.pairs).toBe(65 + 6);
    expect(stats.history).toHaveLength(1);
  });

  it("are read the same after being saved in the new shape", () => {
    const stats = play(parseStatistics(VERSION_1), {
      finishedAt: at(2025, 3, 9),
    });
    expect(parseStatistics(JSON.parse(JSON.stringify(stats)))).toEqual(stats);
  });
});

describe("counters", () => {
  const first = {
    difficultyId: "hard",
    deckId: DECKS[1].id,
    pairs: 15,
    turns: 30,
    misses: 15,
    bestStreak: 4,
    timeMs: 120000,
    finishedAt: at(2025, 3, 9),
  } as const;
  const second = {
    ...first,
    turns: 22,
    misses: 7,
    bestStreak: 6,
    timeMs: 80000,
    finishedAt: at(2025, 3, 9, 13),
  };
  const third = {
    ...first,
    turns: 15,
    misses: 0,
    bestStreak: 15,
    timeMs: 200000,
    finishedAt: at(2025, 3, 9, 14),
  };
  const stats = play(emptyStatistics(), first, second, third);

  it("are kept for the board that was played", () => {
    expect(stats.hard).toEqual({
      games: 3,
      totalTurns: 67,
      bestTurns: 15,
      bestTimeMs: 80000,
      totalTimeMs: 400000,
      perfectGames: 1,
      threeStarGames: 2,
      bestStreak: 15,
      bestScore: Math.max(...[first, second, third].map(scoreOf)),
    });
    expect(stats.easy).toEqual(emptyStatistics().easy);
  });

  it("add up to an overview", () => {
    const both = play(stats, {
      pairs: 6,
      turns: 9,
      misses: 3,
      bestStreak: 2,
      timeMs: 30000,
      finishedAt: at(2025, 3, 10),
    });

    expect(overviewOf(both)).toEqual({
      games: 4,
      timeMs: 430000,
      pairs: 51,
      turns: 76,
      accuracy: 51 / 76,
      longestStreak: 15,
      perfectGames: 1,
      threeStarGames: 3,
      bestScore: both.hard.bestScore,
      favouriteDeck: DECKS[1].id,
    });
    expect(both.decks).toEqual({ [DECKS[1].id]: 3, [DECKS[0].id]: 1 });
    expect(both.firstGameAt).toBe(first.finishedAt);
    expect(both.lastGameAt).toBe(at(2025, 3, 10));
  });

  it("have nothing to show before the first game", () => {
    expect(overviewOf(emptyStatistics())).toEqual({
      games: 0,
      timeMs: 0,
      pairs: 0,
      turns: 0,
      accuracy: null,
      longestStreak: 0,
      perfectGames: 0,
      threeStarGames: 0,
      bestScore: 0,
      favouriteDeck: null,
    });
  });

  it("leave the statistics they were given alone", () => {
    const before = emptyStatistics();
    play(before, first);
    expect(before).toEqual(emptyStatistics());
  });

  it("only count games with more players, nothing else", () => {
    const shared = play(stats, { ...third, players: 2 }, { players: 4 });
    expect(shared).toEqual({ ...stats, multiplayerGames: 2 });
  });

  it("clean up a result that makes no sense", () => {
    const odd = play(emptyStatistics(), {
      turns: 4.7,
      misses: 99,
      bestStreak: 99,
      timeMs: NaN,
      finishedAt: NaN,
    });

    expect(odd.easy).toMatchObject({
      games: 1,
      totalTurns: 4,
      bestTimeMs: 0,
      bestStreak: 6,
    });
    expect(odd.history).toEqual([]);
    expect(odd.days).toEqual(emptyRun());
    expect(odd.lastGameAt).toBeNull();
    expect(
      addResult(emptyStatistics(), {
        ...gameResult(),
        difficultyId: "impossible" as "easy",
      })
    ).toEqual(emptyStatistics());
  });
});

describe("history", () => {
  it("has the newest game first, with its score and stars", () => {
    const stats = play(
      emptyStatistics(),
      { turns: 14, misses: 8, finishedAt: at(2025, 3, 9) },
      {
        turns: 6,
        misses: 0,
        bestStreak: 6,
        timeMs: 20000,
        finishedAt: at(2025, 3, 10),
      }
    );

    expect(stats.history).toEqual([
      {
        at: at(2025, 3, 10),
        difficultyId: "easy",
        deckId: DECKS[0].id,
        turns: 6,
        misses: 0,
        timeMs: 20000,
        score: 660,
        stars: 3,
        daily: false,
      },
      expect.objectContaining({ at: at(2025, 3, 9), turns: 14, stars: 2 }),
    ]);
  });

  it("keeps the last 50 games", () => {
    let stats = emptyStatistics();
    for (let i = 0; i < HISTORY_LIMIT + 25; i++) {
      stats = play(stats, { turns: 6 + i, finishedAt: at(2025, 3, 9, 12, i) });
    }

    expect(stats.history).toHaveLength(HISTORY_LIMIT);
    expect(stats.history[0].turns).toBe(6 + HISTORY_LIMIT + 24);
    expect(stats.history[HISTORY_LIMIT - 1].turns).toBe(6 + 25);
    expect(stats.easy.games).toBe(HISTORY_LIMIT + 25);
  });
});

describe("days in a row", () => {
  const run = (...days: string[]) => days.reduce(advanceRun, emptyRun());

  it("names a day by the calendar of the device", () => {
    expect(dayKey(at(2025, 3, 9, 0, 0))).toBe("2025-03-09");
    expect(dayKey(at(2025, 3, 9, 23, 59))).toBe("2025-03-09");
    expect(dayKey(at(2025, 12, 31, 23, 59) + 60000)).toBe("2026-01-01");
    expect(dayKey(NaN)).toBeNull();
  });

  it("measures days over months, leap days and years", () => {
    expect(daysBetween("2024-02-28", "2024-03-01")).toBe(2);
    expect(daysBetween("2025-02-28", "2025-03-01")).toBe(1);
    expect(daysBetween("2025-12-31", "2026-01-01")).toBe(1);
    expect(daysBetween("2025-03-09", "2025-03-02")).toBe(-7);
    expect(dayNumber("2025-02-31")).toBeNull();
    expect(dayNumber("yesterday")).toBeNull();
  });

  it("grows over midnight, not within a day", () => {
    expect(run("2025-03-09", "2025-03-09")).toEqual({
      days: 1,
      current: 1,
      longest: 1,
      lastDay: "2025-03-09",
    });
    expect(run("2025-03-09", "2025-03-10", "2025-03-11")).toEqual({
      days: 3,
      current: 3,
      longest: 3,
      lastDay: "2025-03-11",
    });
  });

  it("counts two games around midnight as two days", () => {
    const stats = play(
      emptyStatistics(),
      { finishedAt: at(2025, 3, 9, 23, 59) },
      { finishedAt: at(2025, 3, 10, 0, 1) }
    );
    expect(stats.days).toMatchObject({ days: 2, current: 2, longest: 2 });
  });

  it("starts again after a day without a game and remembers the best", () => {
    expect(
      run("2025-03-09", "2025-03-10", "2025-03-11", "2025-03-13", "2025-03-14")
    ).toEqual({ days: 5, current: 2, longest: 3, lastDay: "2025-03-14" });
  });

  it("ignores a clock that was set back", () => {
    const before = run("2025-03-09", "2025-03-10");
    expect(advanceRun(before, "2025-03-08")).toBe(before);
    expect(advanceRun(before, "2024-01-01")).toBe(before);
    expect(advanceRun(before, "not a day")).toBe(before);

    const stats = play(
      emptyStatistics(),
      { finishedAt: at(2025, 3, 10) },
      { finishedAt: at(2025, 3, 8) }
    );
    expect(stats.days).toMatchObject({ days: 1, lastDay: "2025-03-10" });
    expect(stats.easy.games).toBe(2);
    expect(stats.firstGameAt).toBe(at(2025, 3, 8));
    expect(stats.lastGameAt).toBe(at(2025, 3, 10));
  });

  it("is over once a whole day went by", () => {
    const three = run("2025-03-09", "2025-03-10", "2025-03-11");
    expect(liveRun(three, "2025-03-11")).toBe(3);
    expect(liveRun(three, "2025-03-12")).toBe(3);
    expect(liveRun(three, "2025-03-13")).toBe(0);
    /* the clock is behind the last game: the run is still there */
    expect(liveRun(three, "2025-03-01")).toBe(3);
    expect(liveRun(emptyRun(), "2025-03-11")).toBe(0);
  });

  it("repairs a stored run that can't be", () => {
    expect(
      parseRun({ days: 1, current: 9, longest: 2, lastDay: "2025-03-11" })
    ).toEqual({
      days: 9,
      current: 9,
      longest: 9,
      lastDay: "2025-03-11",
    });
    expect(
      parseRun({ days: 4, current: 2, longest: 3, lastDay: "soon" })
    ).toEqual(emptyRun());
    expect(parseRun([1, 2, 3])).toEqual(emptyRun());
  });
});

describe("daily challenge results", () => {
  const daily = (day: string, result: Partial<IGameResult> = {}) => ({
    difficultyId: "hard" as const,
    pairs: 15,
    turns: 28,
    misses: 13,
    seed: dailySeed(day),
    finishedAt: at(2025, 3, Number(day.slice(-2))),
    ...result,
  });

  it("keep the first finished attempt of a day", () => {
    const first = play(
      emptyStatistics(),
      daily("2025-03-09", { pattern: "012301230123012" })
    );
    expect(first.daily.results).toEqual([
      expect.objectContaining({
        day: "2025-03-09",
        turns: 28,
        stars: 2,
        pattern: "012301230123012",
      }),
    ]);
    expect(first.history[0].daily).toBe(true);
    expect(first.hard.games).toBe(1);

    const again = daily("2025-03-09", { turns: 15, misses: 0 });
    expect(isPractice(first, gameResult(again))).toBe(true);
    /* a second go at a board that is known changes nothing at all */
    expect(play(first, again)).toBe(first);
  });

  it("do not mistake other seeded boards for a challenge", () => {
    const stats = play(
      emptyStatistics(),
      { seed: "room-42" },
      { seed: "daily-2025-13-45" },
      { seed: "daily-" }
    );
    expect(stats.daily.results).toEqual([]);
    expect(stats.easy.games).toBe(3);
    expect(isPractice(stats, gameResult({ seed: "room-42" }))).toBe(false);
  });

  it("count days in a row by the day of the board", () => {
    const stats = play(
      emptyStatistics(),
      daily("2025-03-09"),
      daily("2025-03-10"),
      /* started before midnight, finished after: still the board of the 11th */
      daily("2025-03-11", { finishedAt: at(2025, 3, 12, 0, 5) }),
      daily("2025-03-14")
    );

    expect(stats.daily.run).toEqual({
      days: 4,
      current: 1,
      longest: 3,
      lastDay: "2025-03-14",
    });
    expect(stats.daily.results.map(({ day }) => day)).toEqual([
      "2025-03-14",
      "2025-03-11",
      "2025-03-10",
      "2025-03-09",
    ]);
  });

  it("drop a pattern that does not fit the board", () => {
    const stats = play(
      emptyStatistics(),
      daily("2025-03-09", { pattern: "0101" }),
      daily("2025-03-10", { pattern: "x".repeat(15) })
    );
    expect(stats.daily.results.map(({ pattern }) => pattern)).toEqual(["", ""]);
  });

  it("keep the last 30 days", () => {
    let stats = emptyStatistics();
    for (let i = 0; i < DAILY_LIMIT + 10; i++) {
      const time = at(2025, 1, 1 + i);
      stats = play(stats, daily(dayKey(time)!, { finishedAt: time }));
    }
    expect(stats.daily.results).toHaveLength(DAILY_LIMIT);
    expect(stats.daily.results[0].day).toBe("2025-02-09");
    expect(stats.daily.run.days).toBe(DAILY_LIMIT + 10);
    expect(stats.daily.run.longest).toBe(DAILY_LIMIT + 10);
  });
});

describe("whatever is in storage", () => {
  it("is read without a complaint", () => {
    const garbage = [
      undefined,
      null,
      0,
      "nonsense",
      [],
      [1, 2],
      { version: 99 },
      { easy: null, history: "many", decks: 4, daily: [], days: "all" },
      {
        history: [null, 1, "x", {}, { at: "now" }],
        daily: { results: [null, {}] },
      },
      { achievements: { "first-game": "yes" }, decks: { ghosts: -3, x: NaN } },
    ];
    garbage.forEach((value) =>
      expect(parseStatistics(value)).toEqual(emptyStatistics())
    );
  });

  it("drops only the parts that are broken", () => {
    const good = {
      at: 1000,
      difficultyId: "easy",
      deckId: "anything",
      turns: 9,
      misses: 3,
      timeMs: 30000,
      score: 500,
      stars: 2,
      daily: false,
    };
    const stats = parseStatistics({
      easy: {
        games: 3,
        totalTurns: 30,
        bestTimeMs: -1,
        perfectGames: 9,
        bestScore: NaN,
      },
      casual: { games: 2.9, totalTurns: Infinity },
      pairs: -5,
      history: [
        good,
        { ...good, difficultyId: "extreme" },
        { ...good, at: NaN },
        { ...good, turns: 0 },
        { ...good, misses: 50, stars: 7, score: -1, daily: "yes" },
      ],
      achievements: { "first-game": 5, broken: null, ["x".repeat(41)]: 1 },
      decks: { anything: 2.5, none: 0 },
      multiplayerGames: -2,
      firstGameAt: "long ago",
      lastGameAt: 1000,
    });

    expect(stats.easy).toMatchObject({
      games: 3,
      bestTimeMs: null,
      perfectGames: 3,
      bestScore: 0,
    });
    expect(stats.casual.games).toBe(0);
    expect(stats.pairs).toBe(18);
    expect(stats.history).toEqual([
      good,
      { ...good, misses: 9, stars: 3, score: 0, daily: false },
    ]);
    expect(stats.achievements).toEqual({ "first-game": 5 });
    expect(stats.decks).toEqual({ anything: 2 });
    expect(stats.multiplayerGames).toBe(0);
    expect(stats.firstGameAt).toBeNull();
    expect(stats.lastGameAt).toBe(1000);
  });

  it("stays small however much there is", () => {
    const entry = {
      at: 1,
      difficultyId: "easy",
      deckId: "d",
      turns: 9,
      misses: 3,
      timeMs: 1,
      score: 1,
      stars: 1,
    };
    const many = (prefix: string) =>
      Object.fromEntries(
        Array.from({ length: 500 }, (_, i) => [`${prefix}${i}`, i + 1])
      );
    const stats = parseStatistics({
      history: Array.from({ length: 500 }, () => entry),
      decks: many("deck"),
      achievements: many("a"),
      daily: {
        results: Array.from({ length: 500 }, (_, i) => ({
          ...entry,
          day: dayKey(at(2020, 1, 1 + i)),
        })),
      },
    });

    expect(stats.history).toHaveLength(HISTORY_LIMIT);
    expect(stats.daily.results).toHaveLength(DAILY_LIMIT);
    expect(Object.keys(stats.decks).length).toBeLessThanOrEqual(32);
    expect(Object.keys(stats.achievements).length).toBeLessThanOrEqual(128);
    expect(JSON.stringify(stats).length).toBeLessThan(20000);
  });

  it("keeps one result for a day, the newest days first", () => {
    const entry = { difficultyId: "hard", deckId: "d", turns: 20, misses: 5 };
    const { results } = parseStatistics({
      daily: {
        results: [
          { ...entry, day: "2025-03-09" },
          { ...entry, day: "2025-03-11", pattern: "000000000000000" },
          { ...entry, day: "2025-03-09", turns: 15 },
          { ...entry, day: "2025-02-30" },
        ],
      },
    }).daily;

    expect(results.map(({ day, turns }) => [day, turns])).toEqual([
      ["2025-03-11", 20],
      ["2025-03-09", 20],
    ]);
    expect(results[0].pattern).toBe("000000000000000");
  });

  it("stops counting decks when there are far too many", () => {
    let stats = emptyStatistics();
    for (let i = 0; i < 60; i++) {
      stats = play(stats, { deckId: `deck-${i}` as "ghosts" });
    }
    expect(Object.keys(stats.decks)).toHaveLength(32);
    expect(stats.easy.games).toBe(60);
  });
});

describe("numbers for the screen", () => {
  it("are derived for every board", () => {
    DIFFICULTIES.forEach((difficulty) => {
      const pairs = pairsFor(difficulty);
      const stats = play(emptyStatistics(), {
        difficultyId: difficulty.id,
        pairs,
        turns: pairs * 2,
        misses: pairs,
      });
      expect(overviewOf(stats).accuracy).toBe(0.5);
    });
  });

  it("are easy to read", () => {
    expect(formatDuration(0)).toBe("0s");
    expect(formatDuration(42400)).toBe("42s");
    expect(formatDuration(725000)).toBe("12m 05s");
    expect(formatDuration(3 * 3600000 + 20 * 60000)).toBe("3h 20m");
    expect(formatDuration(-5)).toBe("0s");
    expect(formatPercent(null)).toBe("—");
    expect(formatPercent(0.666)).toBe("67%");
    expect(accuracyOf(0, 0)).toBeNull();
    expect(accuracyOf(5, 2)).toBe(1);
  });
});
