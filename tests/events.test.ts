import { describe, expect, it } from "vitest";

import { getDeck } from "../src/game/config";
import { createCards, seededRandom, shuffle } from "../src/game/deck";
import { GameEvent, eventsBetween } from "../src/game/events";
import {
  GameAction,
  IGameState,
  gameReducer,
  initialGameState,
} from "../src/game/gameReducer";

const deal = () => {
  const cards = createCards(getDeck("ghosts").images, 6, seededRandom("test"));
  const state = gameReducer(initialGameState, {
    type: "start",
    difficultyId: "easy",
    deckId: "ghosts",
    cards,
    seed: "test",
  });
  /* positions of the two cards of every pair */
  const pairs = new Map<string, number[]>();
  cards.forEach(({ src }, i) => pairs.set(src, [...(pairs.get(src) ?? []), i]));
  return { state, pairs: Array.from(pairs.values()) };
};

/* plays the actions and collects what happened */
const play = (state: IGameState, actions: GameAction[]) => {
  const events: GameEvent[] = [];
  for (const action of actions) {
    const next = gameReducer(state, action);
    events.push(...eventsBetween(state, next));
    state = next;
  }
  return { state, events };
};

const flip = (state: IGameState, position: number, now = 0): GameAction => ({
  type: "flip",
  id: state.cards[position].id,
  now,
});

describe("seeded boards", () => {
  it("deals the same board from the same seed", () => {
    const images = getDeck("ghosts").images;
    const board = () => createCards(images, 10, seededRandom("2026-12-27"));
    expect(board()).toEqual(board());
    expect(createCards(images, 10, seededRandom("2026-12-28"))).not.toEqual(
      board()
    );
  });

  it("spreads its numbers over the whole range", () => {
    const random = seededRandom("spread");
    const numbers = Array.from({ length: 2000 }, random);
    expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...numbers)).toBeLessThan(1);
    const low = numbers.filter((n) => n < 0.5).length;
    expect(low).toBeGreaterThan(900);
    expect(low).toBeLessThan(1100);
    expect(shuffle([1, 2, 3, 4, 5, 6], seededRandom("a"))).not.toEqual(
      shuffle([1, 2, 3, 4, 5, 6], seededRandom("b"))
    );
  });

  it("remembers the seed of a game", () => {
    expect(deal().state.seed).toBe("test");
    expect(initialGameState.seed).toBeNull();
  });
});

describe("game events", () => {
  it("tells a deal", () => {
    expect(eventsBetween(initialGameState, deal().state)).toEqual([
      { type: "deal", cards: 12 },
    ]);
  });

  it("tells flips and a match", () => {
    const { state, pairs } = deal();
    const [a, b] = pairs[0];
    const { events } = play(state, [flip(state, a), flip(state, b)]);

    expect(events).toEqual([
      { type: "flip", position: a },
      { type: "flip", position: b },
      { type: "match", positions: [a, b].sort((x, y) => x - y), streak: 1 },
    ]);
  });

  it("tells a miss and the cards turning back", () => {
    const { state, pairs } = deal();
    const [a] = pairs[0];
    const [b] = pairs[1];
    const [c] = pairs[2];
    const { events, state: after } = play(state, [
      flip(state, a),
      flip(state, b),
      { type: "hideMismatch" },
      flip(state, a),
      flip(state, b),
      /* a third card hides the miss by itself */
      flip(state, c),
    ]);

    expect(events).toEqual([
      { type: "flip", position: a },
      { type: "flip", position: b },
      { type: "miss", positions: [a, b] },
      { type: "hide" },
      { type: "flip", position: a },
      { type: "flip", position: b },
      { type: "miss", positions: [a, b] },
      { type: "hide" },
      { type: "flip", position: c },
    ]);
    expect(after.misses).toBe(2);
    expect(after.bestStreak).toBe(0);
  });

  it("tells a win, with the longest streak and the misses of the game", () => {
    const { state, pairs } = deal();
    const actions: GameAction[] = [
      flip(state, pairs[0][0], 1000),
      flip(state, pairs[1][0], 1000),
      { type: "hideMismatch" },
      ...pairs.flatMap(([a, b]) => [
        flip(state, a, 5000),
        flip(state, b, 9000),
      ]),
    ];
    const { events, state: after } = play(state, actions);

    expect(events[events.length - 1]).toEqual({
      type: "win",
      turns: 7,
      timeMs: 8000,
    });
    expect(events.filter(({ type }) => type === "match")).toHaveLength(6);
    expect(after.misses).toBe(1);
    expect(after.bestStreak).toBe(6);
  });

  it("stays silent when nothing changed", () => {
    const { state } = deal();
    expect(eventsBetween(state, state)).toEqual([]);
    expect(
      eventsBetween(state, gameReducer(state, { type: "pause", now: 5 }))
    ).toEqual([]);
  });
});
