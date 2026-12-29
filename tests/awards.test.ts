import { describe, expect, it } from "vitest";

import {
  ACHIEVEMENTS,
  CATEGORIES,
  CATEGORY_IDS,
  RARITIES,
  SPEED_RUN_MS,
  evaluate,
  faceOf,
  getAchievement,
  rarityTitle,
} from "../src/game/achievements";
import {
  DECKS,
  DIFFICULTIES,
  DifficultyId,
  getDifficulty,
  pairsFor,
} from "../src/game/config";
import { dailySeed } from "../src/game/daily";
import { dayKey } from "../src/game/days";
import { recordGame } from "../src/game/record";
import { AWARDS_TOTAL, settle } from "../src/game/rewards";
import { starLimits } from "../src/game/score";
import { SHOP_ITEMS } from "../src/game/shop";
import { SPELLS, SPELL_IDS } from "../src/game/spells";
import {
  IGameResult,
  Statistics,
  emptyStatistics,
  parseStatistics,
} from "../src/game/statistics";
import { IWallet, emptyWallet } from "../src/game/wallet";

import { gameResult } from "./helpers";

/* noon, local time: far from midnight on any device */
const noon = (date: number) => new Date(2025, 2, date, 12).getTime();

/* an ordinary game that unlocks nothing but the first win */
const plain = (result: Partial<IGameResult> = {}): Partial<IGameResult> => ({
  turns: 16,
  misses: 10,
  bestStreak: 2,
  timeMs: 300000,
  finishedAt: noon(9),
  pattern: "343000",
  ...result,
});

/* a game on a board, finished without any glory */
const on = (
  id: DifficultyId,
  result: Partial<IGameResult> = {}
): Partial<IGameResult> => {
  const pairs = pairsFor(getDifficulty(id));
  return plain({
    difficultyId: id,
    pairs,
    turns: pairs * 4,
    misses: pairs * 3,
    timeMs: 3600000,
    pattern: undefined,
    ...result,
  });
};

const times = (count: number, game: (i: number) => Partial<IGameResult>) =>
  Array.from({ length: count }, (_, i) => game(i));

const daily = (date: number, result: Partial<IGameResult> = {}) =>
  on("hard", {
    seed: dailySeed(dayKey(noon(date))!),
    finishedAt: noon(date),
    ...result,
  });

const wallet = (parts: Partial<IWallet>): IWallet => ({
  ...emptyWallet(),
  ...parts,
});

const stars = (id: DifficultyId, count: 2 | 3) => {
  const limits = starLimits(pairsFor(getDifficulty(id)));
  const misses = count === 3 ? limits.three : limits.two;
  return on(id, { misses, turns: misses + pairsFor(getDifficulty(id)) });
};

const everySpell = (casts: number) =>
  Object.fromEntries(SPELL_IDS.map((id) => [id, casts]));

interface IScenario {
  /* what the player starts with */
  statistics?: Statistics;
  games?: Partial<IGameResult>[];
  wallet?: IWallet;
}

/* one way to get each achievement: the proof that all of them can be had */
const SCENARIOS: Record<string, IScenario> = {
  "first-game": { games: [plain()] },
  "games-10": { games: times(10, () => plain()) },
  "games-50": { games: times(50, () => plain()) },
  "games-100": { games: times(100, () => plain()) },
  "games-500": { games: times(500, () => plain()) },
  "time-1h": { games: times(12, () => plain({ timeMs: 300000 })) },
  completionist: {
    statistics: {
      ...emptyStatistics(),
      achievements: Object.fromEntries(
        ACHIEVEMENTS.filter(
          ({ id, secret }) => !secret && id !== "completionist"
        ).map(({ id }) => [id, 1])
      ),
    },
    games: [plain()],
  },

  "three-stars": { games: [plain({ misses: 4, turns: 10 })] },
  "three-stars-hard": { games: [stars("hard", 3)] },
  "three-stars-ultra": { games: [stars("ultra", 3)] },
  "three-stars-10": { games: times(10, () => plain({ misses: 4, turns: 10 })) },
  "three-stars-25": { games: times(25, () => plain({ misses: 4, turns: 10 })) },
  "score-2000": {
    games: [
      on("ultra", { misses: 5, turns: 26, bestStreak: 5, timeMs: 40000 }),
    ],
  },
  "no-miss": { games: [plain({ misses: 0, turns: 6 })] },

  ...Object.fromEntries(
    DIFFICULTIES.map(({ id }) => [
      `speed-${id}`,
      { games: [on(id, { timeMs: SPEED_RUN_MS[id] })] },
    ])
  ),

  "streak-3": { games: [plain({ bestStreak: 3 })] },
  "streak-5": { games: [plain({ bestStreak: 5 })] },
  "streak-8": { games: [on("hard", { bestStreak: 8 })] },
  "streak-12": { games: [on("hard", { bestStreak: 12 })] },
  comeback: { games: [on("hard", { misses: 10, turns: 25, bestStreak: 5 })] },
  "days-3": { games: times(3, (i) => plain({ finishedAt: noon(1 + i) })) },
  "days-7": { games: times(7, (i) => plain({ finishedAt: noon(1 + i) })) },
  "days-14": { games: times(14, (i) => plain({ finishedAt: noon(1 + i) })) },
  "days-30": { games: times(30, (i) => plain({ finishedAt: noon(1 + i) })) },

  "all-boards": {
    games: DIFFICULTIES.filter(({ spells }) => !spells).map(({ id }) => on(id)),
  },
  "mega-1": { games: [on("mega")] },
  "giga-1": { games: [on("giga")] },
  "titan-1": { games: [on("titan")] },
  "big-10": {
    games: times(10, (i) => on((["mega", "giga", "titan"] as const)[i % 3])),
  },
  "three-stars-mega": { games: [stars("mega", 3)] },
  "three-stars-titan": { games: [stars("titan", 3)] },
  "titan-no-spells": { games: [stars("titan", 2)] },

  "decks-3": {
    games: DECKS.slice(0, 3).map(({ id }) => plain({ deckId: id })),
  },
  "decks-5": {
    games: DECKS.slice(0, 5).map(({ id }) => plain({ deckId: id })),
  },
  "variety-5": {
    games: DECKS.slice(0, 5).map(({ id }) => plain({ deckId: id })),
  },
  "decks-all": { games: DECKS.map(({ id }) => plain({ deckId: id })) },
  "deck-stars-all": {
    games: DECKS.map(({ id }) => plain({ deckId: id, misses: 4, turns: 10 })),
  },
  "owned-1": { wallet: wallet({ owned: ["deck:neon"] }) },
  "owned-5": {
    wallet: wallet({
      owned: [
        "deck:neon",
        "deck:trippy",
        "board:giga",
        "spell:echo",
        "spell:chain",
      ],
    }),
  },
  "decks-owned-all": {
    wallet: wallet({ owned: DECKS.map(({ id }) => `deck:${id}`) }),
  },
  "owned-all": {
    wallet: wallet({
      owned: SHOP_ITEMS.filter(({ price }) => price > 0).map(({ id }) => id),
    }),
  },
  "sparks-500": { wallet: wallet({ sparks: 20, earned: 500 }) },
  "sparks-2500": { wallet: wallet({ sparks: 0, earned: 2500 }) },

  "daily-1": { games: [daily(9)] },
  "daily-stars": { games: [daily(9, { misses: 10, turns: 25 })] },
  "daily-7": { games: [1, 3, 5, 7, 9, 11, 13].map((date) => daily(date)) },
  "daily-fast": { games: [daily(9, { timeMs: SPEED_RUN_MS.hard })] },
  "daily-run-7": { games: times(7, (i) => daily(1 + i)) },
  "daily-30": { games: times(30, (i) => daily(1 + i * 2)) },

  "spell-1": { wallet: wallet({ casts: { glimpse: 1 } }) },
  "spell-25": { wallet: wallet({ casts: { glimpse: 20, ward: 5 } }) },
  "spell-100": { wallet: wallet({ casts: { glimpse: 60, nova: 40 } }) },
  "spell-tier-2": { wallet: wallet({ casts: { ward: 5 } }) },
  "spell-tier-3": { wallet: wallet({ casts: { ward: 15 } }) },
  "spells-tier-3-all": { wallet: wallet({ casts: everySpell(15) }) },
  "spells-own-all": {
    wallet: wallet({
      owned: SPELLS.filter(({ price }) => price > 0).map(
        ({ id }) => `spell:${id}`
      ),
    }),
  },
  "spells-game-3": {
    games: [on("mega", { casts: { glimpse: 1, ward: 2, echo: 1 } })],
  },

  "together-1": { games: [plain({ players: 2 })] },
  "together-4": { games: [plain({ players: 4 })] },
  "together-10": { games: times(10, () => plain({ players: 3 })) },
  "together-25": { games: times(25, () => plain({ players: 2 })) },

  "lucky-guess": { games: [plain({ pattern: "055000" })] },
  "fifty-fifty": { games: [plain({ turns: 12, misses: 6 })] },
  lost: { games: [plain({ pattern: "910000" })] },
  goldfish: { games: [plain({ turns: 26, misses: 20 })] },
  jackpot: { games: [plain({ timeMs: 142000 })] },
  "deja-vu": { games: times(3, () => plain({ turns: 13, misses: 7 })) },
  "deck-tour": { games: DECKS.map(({ id }) => plain({ deckId: id })) },
  "full-spectrum": { games: [on("titan", { casts: everySpell(1) })] },
};

/* plays the games, then lets the wallet have its say, as the game does */
const run = ({ statistics, games = [], wallet: purse }: IScenario) => {
  const played = games.reduce(
    (stats, game) => recordGame(stats, gameResult(game)).statistics,
    statistics ?? emptyStatistics()
  );
  return settle(played, purse ?? emptyWallet(), noon(20));
};

describe("the awards", () => {
  it("are sixty to seventy-five, each with its own id, name and words", () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(60);
    expect(ACHIEVEMENTS.length).toBeLessThanOrEqual(75);
    for (const key of ["id", "title", "description"] as const) {
      expect(new Set(ACHIEVEMENTS.map((a) => a[key])).size).toBe(
        ACHIEVEMENTS.length
      );
    }
    ACHIEVEMENTS.forEach(({ id, title, description }) => {
      expect(id).toMatch(/^[a-z0-9-]{1,40}$/);
      expect(title.length).toBeLessThanOrEqual(16);
      expect(description.length).toBeLessThanOrEqual(60);
    });
  });

  it("each have a category, a rarity and a reward that fits it", () => {
    ACHIEVEMENTS.forEach(({ category, rarity, reward, secret }) => {
      expect(CATEGORY_IDS).toContain(category);
      const tier = RARITIES.find(({ id }) => id === rarity);
      expect(tier).toBeDefined();
      expect(reward).toBe(tier?.reward);
      expect(reward).toBeGreaterThan(0);
      expect(Number.isInteger(reward)).toBe(true);
      expect(secret).toBe(category === "secret");
    });
    /* rarer pays more */
    const rewards = RARITIES.map(({ reward }) => reward);
    expect([...rewards].sort((a, b) => a - b)).toEqual(rewards);
    expect(rarityTitle("legendary")).toBe("Legendary");
  });

  it("fill every category, in the order of the categories", () => {
    expect(CATEGORIES.map(({ id }) => id)).toEqual([...CATEGORY_IDS]);
    CATEGORIES.forEach(({ id }) => {
      expect(
        ACHIEVEMENTS.filter(({ category }) => category === id).length
      ).toBeGreaterThanOrEqual(4);
    });
    const order = ACHIEVEMENTS.map(({ category }) =>
      CATEGORY_IDS.indexOf(category)
    );
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("have a handful of legendary ones, and one for all the rest", () => {
    const legendary = ACHIEVEMENTS.filter(
      ({ rarity }) => rarity === "legendary"
    );
    expect(legendary.length).toBeGreaterThanOrEqual(6);
    expect(legendary.length).toBeLessThanOrEqual(8);
    expect(legendary.map(({ id }) => id)).toContain("completionist");
    expect(legendary.every(({ secret }) => !secret)).toBe(true);
  });

  it("pay for nearly all the shop sells", () => {
    const shop = SHOP_ITEMS.reduce((sum, { price }) => sum + price, 0);
    expect(AWARDS_TOTAL).toBe(
      ACHIEVEMENTS.reduce((sum, { reward }) => sum + reward, 0)
    );
    expect(AWARDS_TOTAL).toBeGreaterThanOrEqual(4500);
    expect(AWARDS_TOTAL).toBeLessThanOrEqual(5500);
    /* the rest comes from the games it takes to get that far */
    expect(AWARDS_TOTAL).toBeGreaterThan(shop * 0.85);
  });

  it("keep every id players have unlocked before", () => {
    const before = [
      "first-game",
      "games-10",
      "games-50",
      "games-100",
      "all-boards",
      "three-stars",
      "three-stars-hard",
      "three-stars-ultra",
      "no-miss",
      "lucky-guess",
      "streak-3",
      "streak-5",
      "streak-8",
      "comeback",
      "speed-easy",
      "speed-casual",
      "speed-hard",
      "speed-ultra",
      "days-3",
      "days-7",
      "decks-3",
      "decks-all",
      "daily-1",
      "daily-7",
    ];
    before.forEach((id) => expect(getAchievement(id)).toBeDefined());
  });

  it("are all locked on empty data, with or without a wallet", () => {
    for (const purse of [undefined, emptyWallet()]) {
      const { unlocked, progress } = evaluate(
        emptyStatistics(),
        undefined,
        purse
      );
      expect(unlocked).toEqual([]);
      ACHIEVEMENTS.forEach(({ id }) => {
        expect(progress[id].value).toBeLessThan(progress[id].target);
        expect(progress[id].value).toBeGreaterThanOrEqual(0);
      });
    }
    expect(run({}).unlocked).toEqual([]);
  });

  it("have a way to be unlocked, every one of them", () => {
    expect(Object.keys(SCENARIOS).sort()).toEqual(
      ACHIEVEMENTS.map(({ id }) => id).sort()
    );
  });

  it.each(ACHIEVEMENTS.map(({ id, title }) => [id, title]))(
    "%s (%s) can be unlocked",
    (id) => {
      const { statistics } = run(SCENARIOS[id]);
      expect(Object.keys(statistics.achievements)).toContain(id);
      expect(evaluate(statistics).unlocked).toContain(id);
    }
  );
});

describe("awards about one game", () => {
  const unlockedBy = (...games: Partial<IGameResult>[]) =>
    Object.keys(run({ games }).statistics.achievements);

  it("want two stars and no spell for Bare Hands", () => {
    const limit = starLimits(45).two;
    const titan = stars("titan", 2);

    expect(unlockedBy(titan)).toContain("titan-no-spells");
    expect(unlockedBy({ ...titan, casts: {} })).toContain("titan-no-spells");
    expect(unlockedBy({ ...titan, casts: { glimpse: 0 } })).toContain(
      "titan-no-spells"
    );
    expect(unlockedBy({ ...titan, casts: { glimpse: 1 } })).not.toContain(
      "titan-no-spells"
    );
    expect(
      unlockedBy({ ...titan, misses: limit + 1, turns: limit + 46 })
    ).not.toContain("titan-no-spells");
    expect(unlockedBy(stars("giga", 3))).not.toContain("titan-no-spells");
  });

  it("count the different spells of a game, not the casts", () => {
    const cast = (casts: Record<string, number>) =>
      unlockedBy(on("mega", { casts })).filter((id) =>
        ["spells-game-3", "full-spectrum"].includes(id)
      );

    expect(cast({ glimpse: 9 })).toEqual([]);
    expect(cast({ glimpse: 2, ward: 2 })).toEqual([]);
    expect(cast({ glimpse: 1, ward: 1, nova: 1 })).toEqual(["spells-game-3"]);
    /* a spell nobody knows is not one more */
    expect(cast({ glimpse: 1, ward: 1, hex: 4 })).toEqual([]);
    expect(cast({ glimpse: 1, ward: 1, echo: 1, chain: 1 })).toEqual([
      "spells-game-3",
    ]);
    expect(cast(everySpell(1))).toEqual(["spells-game-3", "full-spectrum"]);
  });

  it("only take the clock at 1:11, 2:22, 3:33, 4:44 and 5:55 for Jackpot", () => {
    const at = (timeMs: number) =>
      unlockedBy(plain({ timeMs })).includes("jackpot");

    [71, 142, 213, 284, 355].forEach((total) =>
      expect(at(total * 1000)).toBe(true)
    );
    /* the summary rounds to whole seconds, and so does this */
    expect(at(141600)).toBe(true);
    expect(at(142499)).toBe(true);
    [0, 11000, 70000, 72000, 143000, 426000, 666000].forEach((timeMs) =>
      expect(at(timeMs)).toBe(false)
    );
  });

  it("tell Fifty-Fifty, Lost and Goldfish from the game alone", () => {
    expect(unlockedBy(plain({ turns: 11, misses: 5 }))).not.toContain(
      "fifty-fifty"
    );
    expect(unlockedBy(plain({ pattern: "810000" }))).not.toContain("lost");
    expect(unlockedBy(plain({ pattern: undefined }))).not.toContain("lost");
    expect(unlockedBy(plain({ turns: 25, misses: 19 }))).not.toContain(
      "goldfish"
    );
    expect(unlockedBy(on("casual", { misses: 30 }))).not.toContain("goldfish");
  });

  it("want the same board and turns three times running for Deja Vu", () => {
    const game = plain({ turns: 13, misses: 7 });
    expect(unlockedBy(game, game)).not.toContain("deja-vu");
    expect(unlockedBy(game, plain(), game, game)).not.toContain("deja-vu");
    expect(
      unlockedBy(game, game, on("casual", { turns: 13, misses: 3 }))
    ).not.toContain("deja-vu");
    expect(unlockedBy(plain(), game, game, game)).toContain("deja-vu");
  });

  it("want every deck on one and the same day for the Grand Tour", () => {
    const tour = (day: (index: number) => number) =>
      unlockedBy(
        ...DECKS.map(({ id }, i) =>
          plain({ deckId: id, finishedAt: noon(day(i)) })
        )
      );

    expect(tour(() => 9)).toContain("deck-tour");
    expect(tour((i) => (i === 0 ? 8 : 9))).not.toContain("deck-tour");
    expect(tour((i) => 9 + i)).not.toContain("deck-tour");
  });

  it("do not give what a game alone earned to a game with more players", () => {
    const shared = unlockedBy(
      plain({ players: 2, misses: 0, turns: 6, pattern: "000000" })
    );
    expect(shared).toEqual(["together-1"]);
    expect(unlockedBy(plain({ players: 4 }))).toEqual([
      "together-1",
      "together-4",
    ]);
    /* and a table of four is not a thing of a game played alone */
    expect(unlockedBy(plain())).toEqual(["first-game"]);
  });

  it("give Completionist for all the others, secrets aside", () => {
    const others = ACHIEVEMENTS.filter(
      ({ id, secret }) => !secret && id !== "completionist"
    );
    const having = (ids: string[]) => ({
      ...emptyStatistics(),
      achievements: Object.fromEntries(ids.map((id) => [id, 1])),
    });

    const all = evaluate(having(others.map(({ id }) => id)));
    expect(all.unlocked).toContain("completionist");

    const nearly = evaluate(having(others.slice(1).map(({ id }) => id)));
    expect(nearly.unlocked).not.toContain("completionist");
    expect(nearly.progress.completionist).toEqual({
      value: others.length - 1,
      target: others.length,
    });

    /* secrets do not help, and are not needed */
    const secrets = ACHIEVEMENTS.filter(({ secret }) => secret);
    expect(
      evaluate(having(secrets.map(({ id }) => id))).progress.completionist.value
    ).toBe(0);
  });
});

describe("awards about the wallet", () => {
  it("make no progress without a wallet, and unlock nothing", () => {
    const stats = run({ games: [plain()] }).statistics;
    const { progress } = evaluate(stats);
    ["owned-1", "sparks-500", "spell-1", "spells-own-all"].forEach((id) =>
      expect(progress[id].value).toBe(0)
    );
  });

  it("show how far the wallet is", () => {
    const { progress } = evaluate(
      emptyStatistics(),
      undefined,
      wallet({
        earned: 320,
        sparks: 20,
        owned: ["deck:neon", "spell:echo"],
        casts: { glimpse: 7, echo: 15, ward: 2 },
      })
    );

    expect(progress["sparks-500"]).toEqual({ value: 320, target: 500 });
    expect(progress["owned-5"]).toEqual({ value: 2, target: 5 });
    expect(progress["spell-25"]).toEqual({ value: 24, target: 25 });
    expect(progress["spells-tier-3-all"]).toEqual({ value: 1, target: 5 });
    /* the two spells everybody has, and the one that was bought */
    expect(progress["spells-own-all"]).toEqual({ value: 3, target: 5 });
  });

  it("do not count what the shop gives away", () => {
    const free = SHOP_ITEMS.filter(({ price }) => price === 0).map(
      ({ id }) => id
    );
    const { progress } = evaluate(
      emptyStatistics(),
      undefined,
      wallet({ owned: free })
    );
    expect(progress["owned-1"].value).toBe(0);
  });
});

describe("a secret award", () => {
  const secrets = ACHIEVEMENTS.filter(({ secret }) => secret);

  it("is one of a few, each with a hint", () => {
    expect(secrets.length).toBeGreaterThanOrEqual(6);
    secrets.forEach(({ hint }) => {
      expect(hint).toBeTruthy();
      expect(hint!.length).toBeLessThanOrEqual(60);
    });
  });

  it("gives nothing away while it is locked", () => {
    secrets.forEach((secret) => {
      const face = faceOf(secret, false);
      expect(face.title).toBe("???");
      expect(face.icon).toBe("secret");
      expect(face.description).toBe(secret.hint);

      /* not its name, and no number or board it asks for */
      const shown = `${face.title} ${face.description}`.toLowerCase();
      expect(shown).not.toContain(secret.title.toLowerCase());
      expect(shown).not.toContain(secret.description.toLowerCase());
      expect(shown).not.toMatch(/\d/);
      for (const word of ["easy", "turn", "miss", "spell", "deck", "pair"]) {
        expect(shown).not.toContain(word);
      }
    });
  });

  it("shows itself once it is unlocked, like any other", () => {
    secrets.forEach((secret) => {
      expect(faceOf(secret, true)).toEqual({
        title: secret.title,
        description: secret.description,
        icon: secret.icon,
      });
    });
    const open = getAchievement("first-game")!;
    expect(faceOf(open, false).title).toBe(open.title);
  });
});

describe("statistics saved by older versions", () => {
  /* what the version before the awards had saved */
  const BEFORE = {
    version: 2,
    easy: {
      games: 60,
      totalTurns: 700,
      bestTimeMs: 18000,
      bestTurns: 6,
      totalTimeMs: 2400000,
      perfectGames: 1,
      threeStarGames: 20,
      bestStreak: 6,
      bestScore: 690,
    },
    hard: { games: 3, totalTurns: 120, bestTimeMs: 200000 },
    pairs: 405,
    decks: { ghosts: 50, neon: 13 },
    history: [
      {
        at: noon(9),
        difficultyId: "easy",
        deckId: "neon",
        turns: 8,
        misses: 2,
        timeMs: 30000,
        score: 500,
        stars: 3,
        daily: false,
      },
    ],
    achievements: {
      "first-game": 1000,
      "games-10": 2000,
      "no-miss": 3000,
      "lucky-guess": 4000,
      "long-gone": 5000,
    },
    multiplayerGames: 2,
  };

  it("keep their unlocks and their times", () => {
    const stats = parseStatistics(JSON.parse(JSON.stringify(BEFORE)));
    expect(stats.achievements).toEqual(BEFORE.achievements);

    const { unlocked } = evaluate(stats);
    expect(unlocked).toEqual(
      expect.arrayContaining([
        "first-game",
        "games-10",
        "no-miss",
        "lucky-guess",
      ])
    );
    /* and the numbers have earned more in the meantime */
    expect(unlocked).toEqual(
      expect.arrayContaining(["games-50", "three-stars-10", "together-1"])
    );
  });

  it("learn about three stars for a deck from the history", () => {
    const stats = parseStatistics(BEFORE);
    expect(stats.deckStars).toEqual({ neon: 1 });
    expect(parseStatistics(JSON.parse(JSON.stringify(stats)))).toEqual(stats);
  });

  it("from the very first version still load", () => {
    const stats = parseStatistics({
      easy: { games: 4, totalTurns: 40, bestTimeMs: 21000 },
      ultra: { games: 1, totalTurns: 70, bestTimeMs: 300000 },
    });
    expect(stats.deckStars).toEqual({});
    expect(stats.mega.games).toBe(0);
    expect(evaluate(stats).unlocked).toEqual(["first-game"]);
  });

  it("can hold every award there is, and no end of rubbish", () => {
    const all = Object.fromEntries(ACHIEVEMENTS.map(({ id }, i) => [id, i]));
    expect(parseStatistics({ achievements: all }).achievements).toEqual(all);

    const stars = parseStatistics({
      decks: { ghosts: 2 },
      deckStars: { ghosts: 9, gone: 3, bad: "x" },
    });
    /* never more than the games of the deck, and only for decks played */
    expect(stars.deckStars).toEqual({ ghosts: 2 });
  });
});
