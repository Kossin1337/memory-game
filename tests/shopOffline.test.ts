import { readFileSync, statSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

import { DECKS } from "../src/game/config";
import { DECK_PREVIEW } from "../src/game/shop";

const publicFile = (path: string) =>
  new URL(`../public${path}`, import.meta.url);

/* runs the worker with a stand-in for its global scope, as pwa.test.ts does */
const worker: {
  SHELL: string[];
  PREVIEW: number;
  played: (pathname: string) => string | undefined;
} = runInNewContext(
  `${readFileSync(publicFile("/sw.js"), "utf8")};({ SHELL, PREVIEW, played })`,
  {
    URL,
    self: { location: new URL("http://x/sw.js?v=1"), addEventListener() {} },
  }
);

describe("the shop offline", () => {
  it("shows as many cards of a deck as the worker keeps for it", () => {
    expect(worker.PREVIEW).toBe(DECK_PREVIEW);
    DECKS.forEach(({ images }) =>
      images
        .slice(0, DECK_PREVIEW)
        .forEach((src) => expect(worker.SHELL).toContain(src))
    );
  });

  it("does not take a look at a deck in the shop for playing it", () => {
    DECKS.forEach(({ id, images }) => {
      images
        .slice(0, DECK_PREVIEW)
        .forEach((src) => expect(worker.played(src)).toBeUndefined());
      images
        .slice(DECK_PREVIEW)
        .forEach((src) => expect(worker.played(src)).toBe(id));
    });
    expect(worker.played("/images/cover.png")).toBeUndefined();
  });

  it("keeps the first install small all the same", () => {
    const bytes = Array.from(new Set(worker.SHELL))
      .map((path) => statSync(publicFile(path)).size)
      .reduce((sum, size) => sum + size, 0);
    expect(bytes).toBeLessThan(1.5 * 1024 * 1024);
  });

  it("deals more cards than the pictures on any board", () => {
    /* so every game of a deck shows the worker a card that means playing */
    expect(DECK_PREVIEW).toBeLessThan(6);
  });
});
