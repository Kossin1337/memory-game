import { describe, expect, it } from "vitest";

import {
  MAX_TILT,
  REACH,
  contains,
  createArc,
  createBolt,
  nearestOnRect,
  pointOnOutline,
  tiltFor,
} from "../src/app/components/game/grid/lightning";
import { parsePreferences, resolveMode } from "../src/game/preferences";

/* the same numbers on every run */
const seeded = (seed = 1) => () => {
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

describe("mode and effects preferences", () => {
  it("keeps old saved preferences working", () => {
    const old = { difficultyId: "hard", deckId: "ghosts", theme: "purple" };
    expect(parsePreferences(old)).toEqual({
      ...old,
      mode: "dark",
      effects: true,
    });
  });

  it("reads the new ones and ignores nonsense", () => {
    expect(
      parsePreferences({ theme: "neon-cyan", mode: "light", effects: false })
    ).toMatchObject({ theme: "neon-cyan", mode: "light", effects: false });
    expect(parsePreferences({ mode: "sepia", effects: "yes" })).toMatchObject({
      mode: "dark",
      effects: true,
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
