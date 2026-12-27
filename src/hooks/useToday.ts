import { useEffect, useState } from "react";

import { dayKey } from "../game/days";

/* the longest wait a timer takes */
const MAX_TIMEOUT = 2 ** 31 - 1;

/*
 * The calendar day of the device. Null on the server and for the first
 * render, so what depends on it is drawn the same on both sides. It moves on
 * at midnight, and when the page comes back after a night in the background.
 */
export const useToday = (): string | null => {
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const sync = () => {
      const now = Date.now();
      setToday(dayKey(now));

      const midnight = new Date(now);
      midnight.setHours(24, 0, 1, 0);
      clearTimeout(timeout);
      timeout = setTimeout(
        sync,
        Math.min(Math.max(1000, midnight.getTime() - now), MAX_TIMEOUT)
      );
    };

    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return today;
};
