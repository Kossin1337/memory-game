import { useCallback, useEffect, useRef, useState } from "react";

import { IGameState, initialGameState } from "../game/gameReducer";
import { IRecorded, recordGame } from "../game/record";
import { ISettled, settle } from "../game/rewards";
import { emptyPattern, trackPattern } from "../game/share";
import {
  IGameResult,
  emptyStatistics,
  parseStatistics,
} from "../game/statistics";
import { readStorage, writeStorage } from "../game/storage";
import { IWallet } from "../game/wallet";
import { useGameEvents } from "./useGameEvents";

const KEY = "memory-game:statistics";

/* the hooks on this page: told when the stored statistics change under them */
const watchers = new Set<() => void>();

/*
 * Achievements that are about the wallet (sparks, the shop, spells) unlock
 * when the wallet changes, not when a game ends. This stamps them into the
 * stored statistics and says which rewards the wallet still owes.
 */
export const settleStored = (wallet: IWallet, at: number): ISettled => {
  const settled = settle(parseStatistics(readStorage(KEY)), wallet, at);
  if (settled.unlocked.length) {
    writeStorage(KEY, settled.statistics);
    watchers.forEach((load) => load());
  }
  return settled;
};

/* give it the game that is being played and it also notes how it goes */
export const useStatistics = (game: IGameState = initialGameState) => {
  const [statistics, setStatistics] = useState(emptyStatistics);
  /* what the last finished game changed */
  const [last, setLast] = useState<IRecorded | null>(null);

  const pattern = useRef(emptyPattern);
  useGameEvents(game, (event) => {
    pattern.current = trackPattern(pattern.current, event);
  });

  /* other tabs write to the same storage, keep what is on screen current */
  useEffect(() => {
    const load = () => setStatistics(parseStatistics(readStorage(KEY)));
    /* key is null when the whole storage gets cleared */
    const onStorage = ({ key }: StorageEvent) => {
      if (key === KEY || key === null) load();
    };

    load();
    watchers.add(load);
    window.addEventListener("storage", onStorage);
    /* a page restored from the back/forward cache missed those events */
    window.addEventListener("pageshow", load);
    return () => {
      watchers.delete(load);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", load);
    };
  }, []);

  /* read again before writing, another tab may have finished a game */
  const record = useCallback((result: IGameResult) => {
    const recorded = recordGame(parseStatistics(readStorage(KEY)), {
      pattern: pattern.current.found,
      ...result,
    });
    writeStorage(KEY, recorded.statistics);
    setStatistics(recorded.statistics);
    setLast(recorded);
  }, []);

  const reset = useCallback(() => {
    const next = emptyStatistics();
    writeStorage(KEY, next);
    setStatistics(next);
    setLast(null);
  }, []);

  return { statistics, record, reset, last };
};
