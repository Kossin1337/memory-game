import { describe, expect, it } from "vitest";

import { countBetween, formatCompact } from "../src/game/compact";
import { DECKS, DIFFICULTIES } from "../src/game/config";
import {
  Owns,
  itemState,
  nextDeck,
  ownedBoard,
  ownedChoice,
  ownedDeck,
  ownsBoard,
  ownsDeck,
} from "../src/game/ownership";
import { defaultPreferences, parsePreferences } from "../src/game/preferences";
import { SHOP_ITEMS, getItem } from "../src/game/shop";
import { buy, emptyWallet, firstWallet, owns } from "../src/game/wallet";
import { shopTarget } from "../src/app/components/shop/openShop";

/* what a wallet owns, asked the way the app asks */
const walletOwns =
  (owned: string[] = []): Owns =>
  (id) =>
    owns({ ...emptyWallet(), owned }, id);

/* until the stored wallet has been read everything counts as owned */
const notRead: Owns = () => true;

describe("ownership of decks and boards", () => {
  it("knows what a new player owns", () => {
    const fresh = walletOwns();
    expect(ownsDeck(fresh, "ghosts")).toBe(true);
    expect(ownsDeck(fresh, "monsters")).toBe(true);
    expect(ownsDeck(fresh, "neon")).toBe(false);
    expect(ownsBoard(fresh, "mega")).toBe(true);
    expect(ownsBoard(fresh, "giga")).toBe(false);
    expect(ownsBoard(fresh, "titan")).toBe(false);
  });

  it("keeps a deck and a board that are owned", () => {
    const mine = walletOwns(["deck:neon", "board:titan"]);
    expect(ownedDeck("neon", mine)).toBe("neon");
    expect(ownedBoard("titan", mine)).toBe("titan");
    DECKS.forEach(({ id }) => expect(ownedDeck(id, notRead)).toBe(id));
    DIFFICULTIES.forEach(({ id }) => expect(ownedBoard(id, notRead)).toBe(id));
  });

  it("gives a deck that is owned for one that is not", () => {
    expect(ownedDeck("neon", walletOwns())).toBe("ghosts");
    expect(ownedDeck("vices", walletOwns(["deck:neon"]))).toBe("ghosts");
    /* and still something when nothing at all is owned */
    expect(ownedDeck("vices", () => false)).toBe(DECKS[0].id);
  });

  it("gives the biggest owned board below one that is not owned", () => {
    expect(ownedBoard("giga", walletOwns())).toBe("mega");
    expect(ownedBoard("titan", walletOwns())).toBe("mega");
    expect(ownedBoard("titan", walletOwns(["board:giga"]))).toBe("giga");
    expect(ownedBoard("titan", () => false)).toBe(DIFFICULTIES[0].id);
    /* nothing below is owned: the first one that is */
    expect(ownedBoard("casual", (id) => id === "board:hard")).toBe("hard");
  });
});

describe("a saved choice", () => {
  const saved = {
    ...defaultPreferences,
    difficultyId: "titan" as const,
    deckId: "freaks" as const,
  };

  it("is left alone until the wallet has been read", () => {
    expect(ownedChoice(saved, notRead)).toBe(saved);
  });

  it("is left alone when everything in it is owned", () => {
    expect(ownedChoice(saved, walletOwns(["board:titan", "deck:freaks"]))).toBe(
      saved
    );
    expect(ownedChoice(defaultPreferences, walletOwns())).toBe(
      defaultPreferences
    );
  });

  it("falls back to what is owned and keeps the rest", () => {
    const fresh = ownedChoice(saved, walletOwns());
    expect(fresh).toEqual({
      ...saved,
      difficultyId: "mega",
      deckId: "ghosts",
    });

    const board = ownedChoice(saved, walletOwns(["deck:freaks"]));
    expect(board.deckId).toBe("freaks");
    expect(board.difficultyId).toBe("mega");

    const deck = ownedChoice(saved, walletOwns(["board:titan"]));
    expect(deck.deckId).toBe("ghosts");
    expect(deck.difficultyId).toBe("titan");
  });

  it("makes something playable of ids that do not exist", () => {
    const broken = {
      difficultyId: "colossal",
      deckId: "unicorns",
    } as unknown as typeof saved;
    expect(ownedChoice(broken, walletOwns())).toEqual({
      difficultyId: "easy",
      deckId: "ghosts",
    });
  });

  it("keeps the decks somebody has played before there were sparks", () => {
    const wallet = firstWallet({ neon: 3, ghosts: 9, freaks: 0, nothing: 2 });
    const mine: Owns = (id) => owns(wallet, id);
    expect(ownedChoice({ ...saved, deckId: "neon" }, mine).deckId).toBe("neon");
    expect(ownedChoice({ ...saved, deckId: "freaks" }, mine).deckId).toBe(
      "ghosts"
    );
  });
});

describe("what the shop offers", () => {
  const neon = getItem("deck:neon")!;

  it("is owned, to buy, or out of reach", () => {
    expect(itemState(neon, 0, walletOwns(["deck:neon"]))).toEqual({
      state: "owned",
    });
    expect(itemState(neon, neon.price, walletOwns())).toEqual({
      state: "buy",
    });
    expect(itemState(neon, neon.price - 120, walletOwns())).toEqual({
      state: "short",
      missing: 120,
    });
    expect(itemState(getItem("deck:ghosts")!, 0, walletOwns())).toEqual({
      state: "owned",
    });
  });

  it("agrees with the wallet about every item", () => {
    SHOP_ITEMS.forEach((item) => {
      [0, item.price - 1, item.price, item.price + 1].forEach((sparks) => {
        const wallet = { ...emptyWallet(), sparks: Math.max(0, sparks) };
        const { state } = itemState(item, wallet.sparks, (id) =>
          owns(wallet, id)
        );
        const purchase = buy(wallet, item.id);
        expect(state === "buy").toBe(purchase.ok);
        if (state === "owned") {
          expect(!purchase.ok && purchase.reason).toBe("owned");
        }
        if (state === "short") {
          expect(!purchase.ok && purchase.reason).toBe("sparks");
        }
      });
    });
  });
});

describe("where the shop opens", () => {
  it("at an item, in its section", () => {
    expect(shopTarget("spell:chain")).toEqual({
      kind: "spell",
      item: "spell:chain",
    });
    expect(shopTarget("board:titan")).toEqual({
      kind: "board",
      item: "board:titan",
    });
  });

  it("at a section", () => {
    expect(shopTarget("deck")).toEqual({ kind: "deck", item: null });
    expect(shopTarget("spell")).toEqual({ kind: "spell", item: null });
  });

  it("where it was when nothing useful is asked for", () => {
    const nowhere = { kind: null, item: null };
    expect(shopTarget(undefined)).toEqual(nowhere);
    expect(shopTarget(null)).toEqual(nowhere);
    expect(shopTarget("spell:unicorn")).toEqual(nowhere);
    expect(shopTarget({ id: "deck:neon" })).toEqual(nowhere);
    expect(shopTarget(7)).toEqual(nowhere);
  });
});

describe("a number in a small space", () => {
  it("is written out while it is short", () => {
    expect(formatCompact(0)).toBe("0");
    expect(formatCompact(7)).toBe("7");
    expect(formatCompact(950)).toBe("950");
    expect(formatCompact(1000)).toBe("1,000");
    expect(formatCompact(9999)).toBe("9,999");
  });

  it("is shortened from ten thousand on", () => {
    expect(formatCompact(10000)).toBe("10k");
    expect(formatCompact(12400)).toBe("12.4k");
    expect(formatCompact(12345)).toBe("12.3k");
    expect(formatCompact(100000)).toBe("100k");
    expect(formatCompact(250499)).toBe("250k");
    expect(formatCompact(1000000)).toBe("1M");
    expect(formatCompact(1250000)).toBe("1.2M");
    expect(formatCompact(123456789)).toBe("123M");
    expect(formatCompact(1e9)).toBe("1B");
  });

  it("never shows more than there is", () => {
    expect(formatCompact(12499)).toBe("12.4k");
    expect(formatCompact(99999)).toBe("99.9k");
    expect(formatCompact(999999)).toBe("999k");
    expect(formatCompact(999999999)).toBe("999M");
  });

  it("never takes more than five characters", () => {
    for (let value = 1; value <= 1e9; value = value * 3 + 7) {
      expect(formatCompact(value).length).toBeLessThanOrEqual(5);
    }
  });

  it("makes zero of what is not an amount", () => {
    expect(formatCompact(-5)).toBe("0");
    expect(formatCompact(NaN)).toBe("0");
    expect(formatCompact(Infinity)).toBe("0");
    expect(formatCompact("12" as unknown as number)).toBe("0");
    expect(formatCompact(12.9)).toBe("12");
  });
});

describe("a counter on its way", () => {
  it("starts and ends where it should", () => {
    expect(countBetween(100, 400, 0)).toBe(100);
    expect(countBetween(100, 400, 1)).toBe(400);
    expect(countBetween(400, 100, 1)).toBe(100);
    expect(countBetween(100, 400, -3)).toBe(100);
    expect(countBetween(100, 400, 7)).toBe(400);
  });

  it("never leaves the way between the two", () => {
    let last = 500;
    for (let step = 0; step <= 20; step++) {
      const shown = countBetween(500, 200, step / 20);
      expect(Number.isInteger(shown)).toBe(true);
      expect(shown).toBeLessThanOrEqual(last);
      expect(shown).toBeGreaterThanOrEqual(200);
      last = shown;
    }
  });
});

describe("shuffled decks", () => {
  const some = walletOwns(["deck:neon", "deck:freaks"]);

  it("deal another deck the player owns, never the same again", () => {
    for (const current of ["ghosts", "monsters", "neon", "freaks"] as const) {
      for (let i = 0; i < 40; i++) {
        const next = nextDeck(current, some, () => i / 40);
        expect(next).not.toBe(current);
        expect(ownsDeck(some, next)).toBe(true);
      }
    }
  });

  it("reach every other owned deck", () => {
    const seen = new Set(
      Array.from({ length: 40 }, (_, i) =>
        nextDeck("ghosts", some, () => i / 40)
      )
    );
    expect(Array.from(seen).sort()).toEqual(["freaks", "monsters", "neon"]);
  });

  it("keep the only deck there is, and survive a random of exactly 1", () => {
    const one: Owns = (id) => id === "deck:ghosts";
    expect(nextDeck("ghosts", one)).toBe("ghosts");
    expect(nextDeck("vices", one)).toBe("ghosts");
    expect(
      ownsDeck(
        some,
        nextDeck("ghosts", some, () => 1)
      )
    ).toBe(true);
  });

  it("are off unless they were switched on", () => {
    expect(parsePreferences({}).shuffleDecks).toBe(false);
    expect(parsePreferences({ shuffleDecks: "yes" }).shuffleDecks).toBe(false);
    expect(parsePreferences({ shuffleDecks: true }).shuffleDecks).toBe(true);
  });
});
