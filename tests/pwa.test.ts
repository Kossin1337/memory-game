import { existsSync, readFileSync, statSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

import nextConfig from "../next.config.js";
import { CARD_BACK, DECKS, getDeck } from "../src/game/config";
import { defaultPreferences } from "../src/game/preferences";

const publicFile = (path: string) =>
  new URL(`../public${path}`, import.meta.url);

/* runs the worker with a stand-in for its global scope and reads its lists */
const worker: {
  SHELL: string[];
  DECKS: Record<string, string[]>;
  FIRST_DECK: string;
  CARD_BACK: string;
} = runInNewContext(
  `${readFileSync(publicFile("/sw.js"), "utf8")};({ SHELL, DECKS, FIRST_DECK, CARD_BACK })`,
  {
    URL,
    self: { location: new URL("http://x/sw.js?v=1"), addEventListener() {} },
  }
);

describe("offline files", () => {
  it("knows every card of every deck, to keep a deck that is played", () => {
    expect(Object.keys(worker.DECKS)).toEqual(DECKS.map(({ id }) => id));
    DECKS.forEach(({ id, images }) =>
      expect(worker.DECKS[id]).toEqual([...images])
    );
  });

  it("precaches the card back and the deck of a first game", () => {
    expect(worker.CARD_BACK).toBe(CARD_BACK);
    expect(worker.FIRST_DECK).toBe(defaultPreferences.deckId);
    const first = getDeck(defaultPreferences.deckId).images;
    [CARD_BACK, ...first].forEach((src) => expect(worker.SHELL).toContain(src));
  });

  it("precaches the picture each deck has in the deck list", () => {
    DECKS.forEach(({ images }) => expect(worker.SHELL).toContain(images[0]));
  });

  it("lists only files that exist, one missing file would stop the install", () => {
    [...worker.SHELL, ...Object.values(worker.DECKS).flat()].forEach((path) =>
      expect(existsSync(publicFile(path)), path).toBe(true)
    );
  });

  it("keeps the first install small", () => {
    const bytes = Array.from(new Set(worker.SHELL))
      .map((path) => statSync(publicFile(path)).size)
      .reduce((sum, size) => sum + size, 0);
    expect(bytes).toBeLessThan(1.5 * 1024 * 1024);
  });

  it("preloads the card back with the page", async () => {
    const headers = (await nextConfig.headers?.()) ?? [];
    const page = headers.find(({ source }) => source === "/");
    expect(page?.headers[0].value).toContain(`<${CARD_BACK}>; rel=preload`);
  });

  it("has the icons the manifest names", () => {
    const { icons } = JSON.parse(
      readFileSync(publicFile("/manifest.webmanifest"), "utf8")
    );
    icons.forEach(({ src }: { src: string }) =>
      expect(existsSync(publicFile(src)), src).toBe(true)
    );
  });
});
