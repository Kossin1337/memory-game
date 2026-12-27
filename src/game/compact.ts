/*
 * A number that has to fit a small space: 950, 9,999, 12.4k, 250k, 1.2M.
 * Never more than five characters, and never more than there is: a balance
 * is cut off, not rounded up.
 */
const UNITS: readonly [number, string][] = [
  [1e9, "B"],
  [1e6, "M"],
  [1e3, "k"],
];

export const formatCompact = (value: number): string => {
  const whole =
    typeof value === "number" && Number.isFinite(value) && value > 0
      ? Math.floor(value)
      : 0;
  if (whole < 10000) return whole.toLocaleString("en-US");

  const [size, unit] = UNITS.find(([from]) => whole >= from) ?? UNITS[2];
  const tenths = Math.floor((whole / size) * 10) / 10;
  /* 12.4k, but 250k: three digits leave no room for a fraction */
  const text =
    tenths >= 100 || Number.isInteger(tenths)
      ? String(Math.floor(tenths))
      : tenths.toFixed(1);
  return `${text}${unit}`;
};

/*
 * The number shown while a counter runs from one value to another: quick at
 * first, slower as it arrives. progress goes from 0 to 1.
 */
export const countBetween = (
  from: number,
  to: number,
  progress: number
): number => {
  const t = Math.min(1, Math.max(0, progress));
  const eased = 1 - (1 - t) ** 3;
  return Math.round(from + (to - from) * eased);
};
