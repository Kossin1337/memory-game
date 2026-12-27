import { getItem } from "./shop";

/*
 * Sparks: earned by playing (achievements, finished games), spent in the shop.
 * The wallet also keeps what was bought and how often each spell was cast,
 * which is what makes a spell evolve. Stored under WALLET_KEY.
 */
export const WALLET_KEY = "memory-game:wallet";

export interface IWallet {
  version: 1;
  /* what can be spent */
  sparks: number;
  /* everything ever earned */
  earned: number;
  /* ids of the rewards that were paid: a reward is paid once */
  paid: string[];
  /* ids of the shop items that were bought */
  owned: string[];
  /* how often each spell was cast, by spell id */
  casts: Record<string, number>;
}

const MOST_PAID = 1000;
const MOST = 1e9;

export const emptyWallet = (): IWallet => ({
  version: 1,
  sparks: 0,
  earned: 0,
  paid: [],
  owned: [],
  casts: {},
});

const whole = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.min(Math.floor(value), MOST)
    : 0;

const texts = (value: unknown, most: number): string[] =>
  Array.isArray(value)
    ? Array.from(
        new Set(
          value.filter(
            (entry): entry is string =>
              typeof entry === "string" && entry.length <= 80
          )
        )
      ).slice(0, most)
    : [];

/* whatever was stored, a wallet comes out */
export const parseWallet = (value: unknown): IWallet => {
  if (typeof value !== "object" || value === null) return emptyWallet();
  const stored = value as Record<string, unknown>;

  const casts: Record<string, number> = {};
  if (typeof stored.casts === "object" && stored.casts !== null) {
    Object.entries(stored.casts as Record<string, unknown>)
      .slice(0, 50)
      .forEach(([id, count]) => {
        if (id.length <= 40 && whole(count) > 0) casts[id] = whole(count);
      });
  }

  const sparks = whole(stored.sparks);
  return {
    version: 1,
    sparks,
    earned: Math.max(sparks, whole(stored.earned)),
    paid: texts(stored.paid, MOST_PAID),
    owned: texts(stored.owned, 200).filter((id) => getItem(id) !== undefined),
    casts,
  };
};

/* rewards for a day ("daily:2026-12-27") are only remembered for a while */
const DAYS_KEPT = 30;
const forget = (paid: string[]): string[] => {
  const days = paid.filter((id) => id.startsWith("daily:"));
  if (days.length <= DAYS_KEPT) return paid;
  const old = new Set(days.slice(0, days.length - DAYS_KEPT));
  return paid.filter((id) => !old.has(id));
};

/* was this reward paid already */
export const wasPaid = (wallet: IWallet, rewardId: string): boolean =>
  wallet.paid.includes(rewardId);

/*
 * Pays a reward that is only ever paid once, e.g. for an achievement: asking
 * again with the same id changes nothing. Returns the same wallet then.
 */
export const pay = (
  wallet: IWallet,
  rewardId: string,
  amount: number
): IWallet => {
  if (wasPaid(wallet, rewardId) || wallet.paid.length >= MOST_PAID) {
    return wallet;
  }
  const sparks = whole(amount);
  return {
    ...wallet,
    sparks: whole(wallet.sparks + sparks),
    earned: whole(wallet.earned + sparks),
    paid: forget([...wallet.paid, rewardId]),
  };
};

/* sparks for something that can happen again and again, e.g. a finished game */
export const earn = (wallet: IWallet, amount: number): IWallet => {
  const sparks = whole(amount);
  return sparks === 0
    ? wallet
    : {
        ...wallet,
        sparks: whole(wallet.sparks + sparks),
        earned: whole(wallet.earned + sparks),
      };
};

/* true for everything that is free and for what was bought */
export const owns = (wallet: IWallet, id: string): boolean => {
  const item = getItem(id);
  return item !== undefined && (item.price === 0 || wallet.owned.includes(id));
};

export type Purchase =
  | { ok: true; wallet: IWallet }
  | { ok: false; reason: "unknown" | "owned" | "sparks"; wallet: IWallet };

export const buy = (wallet: IWallet, id: string): Purchase => {
  const item = getItem(id);
  if (!item) return { ok: false, reason: "unknown", wallet };
  if (owns(wallet, id)) return { ok: false, reason: "owned", wallet };
  if (wallet.sparks < item.price) {
    return { ok: false, reason: "sparks", wallet };
  }
  return {
    ok: true,
    wallet: {
      ...wallet,
      sparks: wallet.sparks - item.price,
      owned: [...wallet.owned, id],
    },
  };
};

/* a spell was cast: one step on its way to the next tier */
export const countCast = (wallet: IWallet, spellId: string): IWallet => ({
  ...wallet,
  casts: { ...wallet.casts, [spellId]: whole(wallet.casts[spellId]) + 1 },
});

/*
 * The wallet of somebody who played before there were sparks: the decks they
 * have played stay theirs. played holds finished games by deck id.
 */
export const firstWallet = (played: Record<string, unknown>): IWallet => ({
  ...emptyWallet(),
  owned: Object.keys(played)
    .filter((deckId) => whole(played[deckId]) > 0)
    .map((deckId) => `deck:${deckId}`)
    .filter((id) => {
      const item = getItem(id);
      return item !== undefined && item.price > 0;
    }),
});
