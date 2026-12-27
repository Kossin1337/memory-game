import { describe, expect, it } from "vitest";

import { DIFFICULTIES, pairsFor } from "../src/game/config";
import { scoreOf, starLimits, starsOf } from "../src/game/score";

const game = (overrides = {}) => ({
  pairs: 15,
  misses: 12,
  bestStreak: 3,
  timeMs: 90000,
  ...overrides,
});

describe("score", () => {
  it("is the documented sum", () => {
    /* 1500 for the pairs, 40 for the streak, less 144 and 180 */
    expect(scoreOf(game())).toBe(1216);
    expect(scoreOf(game({ misses: 0, bestStreak: 15, timeMs: 0 }))).toBe(1780);
  });

  it("is the same for the same game", () => {
    expect(scoreOf(game())).toBe(scoreOf(game()));
  });

  it("grows with pairs and streaks, shrinks with misses and seconds", () => {
    for (let pairs = 1; pairs <= 21; pairs++) {
      for (let misses = 0; misses <= 60; misses += 3) {
        for (let seconds = 0; seconds <= 600; seconds += 37) {
          for (let bestStreak = 1; bestStreak <= pairs; bestStreak += 2) {
            const timeMs = seconds * 1000;
            const base = scoreOf({ pairs, misses, bestStreak, timeMs });

            expect(
              scoreOf({ pairs: pairs + 1, misses, bestStreak, timeMs })
            ).toBeGreaterThan(base);
            expect(
              scoreOf({ pairs, misses, bestStreak: bestStreak + 1, timeMs })
            ).toBeGreaterThanOrEqual(base);
            expect(
              scoreOf({ pairs, misses: misses + 1, bestStreak, timeMs })
            ).toBeLessThanOrEqual(base);
            expect(
              scoreOf({ pairs, misses, bestStreak, timeMs: timeMs + 1000 })
            ).toBeLessThanOrEqual(base);
          }
        }
      }
    }
  });

  it("never goes below ten a pair, whatever the game was like", () => {
    expect(scoreOf(game({ misses: 5000, timeMs: 1e9 }))).toBe(150);
    expect(scoreOf(game({ pairs: 0, misses: 3 }))).toBe(0);
  });

  it("stays a whole number within bounds for nonsense", () => {
    const nonsense = [NaN, -1, Infinity, -Infinity, 0.5, 1e300];
    nonsense.forEach((pairs) =>
      nonsense.forEach((misses) =>
        nonsense.forEach((timeMs) => {
          const score = scoreOf({ pairs, misses, bestStreak: misses, timeMs });
          expect(Number.isFinite(score)).toBe(true);
          expect(score).toBeGreaterThanOrEqual(0);
        })
      )
    );
    expect(scoreOf(game({ timeMs: -5000 }))).toBe(scoreOf(game({ timeMs: 0 })));
    /* a streak can't be longer than the board */
    expect(scoreOf(game({ bestStreak: 500 }))).toBe(
      scoreOf(game({ bestStreak: 15 }))
    );
  });
});

describe("stars", () => {
  it("has limits that fit every board", () => {
    expect(DIFFICULTIES.map((d) => starLimits(pairsFor(d)))).toEqual([
      { three: 4, two: 8 },
      { three: 7, two: 13 },
      { three: 10, two: 20 },
      { three: 14, two: 28 },
      { three: 19, two: 37 },
      { three: 24, two: 48 },
      { three: 30, two: 60 },
    ]);
  });

  it("gives three stars to a game without a miss, on every board", () => {
    DIFFICULTIES.forEach((difficulty) => {
      const pairs = pairsFor(difficulty);
      expect(starsOf({ pairs, misses: 0 })).toBe(3);
    });
  });

  it("is within reach of a perfect memory but not of a careless game", () => {
    DIFFICULTIES.forEach((difficulty) => {
      const pairs = pairsFor(difficulty);
      const { three, two } = starLimits(pairs);

      /* nobody finds every pair at the first try: about 0.55 misses a pair */
      expect(three).toBeGreaterThanOrEqual(Math.ceil(pairs * 0.6));
      expect(three).toBeLessThan(pairs);
      expect(two).toBeGreaterThan(three);

      expect(starsOf({ pairs, misses: three })).toBe(3);
      expect(starsOf({ pairs, misses: three + 1 })).toBe(2);
      expect(starsOf({ pairs, misses: two })).toBe(2);
      expect(starsOf({ pairs, misses: two + 1 })).toBe(1);
    });
  });

  it("never gives more stars for more misses", () => {
    for (let pairs = 1; pairs <= 30; pairs++) {
      let previous = 3;
      for (let misses = 0; misses <= 100; misses++) {
        const stars = starsOf({ pairs, misses });
        expect(stars).toBeLessThanOrEqual(previous);
        expect([1, 2, 3]).toContain(stars);
        previous = stars;
      }
    }
  });

  it("survives nonsense", () => {
    [NaN, Infinity, -4, 0.5].forEach((value) => {
      expect([1, 2, 3]).toContain(starsOf({ pairs: value, misses: value }));
      expect([1, 2, 3]).toContain(starsOf({ pairs: 6, misses: value }));
    });
  });
});
