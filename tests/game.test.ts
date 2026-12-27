import { describe, expect, it } from "vitest";

import {
  DECKS,
  DIFFICULTIES,
  Deck,
  deckSupports,
  getDeck,
  getDifficulty,
  pairsFor,
} from "../src/game/config";
import { createCards, shuffle } from "../src/game/deck";
import {
  IGameState,
  gameReducer,
  initialGameState,
} from "../src/game/gameReducer";
import { parsePreferences } from "../src/game/preferences";
import {
  addResult,
  averageTurns,
  emptyStatistics,
  formatTime,
  parseStatistics,
  totalGames,
} from "../src/game/statistics";

import { gameResult } from "./helpers";

const card = (id: string, src: string) => ({ id, src, matched: false });

const start = (): IGameState =>
  gameReducer(initialGameState, {
    type: "start",
    difficultyId: "easy",
    deckId: "ghosts",
    cards: [card("0", "a"), card("1", "b"), card("2", "a"), card("3", "b")],
  });

const flip = (state: IGameState, id: string, now = 1000) =>
  gameReducer(state, { type: "flip", id, now });

describe("deck", () => {
  it("deals every chosen image exactly twice, on every board", () => {
    DIFFICULTIES.forEach((difficulty) => {
      const pairs = pairsFor(difficulty);
      const cards = createCards(DECKS[0].images, pairs);
      const counts = new Map<string, number>();
      cards.forEach(({ src }) => counts.set(src, (counts.get(src) ?? 0) + 1));

      expect(cards).toHaveLength(pairs * 2);
      expect(new Set(cards.map(({ id }) => id)).size).toBe(pairs * 2);
      expect(Array.from(counts.values())).toEqual(Array(pairs).fill(2));
    });
  });

  it("refuses a deck that is too small", () => {
    const full = getDeck("ghosts");
    const small = { ...full, images: full.images.slice(0, 6) } as Deck;
    expect(() => createCards(small.images, 10)).toThrow();
    expect(deckSupports(small, getDifficulty("easy"))).toBe(true);
    expect(deckSupports(small, getDifficulty("casual"))).toBe(false);
  });

  it("has enough cards in every deck for the largest board", () => {
    const largest = DIFFICULTIES[DIFFICULTIES.length - 1];
    DECKS.forEach((deck) => {
      expect(deckSupports(deck, largest)).toBe(true);
      expect(new Set(deck.images).size).toBe(deck.images.length);
    });
  });

  it("shuffles without touching the input", () => {
    const input = [1, 2, 3, 4];
    expect(shuffle(input, () => 0)).toEqual([2, 3, 4, 1]);
    expect(input).toEqual([1, 2, 3, 4]);
  });
});

describe("game reducer", () => {
  it("counts a turn per pair and keeps a match face up", () => {
    const state = flip(flip(start(), "0"), "2");
    expect(state.turns).toBe(1);
    expect(state.picked).toEqual([]);
    expect(state.cards.filter((c) => c.matched)).toHaveLength(2);
  });

  it("hides a mismatch", () => {
    const state = flip(flip(start(), "0"), "1");
    expect(state.picked).toEqual(["0", "1"]);
    expect(gameReducer(state, { type: "hideMismatch" }).picked).toEqual([]);
  });

  it("does not match a card with itself", () => {
    const state = flip(flip(start(), "0"), "0");
    expect(state.turns).toBe(0);
    expect(state.cards.some((c) => c.matched)).toBe(false);
  });

  it("ignores cards that are already matched", () => {
    const state = flip(flip(start(), "0"), "2");
    expect(flip(state, "0")).toBe(state);
  });

  it("lets a third pick close the mismatch", () => {
    const state = flip(flip(flip(start(), "0"), "1"), "3");
    expect(state.picked).toEqual(["3"]);
  });

  it("finishes when the last pair is matched", () => {
    let state = flip(flip(start(), "0", 1000), "2", 2000);
    expect(state.finishedAt).toBeNull();
    state = flip(flip(state, "1", 3000), "3", 4000);
    expect(state.startedAt).toBe(1000);
    expect(state.finishedAt).toBe(4000);
  });
});

describe("statistics", () => {
  it("adds up results per difficulty", () => {
    let stats = emptyStatistics();
    stats = addResult(stats, gameResult({ turns: 8, timeMs: 70000 }));
    stats = addResult(stats, gameResult({ turns: 11, timeMs: 42000 }));

    expect(totalGames(stats)).toBe(2);
    expect(averageTurns(stats.easy)).toBe("10");
    expect(formatTime(stats.easy.bestTimeMs)).toBe("0:42");
    expect(averageTurns(stats.ultra)).toBe("—");
  });

  it("never records a negative time", () => {
    const stats = addResult(
      emptyStatistics(),
      gameResult({ turns: 6, timeMs: -5000 })
    );
    expect(stats.easy.bestTimeMs).toBe(0);
  });

  it("survives whatever is in storage", () => {
    expect(parseStatistics("nonsense")).toEqual(emptyStatistics());
    expect(parseStatistics({ easy: { games: -1 } })).toEqual(emptyStatistics());
  });
});

describe("preferences", () => {
  it("falls back when stored values are unknown or do not fit", () => {
    expect(parsePreferences(null).difficultyId).toBe("easy");
    expect(parsePreferences({ theme: "beige" }).theme).toBe("yellow");
    expect(
      parsePreferences({ difficultyId: "ultra", deckId: "drugs" }).deckId
    ).toBe("ghosts");
    expect(parsePreferences({ deckId: "vices" }).deckId).toBe("vices");
  });
});
