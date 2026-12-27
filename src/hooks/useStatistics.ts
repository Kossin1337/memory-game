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

  useEffect(() => {
    setStatistics(parseStatistics(readStorage(KEY)));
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
