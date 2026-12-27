export interface IScored {
  pairs: number;
  /* turns that did not match */
  misses: number;
  bestStreak: number;
  timeMs: number;
}

export type Stars = 1 | 2 | 3;

const PAIR_POINTS = 100;
const STREAK_POINTS = 20;
const MISS_COST = 12;
const SECOND_COST = 2;
const FLOOR_POINTS = 10;

const whole = (value: number): number =>
  Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;

/*
 * 100 for every pair and 20 for every match of the longest streak after its
 * first, less 12 for a miss and 2 for a second. A finished board is always
 * worth 10 a pair, however long it took: a score never drops to nothing.
 */
export const scoreOf = ({
  pairs,
  misses,
  bestStreak,
  timeMs,
}: IScored): number => {
  const found = whole(pairs);
  const earned =
    found * PAIR_POINTS +
    Math.max(0, Math.min(whole(bestStreak), found) - 1) * STREAK_POINTS;
  const lost = whole(misses) * MISS_COST + whole(timeMs / 1000) * SECOND_COST;

  return Math.max(found * FLOOR_POINTS, earned - lost);
};

/*
 * Stars only look at misses. A player who forgets nothing misses a little
 * over half as often as there are pairs: finding a pair the first time is
 * luck. Three stars allow two misses for three pairs, which takes a nearly
 * flawless memory, two stars allow twice as many.
 */
export const starLimits = (pairs: number): { three: number; two: number } => ({
  three: Math.round((whole(pairs) * 2) / 3),
  two: Math.round((whole(pairs) * 4) / 3),
});

export const starsOf = ({
  pairs,
  misses,
}: Pick<IScored, "pairs" | "misses">): Stars => {
  const { three, two } = starLimits(pairs);
  const missed = whole(misses);
  return missed <= three ? 3 : missed <= two ? 2 : 1;
};
