import { useCallback, useEffect, useState } from "react";

import { readStorage, writeStorage } from "../game/storage";
import {
  IWallet,
  Purchase,
  WALLET_KEY,
  buy as buyItem,
  countCast,
  earn as earnSparks,
  emptyWallet,
  firstWallet,
  owns as ownsItem,
  parseWallet,
  pay as payReward,
} from "../game/wallet";

const STATISTICS_KEY = "memory-game:statistics";

/* the stored wallet; the first one keeps the decks that were played before */
const read = (): IWallet => {
  const stored = readStorage(WALLET_KEY);
  if (stored !== null && stored !== undefined) return parseWallet(stored);

  const statistics = readStorage(STATISTICS_KEY) as { decks?: unknown } | null;
  const played =
    typeof statistics?.decks === "object" && statistics.decks !== null
      ? (statistics.decks as Record<string, unknown>)
      : {};
  const first = firstWallet(played);
  writeStorage(WALLET_KEY, first);
  return first;
};

/*
 * Sparks, what was bought and how often spells were cast. Every change reads
 * the stored wallet first: another tab may have earned or spent in between.
 */
export const useWallet = () => {
  const [wallet, setWallet] = useState<IWallet>(emptyWallet);
  /* false until the stored wallet has been read: nothing is locked before */
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const load = () => {
      setWallet(read());
      setReady(true);
    };
    const onStorage = ({ key }: StorageEvent) => {
      if (key === WALLET_KEY || key === null) load();
    };

    load();
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", load);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", load);
    };
  }, []);

  const change = useCallback((step: (wallet: IWallet) => IWallet): IWallet => {
    const before = read();
    const after = step(before);
    if (after !== before) {
      writeStorage(WALLET_KEY, after);
      setWallet(after);
    }
    return after;
  }, []);

  /* a reward that is paid once, whatever the id: "achievement:first-game" */
  const pay = useCallback(
    (rewardId: string, amount: number) => {
      change((current) => payReward(current, rewardId, amount));
    },
    [change]
  );

  /* a reward that can come again, e.g. for a finished game */
  const earn = useCallback(
    (amount: number) => {
      change((current) => earnSparks(current, amount));
    },
    [change]
  );

  const buy = useCallback(
    (id: string): Purchase => {
      let purchase: Purchase | null = null;
      const after = change((current) => {
        purchase = buyItem(current, id);
        return purchase.wallet;
      });
      return purchase ?? { ok: false, reason: "unknown", wallet: after };
    },
    [change]
  );

  const cast = useCallback(
    (spellId: string) => {
      change((current) => countCast(current, spellId));
    },
    [change]
  );

  const owns = useCallback(
    (id: string) => !ready || ownsItem(wallet, id),
    [ready, wallet]
  );

  return { wallet, ready, pay, earn, buy, cast, owns };
};
