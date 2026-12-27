import { describe, expect, it } from "vitest";

import { DECKS, DIFFICULTIES } from "../src/game/config";
import { SHOP_ITEMS, getItem, itemId } from "../src/game/shop";
import {
  EVOLVE_AT,
  MANA,
  SPELLS,
  evolution,
  manaForMatch,
  tierOf,
} from "../src/game/spells";
import {
  buy,
  countCast,
  earn,
  emptyWallet,
  firstWallet,
  owns,
  parseWallet,
  pay,
} from "../src/game/wallet";

describe("shop", () => {
  it("lists every deck, board and spell once", () => {
    const ids = SHOP_ITEMS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(
      DECKS.length + DIFFICULTIES.length + SPELLS.length
    );
    expect(getItem("deck:neon")?.price).toBeGreaterThan(0);
    expect(getItem(itemId("board", "easy"))?.price).toBe(0);
    expect(getItem("deck:nothing")).toBeUndefined();
  });

  it("gives everybody a deck, a board with spells and a spell to start with", () => {
    const free = (kind: string) =>
      SHOP_ITEMS.filter((item) => item.kind === kind && item.price === 0);
    expect(free("deck").length).toBeGreaterThanOrEqual(1);
    expect(free("spell").length).toBeGreaterThanOrEqual(1);
    expect(
      DIFFICULTIES.some(
        ({ id, spells }) => spells && getItem(itemId("board", id))?.price === 0
      )
    ).toBe(true);
    SHOP_ITEMS.forEach(({ price }) => {
      expect(Number.isInteger(price) && price >= 0).toBe(true);
    });
  });
});

describe("wallet", () => {
  it("pays a reward once", () => {
    const once = pay(emptyWallet(), "achievement:first-game", 20);
    expect(once.sparks).toBe(20);
    expect(pay(once, "achievement:first-game", 20)).toBe(once);
    expect(pay(once, "achievement:games-10", 50).sparks).toBe(70);
    expect(pay(once, "achievement:games-10", -5).sparks).toBe(20);
  });

  it("forgets old days, never an award", () => {
    let wallet = pay(emptyWallet(), "achievement:first-game", 20);
    for (let day = 0; day < 1200; day++) {
      wallet = pay(wallet, `daily:${day}`, 25);
    }
    expect(wallet.sparks).toBe(20 + 1200 * 25);
    expect(wallet.paid).toHaveLength(31);
    expect(wallet.paid).toContain("achievement:first-game");
    expect(pay(wallet, "daily:1199", 25)).toBe(wallet);
    expect(pay(wallet, "achievement:first-game", 20)).toBe(wallet);
  });

  it("adds up what can come again", () => {
    const wallet = earn(earn(emptyWallet(), 6), 7.9);
    expect(wallet.sparks).toBe(13);
    expect(wallet.earned).toBe(13);
    expect(earn(wallet, 0)).toBe(wallet);
    expect(earn(wallet, NaN)).toBe(wallet);
  });

  it("buys what it can pay for, once", () => {
    const poor = earn(emptyWallet(), 299);
    expect(buy(poor, "deck:neon")).toMatchObject({
      ok: false,
      reason: "sparks",
    });
    expect(buy(poor, "deck:ghosts")).toMatchObject({
      ok: false,
      reason: "owned",
    });
    expect(buy(poor, "deck:nope")).toMatchObject({
      ok: false,
      reason: "unknown",
    });

    const bought = buy(earn(poor, 1), "deck:neon");
    expect(bought.ok).toBe(true);
    expect(bought.wallet.sparks).toBe(0);
    expect(bought.wallet.earned).toBe(300);
    expect(owns(bought.wallet, "deck:neon")).toBe(true);
    expect(buy(bought.wallet, "deck:neon")).toMatchObject({
      ok: false,
      reason: "owned",
    });
  });

  it("owns what is free and nothing that does not exist", () => {
    expect(owns(emptyWallet(), "deck:ghosts")).toBe(true);
    expect(owns(emptyWallet(), "deck:neon")).toBe(false);
    expect(owns(emptyWallet(), "deck:nope")).toBe(false);
  });

  it("keeps the decks of somebody who played before there were sparks", () => {
    const wallet = firstWallet({
      neon: 3,
      ghosts: 9,
      vices: 0,
      gone: 4,
      x: "1",
    });
    expect(wallet.owned).toEqual(["deck:neon"]);
    expect(wallet.sparks).toBe(0);
  });

  it("reads whatever was stored", () => {
    expect(parseWallet(null)).toEqual(emptyWallet());
    expect(parseWallet("sparks")).toEqual(emptyWallet());
    expect(
      parseWallet({
        sparks: -4,
        earned: "many",
        paid: ["a", "a", 7, null],
        owned: ["deck:neon", "deck:nope", "deck:neon"],
        casts: { glimpse: 3.7, ward: -1, echo: "x" },
      })
    ).toEqual({
      version: 1,
      sparks: 0,
      earned: 0,
      paid: ["a"],
      owned: ["deck:neon"],
      casts: { glimpse: 3 },
    });
    /* never less earned than there is to spend */
    expect(parseWallet({ sparks: 50, earned: 10 }).earned).toBe(50);
  });
});

describe("spells", () => {
  it("evolve with use", () => {
    expect(tierOf(0)).toBe(1);
    expect(tierOf(EVOLVE_AT[1] - 1)).toBe(1);
    expect(tierOf(EVOLVE_AT[1])).toBe(2);
    expect(tierOf(EVOLVE_AT[2])).toBe(3);
    expect(tierOf(NaN)).toBe(1);
    expect(evolution(2)).toEqual({ tier: 1, value: 2, target: EVOLVE_AT[1] });
    expect(evolution(EVOLVE_AT[1] + 1)).toEqual({
      tier: 2,
      value: 1,
      target: EVOLVE_AT[2] - EVOLVE_AT[1],
    });
    expect(evolution(99)).toBeNull();

    let wallet = emptyWallet();
    for (let i = 0; i < EVOLVE_AT[1]; i++)
      wallet = countCast(wallet, "glimpse");
    expect(tierOf(wallet.casts.glimpse)).toBe(2);
    expect(wallet.casts.ward).toBeUndefined();
  });

  it("can be paid for with the mana a game gives", () => {
    SPELLS.forEach(({ cost, tiers }) => {
      expect(cost).toBeGreaterThan(0);
      expect(cost).toBeLessThanOrEqual(MANA.max);
      expect(tiers).toHaveLength(3);
    });
    expect(
      SPELLS.some(({ cost, price }) => price === 0 && cost <= MANA.start)
    ).toBe(true);
    expect(manaForMatch(1)).toBe(MANA.match);
    expect(manaForMatch(3)).toBe(MANA.match + 2 * MANA.streak);
    expect(manaForMatch(99)).toBe(MANA.match + MANA.streakCap);
  });
});
