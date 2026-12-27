import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

import { CARD_BACK, DECKS } from "../src/game/config";

const publicFile = (path: string) =>
  new URL(`../public${path}`, import.meta.url);

/* runs the worker with a stand-in for its global scope and reads its list */
const precached: string[] = runInNewContext(
  `${readFileSync(publicFile("/sw.js"), "utf8")};ASSETS`,
  {
    URL,
    self: { location: new URL("http://x/sw.js?v=1"), addEventListener() {} },
  }
);

describe("offline files", () => {
  it("precaches every card of every deck", () => {
    const cards = [CARD_BACK, ...DECKS.flatMap(({ images }) => [...images])];
    cards.forEach((src) => expect(precached).toContain(src));
  });

  it("lists only files that exist, one missing file would stop the install", () => {
    precached.forEach((path) =>
      expect(existsSync(publicFile(path)), path).toBe(true)
    );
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
