import { describe, expect, it } from "vitest";

import {
  DECKS,
  deckSupports,
  getDeck,
  getDifficulty,
  pairsFor,
} from "../src/game/config";
import {
  DAILY_DIFFICULTY,
  dailyChallenge,
  dailyDay,
  dailyDecks,
  dailySeed,
} from "../src/game/daily";
import { dayKey, formatDay } from "../src/game/days";
import { createCards, seededRandom } from "../src/game/deck";
import { GameEvent } from "../src/game/events";
import {
  emptyPattern,
  patternSquares,
  shareText,
  starText,
  trackPattern,
} from "../src/game/share";

const board = (day: string) => {
  const { deckId, difficultyId, seed } = dailyChallenge(day);
  return createCards(
    getDeck(deckId).images,
    pairsFor(getDifficulty(difficultyId)),
    seededRandom(seed)
  ).map(({ src }) => src);
};

const days = Array.from({ length: 60 }, (_, i) =>
  dayKey(new Date(2025, 0, 1 + i, 12).getTime())!
);

describe("daily challenge", () => {
  it("is the same board all day, for everyone", () => {
    expect(dailyChallenge("2025-03-09")).toEqual(dailyChallenge("2025-03-09"));
    expect(board("2025-03-09")).toEqual(board("2025-03-09"));
    expect(dailyChallenge("2025-03-09").seed).toBe("daily-2025-03-09");
  });

  it("is a different board the next day", () => {
    days.slice(1).forEach((day, i) => {
      expect(board(day)).not.toEqual(board(days[i]));
    });
  });

  it("is always the same size, with a deck that can fill it", () => {
    const difficulty = getDifficulty(DAILY_DIFFICULTY);
    days.forEach((day) => {
      const challenge = dailyChallenge(day);
      expect(challenge.difficultyId).toBe(DAILY_DIFFICULTY);
      expect(deckSupports(getDeck(challenge.deckId), difficulty)).toBe(true);
      expect(board(day)).toHaveLength(difficulty.rows * difficulty.cols);
    });
  });

  it("gives every deck that fits its turn, one after the other", () => {
    const fitting = dailyDecks().map(({ id }) => id);
    expect(fitting.length).toBeGreaterThan(1);
    expect(fitting).toEqual(
      DECKS.filter((deck) =>
        deckSupports(deck, getDifficulty(DAILY_DIFFICULTY))
      ).map(({ id }) => id)
    );

    const used = days.map((day) => dailyChallenge(day).deckId);
    expect(new Set(used)).toEqual(new Set(fitting));
    used.slice(1).forEach((deckId, i) => {
      const before = fitting.indexOf(used[i]);
      expect(deckId).toBe(fitting[(before + 1) % fitting.length]);
    });
  });

  it("still deals something on a day that is not a day", () => {
    const challenge = dailyChallenge("never");
    expect(DECKS.map(({ id }) => id)).toContain(challenge.deckId);
  });

  it("knows its own seeds from other ones", () => {
    expect(dailyDay(dailySeed("2025-03-09"))).toBe("2025-03-09");
    expect(dailyDay("daily-2025-02-30")).toBeNull();
    expect(dailyDay("daily-2025-3-9")).toBeNull();
    expect(dailyDay("room-2025-03-09")).toBeNull();
    expect(dailyDay("")).toBeNull();
    expect(dailyDay(null)).toBeNull();
    expect(dailyDay(undefined)).toBeNull();
  });

  it("writes a day for people", () => {
    expect(formatDay("2025-03-09")).toMatch(/2025/);
    expect(formatDay("2025-03-09", true)).toMatch(/9/);
    expect(formatDay("whenever")).toBe("—");
  });
});

describe("result to share", () => {
  const events = (...types: ("deal" | "miss" | "match" | "flip" | "hide")[]) =>
    types.map((type) => ({ type }) as GameEvent);
  const track = (list: GameEvent[]) =>
    list.reduce(trackPattern, emptyPattern).found;

  it("notes the misses before every pair", () => {
    expect(
      track(
        events(
          "deal",
          "flip",
          "match",
          "miss",
          "hide",
          "miss",
          "match",
          "match",
          "miss",
          "match"
        )
      )
    ).toBe("0201");
  });

  it("starts over with a new deal and stops counting at nine", () => {
    expect(track(events("miss", "match", "deal", "match"))).toBe("0");
    expect(
      track([...events(...Array(14).fill("miss")), ...events("match")])
    ).toBe("9");
  });

  it("turns the pattern into squares", () => {
    expect(patternSquares("012349")).toBe("🟩🟨🟨🟥🟥🟥");
    expect(patternSquares("")).toBe("");
    expect(starText(2)).toBe("★★☆");
    expect(starText(3)).toBe("★★★");
  });

  it("is a few plain lines", () => {
    const result = {
      day: "2025-03-09",
      difficultyId: "hard",
      deckId: "any",
      turns: 24,
      misses: 9,
      timeMs: 92000,
      score: 1268,
      stars: 3,
      pattern: "001020300102000",
    } as const;

    expect(shareText(result)).toBe(
      [
        "Memory Daily 2025-03-09",
        "HARD 5x6 · ★★★",
        "24 turns · 1:32 · 1268 points",
        "🟩🟩🟨🟩🟨🟩🟥🟩🟩🟨🟩🟨🟩🟩🟩",
      ].join("\n")
    );
    /* nothing to draw when nobody watched the game */
    expect(shareText({ ...result, pattern: "" }).split("\n")).toHaveLength(3);
    expect(shareText(result)).not.toMatch(/https?:/);
  });
});
