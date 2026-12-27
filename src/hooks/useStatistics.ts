import { useCallback, useEffect, useState } from "react";

import {
  IGameResult,
  addResult,
  emptyStatistics,
  parseStatistics,
} from "../game/statistics";
import { readStorage, writeStorage } from "../game/storage";

const KEY = "memory-game:statistics";

export const useStatistics = () => {
  const [statistics, setStatistics] = useState(emptyStatistics);

  /* other tabs write to the same storage, keep what is on screen current */
  useEffect(() => {
    const load = () => setStatistics(parseStatistics(readStorage(KEY)));
    /* key is null when the whole storage gets cleared */
    const onStorage = ({ key }: StorageEvent) => {
      if (key === KEY || key === null) load();
    };

    load();
    window.addEventListener("storage", onStorage);
    /* a page restored from the back/forward cache missed those events */
    window.addEventListener("pageshow", load);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", load);
    };
  }, []);

  /* read again before writing, another tab may have finished a game */
  const record = useCallback((result: IGameResult) => {
    const next = addResult(parseStatistics(readStorage(KEY)), result);
    writeStorage(KEY, next);
    setStatistics(next);
  }, []);

  const reset = useCallback(() => {
    const next = emptyStatistics();
    writeStorage(KEY, next);
    setStatistics(next);
  }, []);

  return { statistics, record, reset };
};
