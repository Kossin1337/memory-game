import { describe, expect, it } from "vitest";

import {
  MAX_TILT,
  REACH,
  contains,
  createArc,
  createBolt,
  createFork,
  nearestOnRect,
  pointOnOutline,
  stepSprings,
  tiltFor,
  unrest,
} from "../src/app/components/game/grid/lightning";
import { createCards } from "../src/game/deck";
import { gameReducer, initialGameState } from "../src/game/gameReducer";
import { getDeck } from "../src/game/config";
import { parsePreferences, resolveMode } from "../src/game/preferences";

/* the same numbers on every run */
const seeded =
  (seed = 1) =>
  () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

const card = { x: 100, y: 100, w: 80, h: 80 };

describe("tilt", () => {
  it("is flat under the cursor and out of reach", () => {
    expect(tiltFor(0, 0, 80)).toMatchObject({ x: 0, y: 0, glow: 1 });
    expect(tiltFor(80 * REACH, 0, 80)).toEqual({ x: 0, y: 0, glow: 0 });
    expect(tiltFor(500, 500, 80)).toEqual({ x: 0, y: 0, glow: 0 });
  });

  it("turns the card's face to the cursor", () => {
    /* cursor to the right: rotateY is positive, to the left: negative */
    expect(tiltFor(30, 0, 80).y).toBeGreaterThan(0);
    expect(tiltFor(-30, 0, 80).y).toBeLessThan(0);
    /* cursor below: rotateX is negative */
    expect(tiltFor(0, 30, 80).x).toBeLessThan(0);
    expect(tiltFor(0, -30, 80).x).toBeGreaterThan(0);
  });

  it("never leans further than the maximum and fades with distance", () => {
    for (let dx = -200; dx <= 200; dx += 7) {
      for (let dy = -200; dy <= 200; dy += 7) {
        const { x, y } = tiltFor(dx, dy, 80);
        expect(Math.hypot(x, y)).toBeLessThanOrEqual(MAX_TILT + 1e-9);
      }
    }
    expect(tiltFor(60, 0, 80).glow).toBeGreaterThan(tiltFor(120, 0, 80).glow);
    expect(tiltFor(70, 0, 80).y).toBeGreaterThan(tiltFor(130, 0, 80).y);
  });
});

describe("lightning", () => {
  it("draws a bolt from one point to the other", () => {
    const from = { x: 10, y: 20 };
    const to = { x: 210, y: 60 };
    const bolt = createBolt(from, to, seeded());

    expect(bolt[0]).toEqual(from);
    expect(bolt[bolt.length - 1]).toEqual(to);
    expect(bolt.length).toBeGreaterThan(8);
    /* jagged, but it stays close to the straight line */
    bolt.forEach(({ x, y }) => {
      expect(x).toBeGreaterThan(-80);
      expect(x).toBeLessThan(300);
      expect(Math.abs(y - 40)).toBeLessThan(110);
    });
    expect(createBolt(from, to, seeded())).toEqual(bolt);
  });

  it("copes with a bolt of no length", () => {
    const point = { x: 5, y: 5 };
    expect(createBolt(point, point)).toEqual([point, point]);
  });

  it("walks around the outline of a card", () => {
    expect(pointOnOutline(card, 0)).toEqual({ x: 100, y: 100 });
    expect(pointOnOutline(card, 0.25)).toEqual({ x: 180, y: 100 });
    expect(pointOnOutline(card, 0.5)).toEqual({ x: 180, y: 180 });
    expect(pointOnOutline(card, 0.75)).toEqual({ x: 100, y: 180 });
    expect(pointOnOutline(card, 1.25)).toEqual(pointOnOutline(card, 0.25));
  });

  it("keeps an arc on the outline, give or take its jitter", () => {
    createArc(card, 0.9, 0.4, seeded(7), 3).forEach((point) => {
      const edge = nearestOnRect(card, point);
      const outside = Math.hypot(point.x - edge.x, point.y - edge.y);
      const inside = Math.min(
        point.x - card.x,
        card.x + card.w - point.x,
        point.y - card.y,
        card.y + card.h - point.y
      );
      expect(contains(card, point) ? inside : outside).toBeLessThan(5);
    });
  });

  it("finds the closest point of a card", () => {
    expect(nearestOnRect(card, { x: 0, y: 140 })).toEqual({ x: 100, y: 140 });
    expect(nearestOnRect(card, { x: 300, y: 300 })).toEqual({ x: 180, y: 180 });
  });
});

describe("wild effects", () => {
  it("lets the tilt lean further when asked", () => {
    const calm = tiltFor(44, 0, 80);
    const wild = tiltFor(44, 0, 80, 28);
    expect(wild.y).toBeCloseTo((calm.y / MAX_TILT) * 28);
    expect(wild.glow).toBe(calm.glow);
  });

  it("forks a bolt from somewhere in its middle", () => {
    const bolt = createBolt({ x: 0, y: 0 }, { x: 200, y: 0 }, seeded());
    const fork = createFork(bolt, seeded(3));

    expect(bolt.slice(1, -1)).toContainEqual(fork[0]);
    /* shorter than the bolt, and it ends away from it */
    const end = fork[fork.length - 1];
    expect(Math.hypot(end.x - fork[0].x, end.y - fork[0].y)).toBeLessThan(160);
    expect(Math.abs(end.y - fork[0].y)).toBeGreaterThan(5);
    expect(createFork([bolt[0], bolt[1]])).toEqual([]);
  });

  /* 60 frames a second */
  const play = (stiffness: number, damping: number, kick: number) => {
    const value = [0];
    const velocity = [kick];
    const target = [0];
    let furthest = 0;
    let crossings = 0;

    for (let frame = 0; frame < 600; frame++) {
      const before = value[0];
      stepSprings(value, velocity, target, stiffness, damping, 1 / 60);
      furthest = Math.max(furthest, Math.abs(value[0]));
      if (before * value[0] < 0) crossings++;
    }
    return { furthest, crossings, rest: unrest(value, velocity, target) };
  };

  it("lets a wild card wobble and a calm one settle, and both come to rest", () => {
    const wild = play(170, 12, 300);
    const calm = play(260, 32, 300);

    expect(wild.crossings).toBeGreaterThan(2);
    expect(calm.crossings).toBeLessThan(2);
    expect(wild.furthest).toBeGreaterThan(calm.furthest);
    /* a hard kick never throws a card across the board */
    expect(wild.furthest).toBeLessThan(40);
    expect(wild.rest).toBeLessThan(0.05);
    expect(calm.rest).toBeLessThan(0.05);
  });

  it("moves springs towards their targets", () => {
    const value = [0, 10];
    const velocity = [0, 0];
    const target = [5, 10];
    expect(unrest(value, velocity, target)).toBe(5);

    stepSprings(value, velocity, target, 170, 12, 1 / 60);
    expect(value[0]).toBeGreaterThan(0);
    expect(value[1]).toBe(10);
  });
});

describe("streak", () => {
  const play = (order: (pairs: string[][]) => string[]) => {
    const cards = createCards(getDeck("ghosts").images, 6);
    const bySrc = new Map<string, string[]>();
    cards.forEach(({ id, src }) =>
      bySrc.set(src, [...(bySrc.get(src) ?? []), id])
    );

    let state = gameReducer(initialGameState, {
      type: "start",
      difficultyId: "easy",
      deckId: "ghosts",
      cards,
    });
    const streaks: number[] = [];
    order(Array.from(bySrc.values())).forEach((id, i) => {
      state = gameReducer(state, { type: "flip", id, now: i });
      if (i % 2) {
        streaks.push(state.streak);
        /* cards that did not match turn back before the next pick */
        state = gameReducer(state, { type: "hideMismatch" });
      }
    });
    return streaks;
  };

  it("counts matches in a row and starts again after a miss", () => {
    expect(
      play(([a, b, c, d, e]) => [
        ...a,
        ...b,
        /* a miss */
        c[0],
        d[0],
        ...c,
        ...d,
        ...e,
      ])
    ).toEqual([1, 2, 0, 1, 2, 3]);
  });

  it("starts at nothing in a new game", () => {
    expect(initialGameState.streak).toBe(0);
  });
});

describe("mode and effects preferences", () => {
  it("keeps old saved preferences working", () => {
    const old = { difficultyId: "hard", deckId: "ghosts", theme: "purple" };
    expect(parsePreferences(old)).toMatchObject({
      ...old,
      mode: "dark",
      effects: "wild",
    });
    /* effects used to be a switch */
    expect(parsePreferences({ effects: true }).effects).toBe("wild");
    expect(parsePreferences({ effects: false }).effects).toBe("off");
  });

  it("reads the new ones and ignores nonsense", () => {
    expect(
      parsePreferences({ theme: "neon-cyan", mode: "light", effects: "calm" })
    ).toMatchObject({ theme: "neon-cyan", mode: "light", effects: "calm" });
    expect(parsePreferences({ mode: "sepia", effects: "yes" })).toMatchObject({
      mode: "dark",
      effects: "wild",
    });
    expect(parsePreferences("broken").deckId).toBe("ghosts");
  });

  it("lets every new deck fill the largest board", () => {
    expect(
      parsePreferences({ difficultyId: "ultra", deckId: "monsters" }).deckId
    ).toBe("monsters");
    expect(
      parsePreferences({ difficultyId: "ultra", deckId: "neon" }).deckId
    ).toBe("neon");
  });

  it("follows the device only in auto mode", () => {
    expect(resolveMode("auto", true)).toBe("light");
    expect(resolveMode("auto", false)).toBe("dark");
    expect(resolveMode("dark", true)).toBe("dark");
    expect(resolveMode("light", false)).toBe("light");
  });
});
