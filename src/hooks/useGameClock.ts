import { useEffect, useState } from "react";

interface IClock {
  startedAt: number | null;
  finishedAt: number | null;
  pausedAt: number | null;
}

/* how long a game has been going, without the time it was paused */
export const elapsedMs = (
  { startedAt, finishedAt, pausedAt }: IClock,
  now: number
): number =>
  startedAt === null
    ? 0
    : Math.max(0, (finishedAt ?? pausedAt ?? now) - startedAt);

/*
 * The time played, moving on once a second. Nothing ticks before the first
 * card, after the last pair or while the game is paused.
 */
export const useGameClock = (clock: IClock): number => {
  const { startedAt, finishedAt, pausedAt } = clock;
  const running =
    startedAt !== null && finishedAt === null && pausedAt === null;
  const [now, setNow] = useState<number>(0);

  useEffect(() => {
    if (!running || startedAt === null) return;

    let timeout: ReturnType<typeof setTimeout>;
    /* wakes up when the next second begins, so the clock never skips one */
    const tick = () => {
      const current = Date.now();
      setNow(current);
      const into = Math.max(0, current - startedAt) % 1000;
      timeout = setTimeout(tick, 1000 - into + 5);
    };
    tick();
    return () => clearTimeout(timeout);
  }, [running, startedAt]);

  /* a clock that has not ticked yet starts at the first card */
  return elapsedMs(clock, running ? Math.max(now, startedAt ?? 0) : now);
};

/* minutes and seconds that have gone by, a running clock never rounds up */
export const formatClock = (timeMs: number): string => {
  const seconds = Math.floor(Math.max(0, timeMs) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
