// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MISMATCH_DELAY_MS } from "../src/game/config";
import { dailyChallenge, dailySeed } from "../src/game/daily";
import { dayKey, shiftDay } from "../src/game/days";
import { IGameResult } from "../src/game/statistics";
import { elapsedMs, formatClock } from "../src/hooks/useGameClock";
import { useMemoryGame } from "../src/hooks/useMemoryGame";
import { useStatistics } from "../src/hooks/useStatistics";
import { gameResult } from "./helpers";

const KEY = "memory-game:statistics";

describe("shiftDay", () => {
  it("moves over the ends of months and years", () => {
    expect(shiftDay("2026-03-09", 1)).toBe("2026-03-10");
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftDay("2028-02-28", 1)).toBe("2028-02-29");
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDay("2026-01-01", -366)).toBe("2024-12-31");
    expect(shiftDay("2026-03-09", 0)).toBe("2026-03-09");
  });

  it("walks a whole year one day at a time, clock changes included", () => {
    let day = "2026-01-01";
    const seen = new Set([day]);
    for (let i = 0; i < 365; i++) {
      day = shiftDay(day, 1);
      seen.add(day);
    }
    expect(day).toBe("2027-01-01");
    expect(seen.size).toBe(366);
  });

  it("leaves what is not a day alone", () => {
    expect(shiftDay("soon", 1)).toBe("soon");
    expect(shiftDay("", -1)).toBe("");
  });
});

describe("the clock of a game", () => {
  const clock = (
    startedAt: number | null,
    finishedAt: number | null = null,
    pausedAt: number | null = null
  ) => ({ startedAt, finishedAt, pausedAt });

  it("stands still before the first card", () => {
    expect(elapsedMs(clock(null), 5000)).toBe(0);
  });

  it("runs from the first card", () => {
    expect(elapsedMs(clock(1000), 4500)).toBe(3500);
  });

  it("stops while paused and at the last pair", () => {
    expect(elapsedMs(clock(1000, null, 3000), 9000)).toBe(2000);
    expect(elapsedMs(clock(1000, 6000), 9000)).toBe(5000);
    expect(elapsedMs(clock(1000, 6000, 3000), 9000)).toBe(5000);
  });

  it("never runs backwards", () => {
    expect(elapsedMs(clock(5000), 1000)).toBe(0);
  });

  it("shows whole seconds that have gone by", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(999)).toBe("0:00");
    expect(formatClock(1000)).toBe("0:01");
    expect(formatClock(59999)).toBe("0:59");
    expect(formatClock(60000)).toBe("1:00");
    expect(formatClock(3725000)).toBe("62:05");
    expect(formatClock(-5)).toBe("0:00");
  });
});

describe("useStatistics", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 9, 10, 0));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const stored = () => JSON.parse(localStorage.getItem(KEY) ?? "null");

  it("starts with what was saved", () => {
    const { result } = renderHook(() => useStatistics());
    act(() => result.current.record(gameResult({ turns: 9 })));
    const again = renderHook(() => useStatistics());

    expect(again.result.current.statistics.easy.games).toBe(1);
    expect(again.result.current.statistics.history[0].turns).toBe(9);
    expect(again.result.current.last).toBeNull();
  });

  it("says what a game changed", () => {
    const { result } = renderHook(() => useStatistics());
    act(() => result.current.record(gameResult({ misses: 0, turns: 6 })));

    const { last, statistics } = result.current;
    expect(last?.kind).toBe("solo");
    expect(last?.stars).toBe(3);
    expect(last?.score).toBe(statistics.history[0].score);
    expect(last?.unlocked).toContain("first-game");
    /* a first game has nothing to beat */
    expect(last?.records).toEqual({ time: false, turns: false, score: false });
    expect(stored().achievements).toHaveProperty("first-game");

    act(() =>
      result.current.record(gameResult({ misses: 0, turns: 6, timeMs: 9000 }))
    );
    expect(result.current.last?.records).toEqual({
      time: true,
      turns: false,
      score: true,
    });
    expect(result.current.last?.unlocked).not.toContain("first-game");
  });

  it("keeps a game another tab has saved in the meantime", () => {
    const { result } = renderHook(() => useStatistics());
    const other = renderHook(() => useStatistics());

    act(() => other.result.current.record(gameResult()));
    act(() => result.current.record(gameResult({ difficultyId: "hard" })));

    expect(stored().easy.games).toBe(1);
    expect(stored().hard.games).toBe(1);
    expect(result.current.statistics.history).toHaveLength(2);
  });

  it("follows what another tab writes", () => {
    const { result } = renderHook(() => useStatistics());
    const other = renderHook(() => useStatistics());
    act(() => other.result.current.record(gameResult()));
    expect(result.current.statistics.easy.games).toBe(0);

    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    });
    expect(result.current.statistics.easy.games).toBe(1);
  });

  it("forgets everything on a reset", () => {
    const { result } = renderHook(() => useStatistics());
    act(() =>
      result.current.record(
        gameResult({
          difficultyId: "hard",
          pairs: 15,
          seed: dailySeed("2026-03-09"),
          finishedAt: Date.now(),
        })
      )
    );
    expect(result.current.statistics.daily.results).toHaveLength(1);

    act(() => result.current.reset());
    const { statistics, last } = result.current;
    expect(last).toBeNull();
    expect(statistics.history).toEqual([]);
    expect(statistics.achievements).toEqual({});
    expect(statistics.daily.results).toEqual([]);
    expect(statistics.days.days).toBe(0);
    expect(stored().hard.games).toBe(0);
    expect(stored().history).toEqual([]);
  });

  /* the two hooks as the application wires them */
  const play = () =>
    renderHook(() => {
      const game = useMemoryGame();
      return { game, ...useStatistics(game) };
    });
  type Played = ReturnType<typeof play>["result"];

  const finish = (result: Played, misses: number): IGameResult => {
    const { game } = result.current;
    const sources = Array.from(new Set(game.cards.map((c) => c.src)));
    const ids = (src: string) =>
      result.current.game.cards.filter((c) => c.src === src).map((c) => c.id);

    sources.forEach((src, pair) => {
      /* the misses go before the second pair */
      for (let i = 0; pair === 1 && i < misses; i++) {
        act(() => result.current.game.flip(ids(src)[0]));
        act(() => result.current.game.flip(ids(sources[2])[0]));
        act(() => vi.advanceTimersByTime(MISMATCH_DELAY_MS));
      }
      ids(src).forEach((id) => act(() => result.current.game.flip(id)));
    });

    const done = result.current.game;
    return {
      difficultyId: done.difficultyId,
      deckId: done.deckId,
      pairs: done.cards.length / 2,
      turns: done.turns,
      misses: done.misses,
      bestStreak: done.bestStreak,
      timeMs: 20000,
      finishedAt: Date.now(),
      players: 1,
      seed: done.seed,
    };
  };

  it("notes after how many misses each pair was found", () => {
    const { result } = play();
    const today = dayKey(Date.now())!;
    const { difficultyId, deckId, seed } = dailyChallenge(today);
    act(() => result.current.game.start(difficultyId, deckId, seed));

    const played = finish(result, 2);
    expect(played.misses).toBe(2);
    act(() => result.current.record(played));

    const [daily] = result.current.statistics.daily.results;
    expect(daily.day).toBe(today);
    expect(daily.pattern).toBe("02" + "0".repeat(13));
    expect(result.current.last?.daily?.day).toBe(today);
    expect(result.current.last?.unlocked).toContain("lucky-guess");
  });

  it("starts the pattern again with every game", () => {
    const { result } = play();
    const today = dayKey(Date.now())!;
    const { difficultyId, deckId } = dailyChallenge(today);

    act(() => result.current.game.start(difficultyId, deckId, "warm-up"));
    const warmUp = finish(result, 3);
    act(() => result.current.record(warmUp));
    act(() => vi.advanceTimersByTime(60000));

    const { seed } = dailyChallenge(today);
    act(() => result.current.game.start(difficultyId, deckId, seed));
    const played = finish(result, 0);
    act(() => result.current.record(played));

    const [daily] = result.current.statistics.daily.results;
    expect(daily.pattern).toBe("0".repeat(15));
    expect(daily.misses).toBe(0);
  });
});
