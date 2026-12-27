/*
 * Calendar days of the device, as "2024-03-09". Runs of days in a row are
 * counted from these, so midnight and daylight saving need no special care.
 */
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (value: number) => String(value).padStart(2, "0");

/* null when the time is not a date at all */
export const dayKey = (timeMs: number): string | null => {
  const date = new Date(timeMs);
  if (Number.isNaN(date.getTime())) return null;
  return [
    String(date.getFullYear()).padStart(4, "0"),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join("-");
};

/* days since 1970, only good for telling how far two days are apart */
export const dayNumber = (day: string): number | null => {
  const match = DAY.exec(day);
  if (!match) return null;

  const [year, month, date] = match.slice(1).map(Number);
  const time = Date.UTC(year, month - 1, date);
  /* the 31st of February is not a day */
  const same = new Date(time);
  if (same.getUTCMonth() !== month - 1 || same.getUTCDate() !== date) {
    return null;
  }
  return Math.round(time / 86400000);
};

export const isDay = (value: unknown): value is string =>
  typeof value === "string" && dayNumber(value) !== null;

/* how many days after the first day the second one is */
export const daysBetween = (from: string, to: string): number =>
  (dayNumber(to) ?? 0) - (dayNumber(from) ?? 0);

/* the day that many days later, or earlier for a negative number */
export const shiftDay = (day: string, by: number): string => {
  const match = DAY.exec(day);
  if (!match) return day;
  const [year, month, date] = match.slice(1).map(Number);
  return dayKey(new Date(year, month - 1, date + by, 12).getTime()) ?? day;
};

export const formatDay = (day: string, long = false): string => {
  const match = DAY.exec(day);
  if (!match) return "—";
  const [year, month, date] = match.slice(1).map(Number);
  return new Date(year, month - 1, date).toLocaleDateString(undefined, {
    weekday: long ? "short" : undefined,
    day: "numeric",
    month: "short",
    year: long ? undefined : "numeric",
  });
};

export interface IDayRun {
  /* different days with a game */
  days: number;
  /* days in a row up to the last day, and the most there ever were */
  current: number;
  longest: number;
  lastDay: string | null;
}

export const emptyRun = (): IDayRun => ({
  days: 0,
  current: 0,
  longest: 0,
  lastDay: null,
});

export const advanceRun = (run: IDayRun, day: string): IDayRun => {
  if (!isDay(day)) return run;

  const gap = run.lastDay === null ? null : daysBetween(run.lastDay, day);
  /* the same day again, or a clock that was set back: nothing new */
  if (gap !== null && gap <= 0) return run;

  const current = gap === 1 ? run.current + 1 : 1;
  return {
    days: run.days + 1,
    current,
    longest: Math.max(run.longest, current),
    lastDay: day,
  };
};

/* a run is over once a whole day went by without a game */
export const liveRun = (run: IDayRun, today: string): number =>
  run.lastDay !== null && daysBetween(run.lastDay, today) <= 1
    ? run.current
    : 0;

const count = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.min(Math.floor(value), Number.MAX_SAFE_INTEGER)
    : 0;

export const parseRun = (value: unknown): IDayRun => {
  if (typeof value !== "object" || value === null) return emptyRun();
  const stored = value as Partial<IDayRun>;
  if (!isDay(stored.lastDay)) return emptyRun();

  /* a run has at least its last day in it, and never more days than played */
  const current = Math.max(1, count(stored.current));
  const longest = Math.max(current, count(stored.longest));
  return {
    days: Math.max(longest, count(stored.days)),
    current,
    longest,
    lastDay: stored.lastDay,
  };
};
