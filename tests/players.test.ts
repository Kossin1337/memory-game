import { describe, expect, it } from "vitest";

import { getDeck } from "../src/game/config";
import { createCards, seededRandom } from "../src/game/deck";
import { GameEvent, eventsBetween } from "../src/game/events";
import {
  GameAction,
  IGameState,
  gameReducer,
  initialGameState,
} from "../src/game/gameReducer";
import {
  IPlayer,
  MAX_PLAYERS,
  PLAYER_COLORS,
  cleanPlayerName,
  defaultPlayerPreferences,
  listNames,
  nextPlayerColor,
  parsePlayerPreferences,
  playersFor,
  rankPlayers,
  resultHeadline,
  uniqueName,
  winnersOf,
  withPlayerColor,
} from "../src/game/players";
import { defaultPreferences, parsePreferences } from "../src/game/preferences";

import { SoloAction, initialSoloState, soloReducer } from "./soloReducer";

const players = (count: number): IPlayer[] =>
  playersFor({ ...defaultPlayerPreferences(), playerCount: count });

/* six pairs for the given number of players */
const deal = (count: number, seed = "players") => {
  const cards = createCards(getDeck("ghosts").images, 6, seededRandom(seed));
  const state = gameReducer(initialGameState, {
    type: "start",
    difficultyId: "easy",
    deckId: "ghosts",
    cards,
    seed,
    players: count ? players(count) : undefined,
  });
  /* the ids of the two cards of every pair */
  const pairs = new Map<string, string[]>();
  cards.forEach(({ src, id }) =>
    pairs.set(src, [...(pairs.get(src) ?? []), id])
  );
  return { state, pairs: Array.from(pairs.values()) };
};

const flip = (id: string, now = 0, player?: number): GameAction => ({
  type: "flip",
  id,
  now,
  player,
});
const hide: GameAction = { type: "hideMismatch" };

const play = (state: IGameState, actions: GameAction[]) => {
  const events: GameEvent[] = [];
  for (const action of actions) {
    const next = gameReducer(state, action);
    events.push(...eventsBetween(state, next));
    state = next;
  }
  return { state, events };
};

describe("players of a game", () => {
  it("is one player unless more are given", () => {
    expect(initialGameState.players).toHaveLength(1);
    const { state } = deal(0);
    expect(state.players).toHaveLength(1);
    expect(state.scores).toEqual([0]);
    expect(state.current).toBe(0);
  });

  it("seats up to four players, the first one starts", () => {
    const { state } = deal(4);
    expect(state.players.map(({ name }) => name)).toEqual([
      "Player 1",
      "Player 2",
      "Player 3",
      "Player 4",
    ]);
    expect(state.scores).toEqual([0, 0, 0, 0]);
    expect(state.current).toBe(0);

    const crowd = [...players(4), ...players(4)];
    const dealt = gameReducer(initialGameState, {
      type: "start",
      difficultyId: "easy",
      deckId: "ghosts",
      cards: state.cards,
      players: crowd,
    });
    expect(dealt.players).toHaveLength(MAX_PLAYERS);
  });

  it("scores a match for the player who goes again", () => {
    const { state, pairs } = deal(3);
    const { state: after } = play(state, [
      flip(pairs[0][0]),
      flip(pairs[0][1]),
    ]);

    expect(after.scores).toEqual([1, 0, 0]);
    expect(after.current).toBe(0);
    expect(after.playerTurns).toEqual([1, 0, 0]);
    expect(after.owners).toEqual({ [pairs[0][0]]: 0, [pairs[0][1]]: 0 });

    const { state: again } = play(after, [
      flip(pairs[1][0]),
      flip(pairs[1][1]),
    ]);
    expect(again.scores).toEqual([2, 0, 0]);
    expect(again.current).toBe(0);
    expect(again.streak).toBe(2);
    expect(again.playerStreaks).toEqual([2, 0, 0]);
  });

  it("passes the turn after a miss, once the cards have turned back", () => {
    const { state, pairs } = deal(3);
    const missed = play(state, [flip(pairs[0][0]), flip(pairs[1][0])]).state;

    /* the miss is still on the board: it is nobody's turn to pick yet */
    expect(missed.current).toBe(0);
    expect(missed.picked).toHaveLength(2);
    expect(gameReducer(missed, flip(pairs[2][0]))).toBe(missed);

    const passed = gameReducer(missed, hide);
    expect(passed.current).toBe(1);
    expect(passed.picked).toEqual([]);
    expect(passed.scores).toEqual([0, 0, 0]);
    expect(passed.playerTurns).toEqual([1, 0, 0]);
    expect(passed.misses).toBe(1);
  });

  it("goes round the table and starts again with the first player", () => {
    const { state, pairs } = deal(3);
    const miss = [flip(pairs[0][0]), flip(pairs[1][0]), hide];
    const order = [1, 2, 0, 1];
    let current = state;
    for (const seat of order) {
      current = play(current, miss).state;
      expect(current.current).toBe(seat);
    }
    expect(current.playerTurns).toEqual([2, 1, 1]);
    expect(current.turns).toBe(4);
  });

  it("only lets the seat whose turn it is turn a card", () => {
    const { state, pairs } = deal(2);
    expect(gameReducer(state, flip(pairs[0][0], 0, 1))).toBe(state);
    const turned = gameReducer(state, flip(pairs[0][0], 0, 0));
    expect(turned.picked).toEqual([pairs[0][0]]);
    /* without a seat the card is turned for whoever's turn it is */
    expect(gameReducer(state, flip(pairs[0][0])).picked).toEqual([pairs[0][0]]);
  });

  it("keeps a run of matches per player", () => {
    const { state, pairs } = deal(2);
    const { state: after } = play(state, [
      flip(pairs[0][0]),
      flip(pairs[0][1]),
      flip(pairs[1][0]),
      flip(pairs[2][0]),
      hide,
      flip(pairs[1][0]),
      flip(pairs[1][1]),
      flip(pairs[2][0]),
      flip(pairs[2][1]),
      flip(pairs[3][0]),
      flip(pairs[3][1]),
    ]);

    expect(after.scores).toEqual([1, 3]);
    expect(after.playerStreaks).toEqual([1, 3]);
    expect(after.bestStreak).toBe(3);
    expect(after.streak).toBe(3);
    expect(after.playerTurns).toEqual([2, 3]);
  });

  it("ends when every pair is found, and the scores add up to the pairs", () => {
    const { state, pairs } = deal(4);
    const actions = pairs.flatMap(([a, b], i) => [
      /* every other pair is found after a miss, by the next player */
      ...(i % 2 ? [flip(a, 1000), flip(pairs[i - 1][0], 1000), hide] : []),
      flip(a, 2000),
      flip(b, 3000 + i),
    ]);
    const { state: after } = play(state, actions);

    expect(after.finishedAt).toBe(3005);
    expect(after.scores.reduce((sum, pairs) => sum + pairs, 0)).toBe(6);
    expect(Object.keys(after.owners)).toHaveLength(12);
    expect(after.playerTurns.reduce((sum, turns) => sum + turns, 0)).toBe(
      after.turns
    );
  });

  it("takes new names and colours, for the same seats only", () => {
    const { state } = deal(2);
    const renamed = players(2).map((player, i) => ({
      ...player,
      name: `Name ${i}`,
    }));
    const next = gameReducer(state, { type: "players", players: renamed });
    expect(next.players[1].name).toBe("Name 1");
    expect(next.cards).toBe(state.cards);
    expect(next.picked).toBe(state.picked);
    expect(gameReducer(state, { type: "players", players: players(3) })).toBe(
      state
    );
  });

  it("skips a seat that has left, and turns its open card back", () => {
    const { state, pairs } = deal(3);
    const open = gameReducer(state, flip(pairs[0][0]));

    const left = gameReducer(open, { type: "away", player: 0, away: true });
    expect(left.current).toBe(1);
    expect(left.picked).toEqual([]);
    expect(left.away).toEqual([0]);
    expect(gameReducer(left, { type: "away", player: 0, away: true })).toBe(
      left
    );

    /* seat 2 misses: seat 0 is gone, so seat 1 plays again */
    const round = play(left, [
      flip(pairs[0][0]),
      flip(pairs[1][0]),
      hide,
      flip(pairs[0][0]),
      flip(pairs[1][0]),
      hide,
    ]).state;
    expect(round.current).toBe(1);

    const back = gameReducer(round, { type: "away", player: 0, away: false });
    expect(back.away).toEqual([]);
    expect(
      play(back, [flip(pairs[0][0]), flip(pairs[1][0]), hide]).state.current
    ).toBe(2);
  });

  it("always keeps one seat, and ignores seats that do not exist", () => {
    const { state } = deal(2);
    const one = gameReducer(state, { type: "away", player: 1, away: true });
    expect(gameReducer(one, { type: "away", player: 0, away: true })).toBe(one);
    expect(gameReducer(state, { type: "away", player: 7, away: true })).toBe(
      state
    );
    expect(gameReducer(state, { type: "away", player: 0.5, away: true })).toBe(
      state
    );
  });

  it("is plain data: it survives being sent as JSON", () => {
    const { state, pairs } = deal(3);
    const { state: after } = play(state, [
      flip(pairs[0][0], 5),
      flip(pairs[0][1], 6),
      flip(pairs[1][0], 7),
    ]);
    expect(JSON.parse(JSON.stringify(after))).toEqual(after);
  });
});

describe("a game played alone", () => {
  /* every field the game had before there were players */
  const solo = (state: IGameState) =>
    Object.fromEntries(
      Object.keys(initialSoloState).map((key) => [
        key,
        state[key as keyof IGameState],
      ])
    );

  it("goes exactly as it did before there were players", () => {
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
      const random = seededRandom(`solo-${seed}`);
      const cards = createCards(getDeck("ghosts").images, 6, random);
      const started = {
        type: "start",
        difficultyId: "easy",
        deckId: "ghosts",
        cards,
        seed,
      } as const;

      let now = 1000;
      let old = soloReducer(initialSoloState, started);
      let state = gameReducer(initialGameState, started);
      let previous = state;

      for (let step = 0; step < 400 && state.finishedAt === null; step++) {
        const roll = random();
        now += Math.floor(random() * 900);
        const action: SoloAction =
          roll < 0.08
            ? { type: "hideMismatch" }
            : roll < 0.12
              ? { type: "pause", now }
              : roll < 0.16
                ? { type: "resume", now }
                : {
                    type: "flip",
                    id: cards[Math.floor(random() * cards.length)].id,
                    now,
                  };

        old = soloReducer(old, action);
        state = gameReducer(state, action);
        expect(solo(state)).toEqual(old);

        /* and nothing is told that was not told before */
        eventsBetween(previous, state).forEach((event) => {
          expect(event.type).not.toBe("turn");
          expect(event).not.toHaveProperty("player");
        });
        expect(state.current).toBe(0);
        previous = state;
      }
      expect(state.turns).toBeGreaterThan(0);
      expect(state.scores).toEqual([
        state.cards.filter((card) => card.matched).length / 2,
      ]);
      expect(state.playerTurns).toEqual([state.turns]);
      expect(state.playerStreaks).toEqual([state.bestStreak]);
    }
  });

  it("still lets a third card close a miss", () => {
    const { state, pairs } = deal(1);
    const { state: after } = play(state, [
      flip(pairs[0][0]),
      flip(pairs[1][0]),
      flip(pairs[2][0]),
    ]);
    expect(after.picked).toEqual([pairs[2][0]]);
    expect(after.current).toBe(0);
  });
});

describe("events of a game with more players", () => {
  it("tells whose turn it is after the deal", () => {
    expect(eventsBetween(initialGameState, deal(2).state)).toEqual([
      { type: "deal", cards: 12 },
      { type: "turn", player: 0 },
    ]);
    expect(eventsBetween(initialGameState, deal(1).state)).toEqual([
      { type: "deal", cards: 12 },
    ]);
  });

  it("tells who scored", () => {
    const { state, pairs } = deal(2);
    const position = (id: string) => state.cards.findIndex((c) => c.id === id);
    const { events } = play(state, [
      flip(pairs[0][0]),
      flip(pairs[1][0]),
      hide,
      flip(pairs[0][0]),
      flip(pairs[0][1]),
    ]);

    expect(events).toEqual([
      { type: "flip", position: position(pairs[0][0]) },
      { type: "flip", position: position(pairs[1][0]) },
      {
        type: "miss",
        positions: [position(pairs[0][0]), position(pairs[1][0])],
      },
      { type: "hide" },
      { type: "turn", player: 1 },
      { type: "flip", position: position(pairs[0][0]) },
      { type: "flip", position: position(pairs[0][1]) },
      {
        type: "match",
        positions: pairs[0].map(position).sort((a, b) => a - b),
        streak: 1,
        player: 1,
      },
    ]);
  });

  it("tells the turn when the player whose turn it is leaves", () => {
    const { state } = deal(3);
    const left = gameReducer(state, { type: "away", player: 0, away: true });
    expect(eventsBetween(state, left)).toEqual([{ type: "turn", player: 1 }]);

    const other = gameReducer(state, { type: "away", player: 2, away: true });
    expect(eventsBetween(state, other)).toEqual([]);
  });

  it("tells the win after the last match, and no turn", () => {
    const { state, pairs } = deal(2);
    const { events } = play(
      state,
      pairs.flatMap(([a, b]) => [flip(a, 10), flip(b, 20)])
    );
    expect(events.slice(-2).map(({ type }) => type)).toEqual(["match", "win"]);
    expect(events.filter(({ type }) => type === "turn")).toEqual([]);
  });
});

describe("ranking", () => {
  const scored = (scores: number[]) => ({
    players: players(scores.length),
    scores,
    playerTurns: scores.map((pairs) => pairs + 1),
    playerStreaks: scores.map((pairs) => Math.min(pairs, 2)),
  });

  it("puts the most pairs first", () => {
    const ranking = rankPlayers(scored([1, 4, 2, 3]));
    expect(ranking.map(({ seat }) => seat)).toEqual([1, 3, 2, 0]);
    expect(ranking.map(({ place }) => place)).toEqual([1, 2, 3, 4]);
    expect(ranking[0]).toMatchObject({ pairs: 4, turns: 5, bestStreak: 2 });
    expect(resultHeadline(scored([1, 4, 2, 3]))).toBe("Player 2 wins");
  });

  it("shares a place between players with the same pairs", () => {
    const ranking = rankPlayers(scored([3, 5, 3, 5]));
    expect(ranking.map(({ seat }) => seat)).toEqual([1, 3, 0, 2]);
    expect(ranking.map(({ place }) => place)).toEqual([1, 1, 3, 3]);
    expect(winnersOf(scored([3, 5, 3, 5])).map(({ seat }) => seat)).toEqual([
      1, 3,
    ]);
    expect(resultHeadline(scored([3, 5, 3, 5]))).toBe(
      "Tie: Player 2 and Player 4 share the win"
    );
  });

  it("names everybody when all are level", () => {
    expect(winnersOf(scored([2, 2, 2]))).toHaveLength(3);
    expect(listNames(["Ann", "Ben", "Cy"])).toBe("Ann, Ben and Cy");
    expect(listNames(["Ann"])).toBe("Ann");
    expect(listNames([])).toBe("");
  });
});

describe("player names", () => {
  it("trims, shortens and never leaves a name empty", () => {
    expect(cleanPlayerName("  Ann  ", 0)).toBe("Ann");
    expect(cleanPlayerName("Ann   Marie\n\tSmith", 0)).toBe("Ann Marie Sm");
    expect(cleanPlayerName("   ", 2)).toBe("Player 3");
    expect(cleanPlayerName("\u200b\u0007", 1)).toBe("Player 2");
    expect(cleanPlayerName(42, 0)).toBe("Player 1");
    expect(cleanPlayerName(null, 3)).toBe("Player 4");
  });

  it("counts letters, not halves of an emoji", () => {
    const name = cleanPlayerName("👻".repeat(20), 0);
    expect(Array.from(name)).toHaveLength(12);
    expect(name).toBe("👻".repeat(12));
  });

  it("tells two players with the same name apart", () => {
    expect(uniqueName("Ann", ["Ben"])).toBe("Ann");
    expect(uniqueName("Ann", ["ann"])).toBe("Ann 2");
    expect(uniqueName("Ann", ["Ann", "Ann 2"])).toBe("Ann 3");
    expect(uniqueName("Twelve chars", ["Twelve chars"])).toBe("Twelve cha 2");
  });

  it("numbers players who kept the name they were given", () => {
    expect(uniqueName("Player 1", ["Player 1"])).toBe("Player 2");
    expect(uniqueName("Player 1", ["Player 1", "Player 2"])).toBe("Player 3");
    expect(uniqueName("player 1", ["Player 1", "Ann", "Player 3"])).toBe(
      "Player 2"
    );
    expect(uniqueName("Player 2", ["Player 1"])).toBe("Player 2");
  });
});

describe("player preferences", () => {
  it("is one player with default names when nothing was saved", () => {
    for (const nothing of [null, undefined, "x", 7, [], {}]) {
      expect(parsePlayerPreferences(nothing)).toEqual(
        defaultPlayerPreferences()
      );
    }
    const { playerCount, players: list } = defaultPlayerPreferences();
    expect(playerCount).toBe(1);
    expect(list.map(({ name }) => name)).toEqual([
      "Player 1",
      "Player 2",
      "Player 3",
      "Player 4",
    ]);
    expect(new Set(list.map(({ color }) => color)).size).toBe(4);
  });

  it("keeps preferences that were saved before there were players", () => {
    const old = {
      difficultyId: "hard",
      deckId: "neon",
      theme: "purple",
      mode: "light",
      effects: "calm",
    };
    expect(parsePreferences(old)).toMatchObject({
      ...old,
      ...defaultPlayerPreferences(),
    });
    expect(defaultPreferences.playerCount).toBe(1);
  });

  it("reads what was saved", () => {
    const saved = {
      playerCount: 3,
      players: [
        { name: "Ann", color: "teal" },
        { name: "Ben", color: "pink" },
        { name: "Cy", color: "blue" },
        { name: "Di", color: "green" },
      ],
    };
    expect(parsePlayerPreferences(saved)).toEqual(saved);
    expect(parsePreferences({ ...saved, theme: "red" })).toMatchObject({
      ...saved,
      theme: "red",
    });
    expect(playersFor(parsePlayerPreferences(saved))).toEqual([
      { id: "local-1", name: "Ann", color: "teal" },
      { id: "local-2", name: "Ben", color: "pink" },
      { id: "local-3", name: "Cy", color: "blue" },
    ]);
  });

  it("repairs what does not fit", () => {
    const parsed = parsePlayerPreferences({
      playerCount: 9,
      players: [
        { name: "   ", color: "pink" },
        { name: "A very long name indeed", color: "pink" },
        "nonsense",
        { name: 5, color: "gold" },
        { name: "One too many", color: "teal" },
      ],
    });

    expect(parsed.playerCount).toBe(1);
    expect(parsed.players).toHaveLength(4);
    expect(parsed.players.map(({ name }) => name)).toEqual([
      "Player 1",
      "A very long",
      "Player 3",
      "Player 4",
    ]);
    /* nobody shares a colour, and every colour is one of the palette */
    const colors = parsed.players.map(({ color }) => color);
    expect(colors[0]).toBe("pink");
    expect(new Set(colors).size).toBe(4);
    colors.forEach((color) => expect(PLAYER_COLORS).toContain(color));

    for (const count of [0, -1, 2.5, "3", null, 5]) {
      expect(parsePlayerPreferences({ playerCount: count }).playerCount).toBe(
        1
      );
    }
    expect(parsePlayerPreferences({ playerCount: 4 }).playerCount).toBe(4);
  });

  it("moves a player to the next colour nobody at the table has", () => {
    /* blue, orange, green, pink: the first two play */
    const saved = { ...defaultPlayerPreferences(), playerCount: 2 };
    expect(nextPlayerColor(saved, 0)).toBe("green");
    expect(nextPlayerColor(saved, 1)).toBe("green");
    expect(nextPlayerColor({ ...saved, playerCount: 4 }, 3)).toBe("purple");
    expect(nextPlayerColor({ ...saved, playerCount: 4 }, 1)).toBe("purple");

    /* going round visits every free colour and comes back */
    let prefs = { ...saved, playerCount: 4 };
    const seen = [prefs.players[0].color];
    for (let i = 0; i < 3; i++) {
      const color = nextPlayerColor(prefs, 0);
      prefs = { ...prefs, players: withPlayerColor(prefs.players, 0, color) };
      seen.push(color);
    }
    expect(seen).toEqual(["blue", "purple", "teal", "blue"]);
  });

  it("swaps colours with a seat that is not playing", () => {
    const { players: seats } = defaultPlayerPreferences();
    const swapped = withPlayerColor(seats, 0, "green");
    expect(swapped.map(({ color }) => color)).toEqual([
      "green",
      "orange",
      "blue",
      "pink",
    ]);
    expect(swapped.map(({ name }) => name)).toEqual(
      seats.map(({ name }) => name)
    );
    expect(
      parsePlayerPreferences({ playerCount: 2, players: swapped })
    ).toEqual({ playerCount: 2, players: swapped });
  });
});
