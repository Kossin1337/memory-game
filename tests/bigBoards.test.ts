import { describe, expect, it } from "vitest";

import { DIFFICULTIES, getDifficulty } from "../src/game/config";
import { dealBoard, seededRandom } from "../src/game/deck";
import { eventsBetween } from "../src/game/events";
import { gameReducer, initialGameState } from "../src/game/gameReducer";
import {
  TOUCH_CARD_SIZE,
  fitBoard,
} from "../src/app/components/game/grid/fitBoard";
import {
  SOUND_NAMES,
  SoundEvent,
  hapticFor,
  soundsFor,
} from "../src/app/sound/cues";
import { SOUNDS } from "../src/app/sound/recipes";
import { MANA, SPELLS } from "../src/game/spells";

const BIG = DIFFICULTIES.filter(({ spells }) => spells);

/* how far the board sticks out of its area, both ways */
const overflow = (
  width: number,
  height: number,
  rows: number,
  cols: number,
  touch = 0
) => {
  const fit = fitBoard(width, height, rows, cols, touch);
  const across = fit.transposed ? rows : cols;
  const down = fit.transposed ? cols : rows;
  const span = (count: number) => count * fit.size + (count - 1) * fit.gap;
  return { fit, x: span(across) - width, y: span(down) - height };
};

describe("the boards with spells", () => {
  it("are the three biggest, each with more cards than the last", () => {
    expect(BIG.map(({ id }) => id)).toEqual(["mega", "giga", "titan"]);
    expect(BIG.map(({ rows, cols }) => rows * cols)).toEqual([56, 72, 90]);
    expect(getDifficulty("ultra").spells).toBeFalsy();
  });

  it("fit whole on a desktop or a tablet, also at 1280 x 720", () => {
    /* the board areas the layout leaves on those screens */
    const areas = [
      [936, 453],
      [1172, 565],
      [744, 640],
      [1640, 760],
    ];
    areas.forEach(([width, height]) =>
      BIG.forEach(({ rows, cols }) => {
        /* a mouse: never a scroll, whatever the size */
        const mouse = overflow(width, height, rows, cols);
        expect(mouse.fit.scroll).toBeNull();
        expect(mouse.x).toBeLessThanOrEqual(0.5);
        expect(mouse.y).toBeLessThanOrEqual(0.5);
        /* a finger on a screen this large: the same board */
        expect(fitBoard(width, height, rows, cols, TOUCH_CARD_SIZE)).toEqual(
          mouse.fit
        );
        expect(mouse.fit.size).toBeGreaterThanOrEqual(TOUCH_CARD_SIZE);
      })
    );
  });

  it("keep the fit of the classic boards as it was", () => {
    DIFFICULTIES.filter(({ spells }) => !spells).forEach(({ rows, cols }) => {
      [
        [296, 420],
        [348, 256],
        [366, 600],
        [744, 700],
        [1172, 565],
      ].forEach(([width, height]) => {
        const fit = fitBoard(width, height, rows, cols);
        expect(fit.scroll).toBeNull();
        const { x, y } = overflow(width, height, rows, cols);
        expect(Math.max(x, y)).toBeLessThanOrEqual(0.5);
      });
    });
  });

  it("scroll one way under a finger instead of shrinking the cards", () => {
    /* giga on a phone held upright: 8 across fit, 9 rows do not */
    const { fit, x, y } = overflow(366, 330, 8, 9, TOUCH_CARD_SIZE);
    expect(fit.size).toBe(TOUCH_CARD_SIZE);
    expect(fit.scroll).not.toBeNull();
    expect(fit.scroll === "y" ? x : y).toBeLessThanOrEqual(0);
    expect(fit.scroll === "y" ? y : x).toBeGreaterThan(0);
  });

  it("do not scroll for the sake of a few pixels", () => {
    /* titan on a phone: 38px cards fit, that is close enough to 40 */
    const { fit } = overflow(366, 560, 9, 10, TOUCH_CARD_SIZE);
    expect(fit.scroll).toBeNull();
    expect(fit.size).toBeGreaterThanOrEqual(TOUCH_CARD_SIZE - 3);
    expect(fit.transposed).toBe(true);
  });

  it("turn the way that has to scroll the least", () => {
    /* a short wide area: ten across, and down it scrolls */
    const wide = fitBoard(460, 256, 9, 10, TOUCH_CARD_SIZE);
    expect(wide).toMatchObject({ transposed: false, scroll: "y", size: 40 });
    /* a tall narrow one: turned, and it scrolls down as well */
    const tall = fitBoard(400, 300, 9, 10, TOUCH_CARD_SIZE);
    expect(tall).toMatchObject({ transposed: true, scroll: "y", size: 40 });
  });

  it("fill one side on a screen too small for touch cards both ways", () => {
    /* titan in the 296px of the smallest phone: nine rows fill the height */
    const { fit, x, y } = overflow(296, 372, 9, 10, TOUCH_CARD_SIZE);
    expect(fit.scroll).toBe("x");
    expect(fit.size).toBeGreaterThan(36);
    expect(fit.size).toBeLessThan(TOUCH_CARD_SIZE);
    expect(y).toBeLessThanOrEqual(0.5);
    expect(x).toBeGreaterThan(0);
  });

  it("scroll both ways only where one way would make the cards too small", () => {
    /* titan under the scoreboard of four players on the smallest phone */
    const { fit, x, y } = overflow(296, 250, 9, 10, TOUCH_CARD_SIZE);
    expect(fit).toMatchObject({ scroll: "both", size: 36 });
    expect(x).toBeGreaterThan(0);
    expect(y).toBeGreaterThan(0);
  });

  it("never make cards a finger can not hit", () => {
    for (let width = 280; width <= 1400; width += 37) {
      for (let height = 240; height <= 1000; height += 41) {
        BIG.forEach(({ rows, cols }) => {
          const { fit, x, y } = overflow(
            width,
            height,
            rows,
            cols,
            TOUCH_CARD_SIZE
          );
          const where = `${rows}x${cols} in ${width}x${height}`;
          if (fit.scroll === null) {
            expect(Math.max(x, y), where).toBeLessThanOrEqual(0.5);
            expect(fit.size, where).toBeGreaterThanOrEqual(TOUCH_CARD_SIZE - 3);
          } else if (fit.scroll === "both") {
            expect(Math.min(x, y), where).toBeGreaterThan(0);
            expect(fit.size, where).toBe(36);
          } else {
            const [along, across] = fit.scroll === "x" ? [x, y] : [y, x];
            expect(along, where).toBeGreaterThan(0);
            expect(across, where).toBeLessThanOrEqual(0.5);
            expect(fit.size, where).toBeLessThanOrEqual(TOUCH_CARD_SIZE);
          }
          expect(fit.size, where).toBeGreaterThanOrEqual(34);
        });
      }
    }
  });
});

describe("what a spell sounds and feels like", () => {
  const cast = (spell: (typeof SPELLS)[number]["id"], tier: 1 | 2 | 3 = 1) =>
    ({
      type: "cast",
      spell,
      tier,
      player: 0,
      positions: [],
      found: [],
    }) satisfies SoundEvent;

  it("has a sound of its own for every spell, with its tier", () => {
    SPELLS.forEach(({ id }) => {
      expect(SOUND_NAMES).toContain(id);
      expect(soundsFor(cast(id, 3))).toEqual([
        { sound: id, options: { tier: 3 } },
      ]);
      expect(hapticFor(cast(id))).toEqual([24]);
    });
    ["forgive", "nomana", "mana", "evolve"].forEach((name) =>
      expect(Object.keys(SOUNDS)).toContain(name)
    );
  });

  it("does not ring the match for a pair that a spell found", () => {
    expect(
      soundsFor({ type: "match", positions: [0, 1], streak: 3, spell: "chain" })
    ).toEqual([]);
    expect(
      soundsFor({ type: "match", positions: [0, 1], streak: 3 })
    ).toHaveLength(1);
  });

  it("is softer for a forgiven miss than for a miss", () => {
    const forgiven: SoundEvent = {
      type: "forgiven",
      positions: [0, 1],
      player: 0,
      left: 0,
    };
    expect(soundsFor(forgiven).map(({ sound }) => sound)).toEqual(["forgive"]);
    expect(hapticFor(forgiven)).toEqual([10, 40, 10]);
  });

  it("lets mana be heard when a pair fills it, not for a miss", () => {
    const filled = soundsFor({
      type: "mana",
      player: 0,
      mana: MANA.max,
      gained: MANA.match,
    });
    expect(filled).toMatchObject([{ sound: "mana", options: { fill: 1 } }]);
    expect(
      soundsFor({ type: "mana", player: 0, mana: 32, gained: MANA.miss })
    ).toEqual([]);
  });

  it("tells a cast, its mana and the cards turning back as events", () => {
    const dealt = gameReducer(initialGameState, {
      type: "start",
      difficultyId: "mega",
      deckId: "ghosts",
      cards: dealBoard("mega", "ghosts", seededRandom("seed")),
      seed: "seed",
    });
    const target = dealt.cards[27].id;
    const shown = gameReducer(dealt, {
      type: "cast",
      spell: "glimpse",
      tier: 1,
      target,
      now: 1000,
      roll: 0.5,
    });
    const events = eventsBetween(dealt, shown);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "cast",
        spell: "glimpse",
        tier: 1,
        target: 27,
      })
    );
    expect(events.some(({ type }) => type === "flip")).toBe(false);

    const hidden = gameReducer(shown, { type: "endReveal", now: 3000 });
    expect(eventsBetween(shown, hidden)).toEqual([
      { type: "conceal", positions: expect.arrayContaining([27]) },
    ]);

    /* a pair: mana for the seat, told after the match */
    const pair = hidden.cards.filter(({ src }) => src === hidden.cards[0].src);
    const one = gameReducer(hidden, {
      type: "flip",
      id: pair[0].id,
      now: 4000,
    });
    const two = gameReducer(one, { type: "flip", id: pair[1].id, now: 5000 });
    const told = eventsBetween(one, two).map(({ type }) => type);
    expect(told).toContain("match");
    expect(told.indexOf("mana")).toBeGreaterThan(told.indexOf("match"));
  });
});
