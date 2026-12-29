import { describe, expect, it } from "vitest";

import { blockWith, cellsAround, refusal } from "../src/game/casting";
import { DifficultyId, getDifficulty } from "../src/game/config";
import { dealBoard, seededRandom } from "../src/game/deck";
import { GameEvent, eventsBetween } from "../src/game/events";
import {
  GameAction,
  IGameState,
  gameReducer,
  initialGameState,
} from "../src/game/gameReducer";
import { defaultPlayerPreferences, playersFor } from "../src/game/players";
import {
  CHAIN_SHOW_MS,
  ECHO_MS,
  GLIMPSE_MS,
  MANA,
  NOVA_MS,
  SPELLS,
  SpellId,
  getSpell,
  manaForMatch,
} from "../src/game/spells";

const deal = (
  difficultyId: DifficultyId = "mega",
  players = 1,
  seed = "spells"
) => {
  const cards = dealBoard(difficultyId, "ghosts", seededRandom(seed));
  return gameReducer(initialGameState, {
    type: "start",
    difficultyId,
    deckId: "ghosts",
    cards,
    seed,
    players:
      players > 1
        ? playersFor({ ...defaultPlayerPreferences(), playerCount: players })
        : undefined,
  });
};

/* a board on which every spell can be paid for */
const rich = (state: IGameState, mana: number = MANA.max): IGameState => ({
  ...state,
  spells: state.spells && {
    ...state.spells,
    mana: state.spells.mana.map(() => mana),
  },
});

const twinOf = (state: IGameState, position: number) =>
  state.cards.findIndex(
    (card, i) => i !== position && card.src === state.cards[position].src
  );

/* a position whose card is no pair with the one at the other position */
const strangerTo = (state: IGameState, position: number, skip: number[] = []) =>
  state.cards.findIndex(
    (card, i) =>
      i !== position &&
      !card.matched &&
      !skip.includes(i) &&
      card.src !== state.cards[position].src
  );

const flip = (state: IGameState, position: number, now = 0): GameAction => ({
  type: "flip",
  id: state.cards[position].id,
  now,
});

const cast = (
  state: IGameState,
  spell: SpellId,
  tier: number,
  target?: number,
  more: { now?: number; roll?: number; player?: number } = {}
): GameAction => ({
  type: "cast",
  spell,
  tier,
  target: target === undefined ? undefined : state.cards[target].id,
  now: more.now ?? 1000,
  roll: more.roll ?? 0,
  player: more.player,
});

const play = (state: IGameState, actions: GameAction[]) => {
  const events: GameEvent[] = [];
  for (const action of actions) {
    const next = gameReducer(state, action);
    events.push(...eventsBetween(state, next));
    state = next;
  }
  return { state, events };
};

const shownPositions = (state: IGameState) =>
  (state.spells?.reveal?.ids ?? [])
    .map((id) => state.cards.findIndex((card) => card.id === id))
    .sort((a, b) => a - b);

const costOf = (id: SpellId) => getSpell(id)!.cost;

const freeze = <T>(value: T): T => {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
};

describe("boards without spells", () => {
  it("have no mana and cast nothing", () => {
    for (const id of ["easy", "casual", "hard", "ultra"] as const) {
      const state = deal(id);
      expect(getDifficulty(id).spells).toBe(false);
      expect(state.spells).toBeNull();
      for (const { id: spell, target } of SPELLS) {
        const action = cast(state, spell, 3, target === "card" ? 0 : undefined);
        expect(gameReducer(state, action)).toBe(state);
        expect(refusal(state, spell)).toBe("board");
      }
      expect(gameReducer(state, { type: "endReveal", now: 5 })).toBe(state);
      expect(gameReducer(state, { type: "endEcho" })).toBe(state);
    }
  });

  it("tell nothing about spells", () => {
    const state = deal("easy");
    const { events, state: after } = play(state, [
      flip(state, 0),
      flip(state, twinOf(state, 0)),
      flip(state, 1),
      flip(state, strangerTo(state, 1, [0, twinOf(state, 0)])),
      { type: "hideMismatch" },
    ]);
    expect(events.map(({ type }) => type)).toEqual([
      "flip",
      "flip",
      "match",
      "flip",
      "flip",
      "miss",
      "hide",
    ]);
    expect(after.spells).toBeNull();
  });
});

describe("mana", () => {
  it("starts with enough for a Glimpse, for every seat", () => {
    for (const id of ["mega", "giga", "titan"] as const) {
      expect(deal(id, 3).spells).toMatchObject({
        mana: [MANA.start, MANA.start, MANA.start],
        wards: [0, 0, 0],
        casts: {},
        reveal: null,
        echo: null,
      });
    }
    expect(MANA.start).toBeGreaterThanOrEqual(costOf("glimpse"));
  });

  it("grows with a match, more the longer the streak, a little with a miss", () => {
    expect([1, 2, 3, 4, 5, 6, 9].map(manaForMatch)).toEqual([
      10, 15, 20, 25, 30, 30, 30,
    ]);

    let state = deal();
    const mana = () => state.spells!.mana[0];
    const found: number[] = [];
    const pair = () => {
      const a = state.cards.findIndex((card) => !card.matched);
      found.push(a, twinOf(state, a));
      return [a, twinOf(state, a)];
    };

    let events: GameEvent[] = [];
    for (const position of pair()) {
      ({ state, events } = play(state, [flip(state, position)]));
    }
    expect(mana()).toBe(MANA.start + 10);
    expect(events).toContainEqual({
      type: "mana",
      player: 0,
      mana: MANA.start + 10,
      gained: 10,
    });
    for (const position of pair())
      state = gameReducer(state, flip(state, position));
    expect(mana()).toBe(MANA.start + 10 + 15);

    const a = state.cards.findIndex((card) => !card.matched);
    state = gameReducer(state, flip(state, a));
    state = gameReducer(state, flip(state, strangerTo(state, a, found)));
    expect(state.misses).toBe(1);
    expect(mana()).toBe(MANA.start + 25 + MANA.miss);
  });

  it("is never more than the meter holds", () => {
    let state = rich(deal(), MANA.max - 3);
    for (const position of [0, twinOf(state, 0)]) {
      state = gameReducer(state, flip(state, position));
    }
    expect(state.spells!.mana[0]).toBe(MANA.max);
  });

  it("belongs to the seat that earned and spent it", () => {
    let state = deal("mega", 2);
    for (const position of [0, twinOf(state, 0)]) {
      state = gameReducer(state, flip(state, position));
    }
    expect(state.spells!.mana).toEqual([MANA.start + 10, MANA.start]);
    state = gameReducer(state, cast(state, "glimpse", 1, 5));
    expect(state.spells!.mana).toEqual([
      MANA.start + 10 - costOf("glimpse"),
      MANA.start,
    ]);
  });
});

describe("a spell is refused", () => {
  const refused = (state: IGameState, action: GameAction) => {
    const before = JSON.stringify(state);
    expect(gameReducer(state, action)).toBe(state);
    expect(JSON.stringify(state)).toBe(before);
  };

  it("without the mana for it", () => {
    const state = deal();
    for (const { id, cost, target } of SPELLS) {
      const poor = rich(state, cost - 1);
      expect(refusal(poor, id)).toBe("mana");
      refused(poor, cast(poor, id, 1, target === "card" ? 3 : undefined));
      expect(refusal(rich(state, cost), id)).toBeNull();
    }
  });

  it("when it is not the caster's turn", () => {
    const state = rich(deal("mega", 2));
    expect(refusal(state, "ward", 1)).toBe("turn");
    refused(state, cast(state, "ward", 1, undefined, { player: 1 }));
    refused(state, cast(state, "glimpse", 1, 3, { player: 1 }));
    expect(
      gameReducer(state, cast(state, "ward", 1, undefined, { player: 0 }))
    ).not.toBe(state);
  });

  it("while a miss or the cards of another spell are on show", () => {
    let state = rich(deal());
    state = gameReducer(state, flip(state, 0));
    state = gameReducer(state, flip(state, strangerTo(state, 0)));
    expect(state.picked).toHaveLength(2);
    expect(refusal(state, "nova")).toBe("busy");
    refused(state, cast(state, "nova", 1));

    let shown = rich(deal());
    shown = gameReducer(shown, cast(shown, "glimpse", 1, 20));
    expect(refusal(shown, "ward")).toBe("busy");
    refused(shown, cast(shown, "ward", 1));
  });

  it("once the game is over or before one is dealt", () => {
    let state = rich(deal());
    const sources = new Set(state.cards.map(({ src }) => src));
    sources.forEach((src) =>
      state.cards.forEach((card, i) => {
        if (card.src === src) state = gameReducer(state, flip(state, i));
      })
    );
    expect(state.finishedAt).not.toBeNull();
    state = rich(state);
    expect(refusal(state, "ward")).toBe("over");
    refused(state, cast(state, "ward", 1));
    expect(refusal(initialGameState, "ward")).toBe("board");
  });

  it("on a card that is found, face up, shown or not there", () => {
    let state = rich(deal());
    state = gameReducer(state, flip(state, 0));
    state = gameReducer(state, flip(state, twinOf(state, 0)));
    state = gameReducer(state, flip(state, 1));
    state = rich(state);

    for (const spell of ["glimpse", "echo", "chain"] as const) {
      refused(state, cast(state, spell, 1, 0));
      refused(state, cast(state, spell, 1, 1));
      refused(state, cast(state, spell, 1));
      refused(state, { ...cast(state, spell, 1), target: "999" } as GameAction);
    }
  });

  it("when it is unknown, has no such tier, or the ward is still up", () => {
    const state = rich(deal());
    refused(state, {
      ...cast(state, "ward", 1),
      spell: "meteor",
    } as GameAction);
    expect(refusal(state, "meteor")).toBe("spell");
    for (const tier of [0, 4, 1.5, NaN, "2"]) {
      refused(state, { ...cast(state, "ward", 1), tier } as GameAction);
    }

    const warded = gameReducer(state, cast(state, "ward", 1));
    expect(refusal(rich(warded), "ward")).toBe("warded");
    refused(rich(warded), cast(warded, "ward", 1));
  });
});

describe("Glimpse", () => {
  const { rows, cols } = getDifficulty("mega");
  /* the cell in the middle of the board */
  const middle = 3 * cols + 4;
  const at = (dr: number, dc: number) => middle + dr * cols + dc;

  it("knows the cells around a card, as the board was dealt", () => {
    expect(cellsAround(middle, rows, cols, "plus")).toEqual(
      [at(-1, 0), at(0, -1), middle, at(0, 1), at(1, 0)].sort((a, b) => a - b)
    );
    expect(cellsAround(middle, rows, cols, "square")).toHaveLength(9);
    expect(cellsAround(middle, rows, cols, "diamond")).toHaveLength(13);
    expect(cellsAround(middle, rows, cols, "diamond")).toEqual(
      expect.arrayContaining([at(-2, 0), at(2, 0), at(0, -2), at(0, 2)])
    );
    /* nothing wraps around an edge */
    expect(cellsAround(0, rows, cols, "plus")).toEqual([0, 1, cols]);
    expect(cellsAround(cols - 1, rows, cols, "square")).toEqual([
      cols - 2,
      cols - 1,
      2 * cols - 2,
      2 * cols - 1,
    ]);
    expect(cellsAround(rows * cols - 1, rows, cols, "diamond")).toHaveLength(6);
  });

  it.each([
    [1, "plus", 5],
    [2, "square", 9],
    [3, "diamond", 13],
  ] as const)("at tier %i shows a %s of cards", (tier, area, count) => {
    const state = deal();
    const after = gameReducer(state, cast(state, "glimpse", tier, middle));

    expect(shownPositions(after)).toEqual(
      cellsAround(middle, rows, cols, area)
    );
    expect(shownPositions(after)).toHaveLength(count);
    expect(after.spells!.reveal).toMatchObject({
      spell: "glimpse",
      until: 1000 + GLIMPSE_MS[tier - 1],
      frozen: false,
    });
    expect(after.spells!.mana[0]).toBe(MANA.start - costOf("glimpse"));
    expect(after.spells!.casts).toEqual({ glimpse: 1 });
    /* nothing else has happened */
    expect(after.picked).toEqual([]);
    expect(after.cards).toBe(state.cards);
    expect(after).toMatchObject({ turns: 0, misses: 0, streak: 0 });
  });

  it("shows the cards longer the further it has grown", () => {
    expect(GLIMPSE_MS[0]).toBeLessThan(GLIMPSE_MS[1]);
    expect(GLIMPSE_MS[1]).toBeLessThan(GLIMPSE_MS[2]);
  });

  it("leaves found and open cards as they are", () => {
    let state = deal();
    const pair = [at(-1, 0), twinOf(state, at(-1, 0))];
    /* whatever the deal, a neighbour that is not half of that pair */
    const up = [at(0, 1), at(1, 0), at(0, -1)].find(
      (position) => !pair.includes(position)
    )!;
    for (const position of pair)
      state = gameReducer(state, flip(state, position));
    state = gameReducer(state, flip(state, up));
    state = gameReducer(state, cast(state, "glimpse", 2, middle));

    const shown = shownPositions(state);
    expect(shown).not.toContain(up);
    pair.forEach((position) => expect(shown).not.toContain(position));
    expect(shown).toContain(middle);
    expect(state.picked).toEqual([state.cards[up].id]);
  });

  it("keeps the shown cards from being turned until they turn back", () => {
    const state = deal();
    const shown = gameReducer(state, cast(state, "glimpse", 1, middle));
    expect(gameReducer(shown, flip(shown, middle, 1100))).toBe(shown);
    expect(gameReducer(shown, flip(shown, at(0, 1), 1100))).toBe(shown);

    /* any other card can be turned meanwhile */
    const elsewhere = gameReducer(shown, flip(shown, 0, 1100));
    expect(elsewhere.picked).toEqual([state.cards[0].id]);
    expect(elsewhere.spells!.reveal).toBe(shown.spells!.reveal);

    const { state: back, events } = play(shown, [
      { type: "endReveal", now: 1000 + GLIMPSE_MS[0] },
    ]);
    expect(back.spells!.reveal).toBeNull();
    expect(events).toEqual([
      { type: "conceal", positions: shownPositions(shown) },
    ]);
    expect(gameReducer(back, flip(back, middle, 3000)).picked).toEqual([
      state.cards[middle].id,
    ]);
    expect(gameReducer(back, { type: "endReveal", now: 9 })).toBe(back);
  });

  it("is told with what it shows", () => {
    const state = deal();
    const { events } = play(state, [cast(state, "glimpse", 1, middle)]);
    expect(events).toEqual([
      {
        type: "cast",
        spell: "glimpse",
        tier: 1,
        player: 0,
        target: middle,
        positions: cellsAround(middle, rows, cols, "plus"),
        found: [],
      },
    ]);
  });
});

describe("the clock", () => {
  it("starts with a spell that is cast before the first card", () => {
    const state = deal();
    expect(state.startedAt).toBeNull();
    const after = gameReducer(
      state,
      cast(state, "glimpse", 1, 0, { now: 500 })
    );
    expect(after.startedAt).toBe(500);
    /* and the first card does not start it again */
    expect(gameReducer(after, flip(after, 40, 9000)).startedAt).toBe(500);
  });

  it("holds what a spell shows while the page is hidden", () => {
    let state = rich(deal());
    state = gameReducer(state, flip(state, 0, 0));
    state = gameReducer(state, cast(state, "echo", 3, 5, { now: 1000 }));
    state = gameReducer(state, cast(state, "glimpse", 1, 20, { now: 1000 }));
    const until = state.spells!.reveal!.until;

    state = gameReducer(state, { type: "pause", now: 1400 });
    expect(state.spells!.heldAt).toBe(1400);
    expect(gameReducer(state, { type: "pause", now: 1900 })).toBe(state);
    state = gameReducer(state, { type: "resume", now: 5400 });
    expect(state.spells).toMatchObject({ heldAt: null });
    expect(state.spells!.reveal!.until).toBe(until + 4000);
    expect(state.spells!.echo!.until).toBe(1000 + ECHO_MS + 4000);
    expect(state.startedAt).toBe(4000);
  });
});

describe("Ward", () => {
  const missTwice = (state: IGameState, now = 2000, skip: number[] = []) => {
    const a = state.cards.findIndex(
      (card, i) =>
        !card.matched && !state.picked.includes(card.id) && !skip.includes(i)
    );
    const b = strangerTo(state, a, [a, ...skip]);
    return { a, b, ...play(state, [flip(state, a, now), flip(state, b, now)]) };
  };

  it("forgives one miss: no miss counted and the streak holds", () => {
    let state = rich(deal());
    for (const position of [0, twinOf(state, 0)]) {
      state = gameReducer(state, flip(state, position));
    }
    state = gameReducer(rich(state), cast(state, "ward", 1));
    expect(state.spells!.wards).toEqual([1]);
    expect(state.spells!.mana[0]).toBe(MANA.max - costOf("ward"));

    const missed = missTwice(state);
    expect(missed.state).toMatchObject({ misses: 0, streak: 1, turns: 2 });
    expect(missed.state.picked).toHaveLength(2);
    expect(missed.state.spells).toMatchObject({
      wards: [0],
      forgiven: 1,
      forgiving: true,
      marks: {},
    });
    /* no mana for a miss that did not count */
    expect(missed.state.spells!.mana[0]).toBe(MANA.max - costOf("ward"));
    expect(missed.events.map(({ type }) => type)).toEqual([
      "flip",
      "flip",
      "forgiven",
    ]);
    expect(missed.events[2]).toEqual({
      type: "forgiven",
      positions: [missed.a, missed.b],
      player: 0,
      left: 0,
    });

    /* the next one counts again */
    const hidden = gameReducer(missed.state, { type: "hideMismatch" });
    expect(hidden.spells!.forgiving).toBe(false);
    const again = missTwice(hidden);
    expect(again.state).toMatchObject({ misses: 1, streak: 0, turns: 3 });
    expect(again.events.map(({ type }) => type)).toContain("miss");
  });

  it("forgives two from the second tier on", () => {
    for (const tier of [2, 3]) {
      let state = deal();
      state = gameReducer(rich(state), cast(state, "ward", tier));
      expect(state.spells!.wards).toEqual([2]);
      state = gameReducer(missTwice(state).state, { type: "hideMismatch" });
      state = gameReducer(missTwice(state).state, { type: "hideMismatch" });
      expect(state).toMatchObject({ misses: 0, turns: 2 });
      expect(state.spells).toMatchObject({ wards: [0], forgiven: 2 });
      state = missTwice(state).state;
      expect(state.misses).toBe(1);
    }
  });

  it("marks the cards of a forgiven miss at the third tier", () => {
    let state = deal();
    state = gameReducer(rich(state), cast(state, "ward", 3));
    const first = missTwice(state);
    state = gameReducer(first.state, { type: "hideMismatch" });
    const second = missTwice(state, 3000, [first.a, first.b]);
    state = gameReducer(second.state, { type: "hideMismatch" });

    const id = (position: number) => state.cards[position].id;
    expect(state.spells!.marks).toEqual({
      [id(first.a)]: 1,
      [id(first.b)]: 1,
      [id(second.a)]: 2,
      [id(second.b)]: 2,
    });

    /* finding one of the two takes the mark off both */
    for (const position of [first.b, twinOf(state, first.b)]) {
      state = gameReducer(state, flip(state, position, 4000));
    }
    expect(Object.values(state.spells!.marks)).toEqual([2, 2]);
    /* and so does a bolt of lightning */
    state = gameReducer(
      rich(state),
      cast(state, "chain", 1, twinOf(state, second.a))
    );
    expect(state.spells!.marks).toEqual({});
  });

  it("leaves no marks below the third tier", () => {
    let state = deal();
    state = gameReducer(rich(state), cast(state, "ward", 2));
    expect(missTwice(state).state.spells!.marks).toEqual({});
  });

  it("keeps the turn of the one who cast it", () => {
    let state = rich(deal("mega", 3));
    state = gameReducer(
      state,
      cast(state, "ward", 1, undefined, { player: 0 })
    );
    const first = play(missTwice(state).state, [{ type: "hideMismatch" }]);
    expect(first.state.current).toBe(0);
    expect(first.events.map(({ type }) => type)).toEqual(["hide"]);
    expect(first.state.spells!.wards).toEqual([0, 0, 0]);

    /* the ward is used up: the next miss passes the turn */
    const second = play(missTwice(first.state).state, [
      { type: "hideMismatch" },
    ]);
    expect(second.state.current).toBe(1);
    /* and it never was the ward of the next seat */
    const third = play(missTwice(second.state).state, [
      { type: "hideMismatch" },
    ]);
    expect(third.state.current).toBe(2);
    expect(third.state.misses).toBe(2);
  });

  it("lets a third card hide a forgiven miss in a game played alone", () => {
    let state = deal();
    state = gameReducer(rich(state), cast(state, "ward", 1));
    const missed = missTwice(state);
    const third = strangerTo(missed.state, missed.a, [missed.a, missed.b]);
    const next = gameReducer(missed.state, flip(missed.state, third, 3000));
    expect(next.picked).toEqual([state.cards[third].id]);
    expect(next.spells!.forgiving).toBe(false);
  });
});

describe("Echo", () => {
  const { rows, cols } = getDifficulty("mega");
  const lit = (state: IGameState) =>
    state.spells!.echo!.ids.map((id) =>
      state.cards.findIndex((card) => card.id === id)
    );

  it("lights the row or the column of the twin at the first tier", () => {
    const state = rich(deal());
    const target = 0;
    const twin = twinOf(state, target);

    const row = gameReducer(
      state,
      cast(state, "echo", 1, target, { roll: 0.2 })
    );
    expect(row.spells!.echo).toMatchObject({
      target: state.cards[target].id,
      shape: "row",
      line: Math.floor(twin / cols),
      until: 1000 + ECHO_MS,
    });
    expect(lit(row)).toContain(twin);
    lit(row).forEach((i) =>
      expect(Math.floor(i / cols)).toBe(Math.floor(twin / cols))
    );

    const column = gameReducer(
      state,
      cast(state, "echo", 1, target, { roll: 0.7 })
    );
    expect(column.spells!.echo).toMatchObject({
      shape: "column",
      line: twin % cols,
    });
    expect(lit(column)).toContain(twin);
    lit(column).forEach((i) => expect(i % cols).toBe(twin % cols));
    expect(lit(column).length).toBeGreaterThanOrEqual(rows - 1);

    /* the card itself stays face down, and nothing is picked or shown */
    for (const after of [row, column]) {
      expect(after.picked).toEqual([]);
      expect(after.spells!.reveal).toBeNull();
      expect(lit(after)).not.toContain(target);
      expect(after.spells!.mana[0]).toBe(MANA.max - costOf("echo"));
    }
  });

  it("lights a block of four with the twin somewhere in it at the second", () => {
    const state = rich(deal());
    const blocks = new Set<string>();
    for (let target = 0; target < state.cards.length; target++) {
      const twin = twinOf(state, target);
      for (const roll of [0, 0.3, 0.6, 0.9]) {
        const after = gameReducer(
          state,
          cast(state, "echo", 2, target, { roll })
        );
        const cells = lit(after);
        expect(after.spells!.echo).toMatchObject({ shape: "block", line: -1 });
        expect(cells).toContain(twin);
        expect(cells.length).toBeGreaterThanOrEqual(3);
        expect(cells.length).toBeLessThanOrEqual(4);
        if (target === 20) blocks.add(cells.join());
      }
    }
    /* the twin is not always in the same corner */
    expect(blocks.size).toBeGreaterThan(1);

    const block = blockWith(0, rows, cols, 0.99);
    expect(block).toEqual([0, 1, cols, cols + 1]);
    expect(blockWith(rows * cols - 1, rows, cols, 0)).toContain(
      rows * cols - 1
    );
  });

  it("lights the twin itself at the third", () => {
    const state = rich(deal());
    const after = gameReducer(state, cast(state, "echo", 3, 7));
    expect(lit(after)).toEqual([twinOf(state, 7)]);
    expect(after.spells!.echo).toMatchObject({ shape: "twin" });
  });

  it("goes dark when the turn is over or its time is up", () => {
    const state = rich(deal());
    const echo = gameReducer(state, cast(state, "echo", 3, 7));

    const first = gameReducer(echo, flip(echo, 7, 2000));
    expect(first.spells!.echo).toBe(echo.spells!.echo);
    const found = gameReducer(first, flip(first, twinOf(state, 7), 2500));
    expect(found.spells!.echo).toBeNull();
    expect(found.cards[7].matched).toBe(true);

    const missed = gameReducer(first, flip(first, strangerTo(state, 7), 2500));
    expect(missed.spells!.echo).toBeNull();

    const late = gameReducer(echo, { type: "endEcho" });
    expect(late.spells!.echo).toBeNull();
    expect(gameReducer(late, { type: "endEcho" })).toBe(late);
  });
});

describe("Chain Lightning", () => {
  const { rows, cols } = getDifficulty("mega");

  it("finds the pair for the caster without a turn", () => {
    let state = deal("mega", 2);
    for (const position of [0, twinOf(state, 0)]) {
      state = gameReducer(state, flip(state, position));
    }
    state = rich(state);
    const target = state.cards.findIndex((card) => !card.matched);
    const twin = twinOf(state, target);
    const { state: after, events } = play(state, [
      cast(state, "chain", 1, target, { player: 0 }),
    ]);

    expect(after.cards[target].matched).toBe(true);
    expect(after.cards[twin].matched).toBe(true);
    expect(after.scores).toEqual([2, 0]);
    expect(after.owners).toMatchObject({
      [state.cards[target].id]: 0,
      [state.cards[twin].id]: 0,
    });
    /* no turn, the streak as it was, and no mana for it */
    expect(after).toMatchObject({
      turns: 1,
      streak: 1,
      bestStreak: 1,
      misses: 0,
    });
    expect(after.playerTurns).toEqual([1, 0]);
    expect(after.spells!.mana).toEqual([MANA.max - costOf("chain"), MANA.max]);
    expect(after.spells!.reveal).toBeNull();
    expect(after.current).toBe(0);

    expect(events).toEqual([
      {
        type: "cast",
        spell: "chain",
        tier: 1,
        player: 0,
        target,
        positions: [],
        found: [[target, twin]],
      },
      {
        type: "match",
        positions: [target, twin],
        streak: 1,
        player: 0,
        spell: "chain",
      },
    ]);
  });

  it("takes an open twin with it", () => {
    let state = rich(deal());
    const twin = twinOf(state, 9);
    state = gameReducer(state, flip(state, twin));
    const after = gameReducer(state, cast(state, "chain", 1, 9));
    expect(after.picked).toEqual([]);
    expect(after.cards[twin].matched).toBe(true);
    expect(after.turns).toBe(0);
  });

  it("shows what lies around the twin from the second tier on", () => {
    const state = rich(deal());
    const target = 0;
    const twin = twinOf(state, target);
    for (const tier of [2, 3]) {
      const after = gameReducer(state, cast(state, "chain", tier, target));
      const found = after.cards.flatMap((card, i) => (card.matched ? [i] : []));
      expect(shownPositions(after)).toEqual(
        cellsAround(twin, rows, cols, "square").filter(
          (i) => !found.includes(i)
        )
      );
      expect(after.spells!.reveal).toMatchObject({
        spell: "chain",
        until: 1000 + CHAIN_SHOW_MS,
      });
    }
  });

  it("jumps on to a second pair at the third tier, by the roll", () => {
    const state = rich(deal());
    const target = 0;
    const second = new Set<string>();
    for (const roll of [0, 0.25, 0.5, 0.75, 0.999]) {
      const { state: after, events } = play(state, [
        cast(state, "chain", 3, target, { roll }),
      ]);
      const found = after.cards.flatMap((card, i) => (card.matched ? [i] : []));
      expect(found).toHaveLength(4);
      expect(after.scores).toEqual([2]);
      expect(after.turns).toBe(0);

      const matches = events.filter(({ type }) => type === "match");
      expect(matches).toHaveLength(2);
      const other = found.filter(
        (i) => i !== target && i !== twinOf(state, target)
      );
      expect(state.cards[other[0]].src).toBe(state.cards[other[1]].src);
      second.add(other.join());

      /* the same roll strikes the same pair */
      expect(
        gameReducer(state, cast(state, "chain", 3, target, { roll }))
      ).toEqual(after);
    }
    expect(second.size).toBeGreaterThan(2);
  });

  it("can finish the game", () => {
    let state = deal();
    const pairs = Array.from(new Set(state.cards.map(({ src }) => src)));
    /* all but the last two pairs are turned */
    pairs.slice(0, -2).forEach((src) =>
      state.cards.forEach((card, i) => {
        if (card.src === src) state = gameReducer(state, flip(state, i, 100));
      })
    );
    expect(state.finishedAt).toBeNull();
    const target = state.cards.findIndex((card) => !card.matched);

    const one = gameReducer(
      rich(state),
      cast(state, "chain", 1, target, { now: 7000 })
    );
    expect(one.finishedAt).toBeNull();

    const { state: done, events } = play(rich(state), [
      cast(state, "chain", 3, target, { now: 7000, roll: 0.5 }),
    ]);
    expect(done.cards.every((card) => card.matched)).toBe(true);
    expect(done.finishedAt).toBe(7000);
    expect(done.spells!.reveal).toBeNull();
    expect(done.scores).toEqual([pairs.length]);
    expect(events[events.length - 1]).toEqual({
      type: "win",
      turns: pairs.length - 2,
      timeMs: 6900,
    });
    expect(refusal(rich(done), "nova")).toBe("over");
  });
});

describe("Supernova", () => {
  it("shows every card that is not found, longer with every tier", () => {
    let state = deal();
    for (const position of [0, twinOf(state, 0)]) {
      state = gameReducer(state, flip(state, position, 100));
    }
    const open = state.cards.findIndex((card) => !card.matched);
    state = rich(gameReducer(state, flip(state, open, 200)));

    for (const tier of [1, 2, 3] as const) {
      const { state: after, events } = play(state, [cast(state, "nova", tier)]);
      expect(after.spells!.reveal).toMatchObject({
        spell: "nova",
        until: 1000 + NOVA_MS[tier - 1],
        frozen: tier === 3,
      });
      expect(shownPositions(after)).toHaveLength(state.cards.length - 3);
      expect(shownPositions(after)).not.toContain(open);
      expect(after.spells!.mana[0]).toBe(MANA.max - costOf("nova"));
      expect(events[0]).toMatchObject({ type: "cast", spell: "nova", tier });
      /* no card can be turned while they all show */
      const hidden = shownPositions(after)[5];
      expect(gameReducer(after, flip(after, hidden, 1200))).toBe(after);
    }
    expect(NOVA_MS[0]).toBeLessThan(NOVA_MS[1]);
    expect(NOVA_MS[1]).toBeLessThan(NOVA_MS[2]);
  });

  const timeAfter = (tier: number) => {
    let state = deal();
    state = rich(gameReducer(state, flip(state, 0, 0)));
    state = gameReducer(
      state,
      cast(state, "nova", tier, undefined, { now: 1000 })
    );
    const shown = state;
    state = gameReducer(state, {
      type: "endReveal",
      now: 1000 + NOVA_MS[tier - 1],
    });
    return { shown, state };
  };

  it("counts the flash on the clock below the third tier", () => {
    const { shown, state } = timeAfter(2);
    expect(shown.pausedAt).toBeNull();
    expect(state.startedAt).toBe(0);
  });

  it("stops the clock for the flash at the third tier", () => {
    const { shown, state } = timeAfter(3);
    expect(shown.pausedAt).toBe(1000);
    /* the page coming back does not start a clock that a spell holds */
    expect(gameReducer(shown, { type: "resume", now: 1500 })).toBe(shown);
    expect(state.pausedAt).toBeNull();
    expect(state.startedAt).toBe(NOVA_MS[2]);
    expect(state.spells!.reveal).toBeNull();
  });
});

describe("spells and the reducer", () => {
  /* a long game of random cards and spells, from a seed */
  const wander = (seed: string, players: number) => {
    const random = seededRandom(seed);
    let state = deal("mega", players, seed);
    const states = [state];
    let now = 1000;

    for (let step = 0; step < 600 && state.finishedAt === null; step++) {
      now += Math.floor(random() * 700);
      const roll = random();
      const position = Math.floor(random() * state.cards.length);
      const spell = SPELLS[Math.floor(random() * SPELLS.length)];
      const action: GameAction =
        roll < 0.55
          ? flip(state, position, now)
          : roll < 0.7
            ? { type: "hideMismatch" }
            : roll < 0.78
              ? { type: "endReveal", now }
              : roll < 0.8
                ? { type: "endEcho" }
                : roll < 0.83
                  ? { type: "pause", now }
                  : roll < 0.86
                    ? { type: "resume", now }
                    : cast(
                        state,
                        spell.id,
                        1 + Math.floor(random() * 3),
                        spell.target === "card" ? position : undefined,
                        { now, roll: random() }
                      );
      state = gameReducer(freeze(state), action);
      states.push(state);
    }
    return states;
  };

  it("gives the same game for the same actions and changes nothing it was given", () => {
    for (const seed of ["one", "two", "three"]) {
      const a = wander(seed, 1);
      const b = wander(seed, 1);
      expect(a).toEqual(b);
      expect(a.length).toBeGreaterThan(50);
      const cast = a.filter((state) => state.spells!.count > 0);
      expect(cast.length).toBeGreaterThan(0);
    }
  });

  it("keeps the books straight whatever is played", () => {
    for (const players of [1, 2, 4]) {
      for (const seed of ["a", "b", "c", "d"]) {
        for (const state of wander(`${seed}-${players}`, players)) {
          const spells = state.spells!;
          const found = state.cards.filter((card) => card.matched);
          expect(state.scores.reduce((sum, n) => sum + n, 0)).toBe(
            found.length / 2
          );
          expect(Object.keys(state.owners).sort()).toEqual(
            found.map(({ id }) => id).sort()
          );
          spells.mana.forEach((mana) => {
            expect(mana).toBeGreaterThanOrEqual(0);
            expect(mana).toBeLessThanOrEqual(MANA.max);
          });
          /* a shown or marked card is never a found one, a picked one not shown */
          const hidden = (id: string) =>
            !found.some((card) => card.id === id) && !state.picked.includes(id);
          expect(
            (spells.reveal?.ids ?? []).filter((id) => !hidden(id))
          ).toEqual([]);
          expect(
            Object.keys(spells.marks).filter((id) =>
              found.some((card) => card.id === id)
            )
          ).toEqual([]);
          expect(
            Object.values(spells.casts).reduce((sum, n) => sum + n, 0)
          ).toBe(spells.count);
          expect(state.picked.length).toBeLessThanOrEqual(2);
        }
      }
    }
  });

  it("survives the trip to another tab as JSON", () => {
    const states = wander("wire", 3);
    const actions: GameAction[] = [];
    let state = states[Math.floor(states.length / 2)];
    const copy = JSON.parse(JSON.stringify(state)) as IGameState;
    expect(copy).toEqual(state);

    const target = state.cards.findIndex(
      (card) => !card.matched && !state.picked.includes(card.id)
    );
    actions.push(
      { type: "hideMismatch" },
      { type: "endReveal", now: 900000 },
      cast(state, "nova", 3, undefined, { now: 900100, player: state.current }),
      { type: "endReveal", now: 904000 },
      flip(state, target, 905000)
    );
    let other = copy;
    for (const action of actions) {
      state = gameReducer(rich(state), action);
      other = gameReducer(rich(other), JSON.parse(JSON.stringify(action)));
    }
    expect(other).toEqual(state);
  });
});
