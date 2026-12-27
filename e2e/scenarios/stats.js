/*
 * Statistics: the win summary, achievements, the statistics dialog, the
 * daily challenge and the numbers shown during a game.
 */
module.exports = (helpers) => {
  const {
    BASE_URL,
    PREFERENCES_KEY,
    STATISTICS_KEY,
    DIFFICULTIES,
    isCompact,
    press,
    settle,
    load,
    loadDifficulty,
    shot,
    board,
    pairs,
    card,
    checkNoPageOverflow,
    checkTouchTargets,
    openSidebar,
    openSection,
    checkModal,
    closeModal,
    solve,
  } = helpers;

  const stored = (page) =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)),
      STATISTICS_KEY
    );

  const openStatistics = async (ctx) => {
    await openSidebar(ctx);
    await openSection(ctx, "STATISTICS");
    await press(ctx, ctx.page.locator(".view-all"));
    await ctx.page.locator(".statistics-dialog").waitFor();
  };

  const PANELS = {
    overview: ".statistics-tiles",
    records: ".statistics-records",
    history: ".statistics-history",
    achievements: ".achievements",
  };

  /* every tab fits, whatever is in it */
  const checkTabs = async (ctx, name, panels = PANELS) => {
    for (const [tab, content] of Object.entries(panels)) {
      await press(ctx, ctx.page.locator(`#statistics-tab-${tab}`));
      await checkModal(ctx, `${name}-${tab}`, content);
      /* the categories of the awards scroll sideways on their own: fine */
      const wide = await ctx.page.evaluate(() =>
        [...document.querySelectorAll(".statistics-panel *")]
          .filter((el) => {
            const box = el.getBoundingClientRect();
            const panel = document
              .querySelector(".statistics-panel")
              .getBoundingClientRect();
            const scroller = el.closest(".award-categories");
            return (
              box.width > 0 &&
              box.right > panel.right + 1 &&
              (scroller === null || scroller === el)
            );
          })
          .map((el) => el.className || el.tagName)
          .slice(0, 3)
      );
      ctx.check(
        wide.length === 0,
        `nothing sticks out of the ${tab} tab (${name})`,
        wide.join(" ")
      );
    }
  };

  /* a player with a few weeks behind them, in the shape the game saves */
  const fullStatistics = (now) => {
    const boards = Object.keys(DIFFICULTIES);
    const decks = ["ghosts", "monsters", "neon", "trippy", "freaks"];
    const day = (time) => {
      const d = new Date(time);
      const pad = (n) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };
    const stats = { version: 2, pairs: 0, decks: {}, history: [] };
    boards.forEach((id) => {
      stats[id] = {
        games: 0,
        totalTurns: 0,
        bestTimeMs: null,
        bestTurns: null,
        totalTimeMs: 0,
        perfectGames: 0,
        threeStarGames: 0,
        bestStreak: 0,
        bestScore: 0,
      };
    });
    const daily = [];

    for (let i = 0; i < 44; i++) {
      const id = boards[(i * 7) % 4];
      const [rows, cols] = DIFFICULTIES[id];
      const found = (rows * cols) / 2;
      const misses = Math.round(found * (0.5 + ((i * 37) % 10) / 10));
      const turns = found + misses;
      const timeMs = turns * (2500 + ((i * 53) % 9) * 250);
      const at = now - i * 9 * 3600000;
      const score = Math.max(found * 10, found * 100 - misses * 12);
      const stars =
        misses <= (found * 2) / 3 ? 3 : misses <= (found * 4) / 3 ? 2 : 1;
      const deckId = decks[(i * 3) % decks.length];
      const entry = {
        difficultyId: id,
        deckId,
        turns,
        misses,
        timeMs,
        score,
        stars,
      };
      const isDaily = id === "hard" && !daily.some((d) => d.day === day(at));

      const own = stats[id];
      own.games++;
      own.totalTurns += turns;
      own.totalTimeMs += timeMs;
      own.bestTimeMs = Math.min(own.bestTimeMs ?? timeMs, timeMs);
      own.bestTurns = Math.min(own.bestTurns ?? turns, turns);
      own.bestScore = Math.max(own.bestScore, score);
      own.bestStreak = Math.max(own.bestStreak, 2 + (i % 7));
      own.threeStarGames += stars === 3 ? 1 : 0;
      stats.pairs += found;
      stats.decks[deckId] = (stats.decks[deckId] || 0) + 1;
      stats.history.push({ at, ...entry, daily: isDaily });
      if (isDaily)
        daily.push({ day: day(at), ...entry, pattern: "012".repeat(5) });
    }
    stats.days = { days: 17, current: 12, longest: 12, lastDay: day(now) };
    stats.firstGameAt = now - 44 * 9 * 3600000;
    stats.lastGameAt = now;
    stats.achievements = {
      "first-game": stats.firstGameAt,
      "games-10": now - 86400000 * 9,
      "streak-3": now - 86400000 * 12,
      "streak-5": now - 86400000 * 4,
      "days-3": now - 86400000 * 7,
      "daily-1": now - 86400000 * 3,
    };
    stats.daily = {
      run: {
        days: daily.length,
        current: 3,
        longest: 5,
        lastDay: daily[0].day,
      },
      results: daily,
    };
    stats.multiplayerGames = 4;
    return stats;
  };

  const DAY = new Date(2026, 2, 9, 10, 0).getTime();

  const startDaily = async (ctx) => {
    const { page } = ctx;
    await openSidebar(ctx);
    await page.locator(".daily-play").scrollIntoViewIfNeeded();
    await press(ctx, page.locator(".daily-play"));
    await page.waitForFunction(
      () => document.querySelectorAll(".card").length === 30
    );
    await page.waitForFunction(() =>
      [...document.images].every((img) => img.complete)
    );
    await helpers.settleBoard(page);
    if (await isCompact(page)) await helpers.waitSidebar(page, false);
  };

  const sources = async (page) => (await board(page)).map(({ src }) => src);

  return {
    /* the first win: summary, toast, the dialog, a reload and a reset */
    async stats(ctx) {
      const { page } = ctx;
      /* a new player: owning the whole shop would unlock awards by itself */
      await helpers.setWallet(page, null);
      await load(page);

      await openStatistics(ctx);
      await checkModal(ctx, "statistics-empty", ".statistics-empty");
      ctx.check(
        /No games yet/.test(
          await page.locator(".statistics-empty").textContent()
        ),
        "the empty statistics dialog says so"
      );
      await checkTabs(ctx, "statistics-empty", {
        records: ".statistics-empty",
        history: ".statistics-empty",
        achievements: ".achievements",
      });
      ctx.check(
        (await page.locator(".achievement.unlocked").count()) === 0,
        "no achievement is unlocked before the first game"
      );
      await closeModal(ctx);

      await load(page);
      await solve(ctx, (i) => press(ctx, card(page, i)));
      const toast = page.locator(".achievement-toast").first();
      await toast.waitFor({ state: "attached" });
      ctx.check(
        /First Win/.test(
          await page.locator(".achievement-toasts").textContent()
        ),
        "a toast names the achievement of the first win",
        await page.locator(".achievement-toasts").textContent()
      );
      ctx.check(
        (await page
          .locator(".achievement-toasts")
          .getAttribute("aria-live")) === "polite" &&
          (await page
            .locator(".achievement-toasts")
            .evaluate((el) => getComputedStyle(el).pointerEvents)) === "none",
        "the toast is announced politely and takes no taps"
      );
      await checkNoPageOverflow(ctx, "achievement toast");

      await page.locator(".game-finished .result-details").waitFor();
      ctx.check(
        (await page
          .locator(".achievement-toasts")
          .evaluate((el) => getComputedStyle(el).visibility)) === "hidden",
        "the toasts stay out of the way of the win summary"
      );
      const saved = await stored(page);
      const summary = await page.evaluate(() => ({
        stars: document
          .querySelector(".result-details .stars")
          .getAttribute("aria-label"),
        score: document.querySelector(".result-details .score-value")
          .textContent,
        unlocked: [...document.querySelectorAll(".unlocked-title")].map(
          (el) => el.textContent
        ),
      }));
      ctx.check(
        summary.stars === "3 of 3 stars",
        "a game without a miss shows three stars",
        summary.stars
      );
      ctx.check(
        Number(summary.score) > 0 &&
          Number(summary.score) === saved.history[0].score &&
          saved.history[0].stars === 3,
        "the summary shows the score that was saved",
        `${summary.score} / ${JSON.stringify(saved.history[0])}`
      );
      ctx.check(
        summary.unlocked.includes("First Win") &&
          summary.unlocked.length === Object.keys(saved.achievements).length,
        "the summary lists what was unlocked",
        summary.unlocked.join(", ")
      );
      await checkModal(ctx, "win-details", ".result-details");
      await shot(ctx, "stats-win");
      await closeModal(ctx);

      await openStatistics(ctx);
      await checkTabs(ctx, "statistics-first");
      ctx.check(
        (await page.locator(".achievement.unlocked").count()) ===
          summary.unlocked.length,
        "the unlocked achievements are marked in the dialog"
      );
      await closeModal(ctx);

      /* everything survives a reload */
      await load(page);
      await openStatistics(ctx);
      const games = page.locator(".tile .tile-value").first();
      ctx.check(
        (await games.textContent()) === "1",
        "statistics persist after a reload",
        await games.textContent()
      );
      await press(ctx, page.locator("#statistics-tab-history"));
      ctx.check(
        (await page.locator(".statistics-history tbody tr").count()) === 1 &&
          (await page.locator(".accuracy-chart svg").count()) === 1,
        "the game is in the history, with a chart"
      );
      await closeModal(ctx);

      /* and all of it goes with a reset */
      await load(page);
      await press(ctx, page.locator(".settings-button"));
      await press(ctx, page.locator(".reset-stats"));
      ctx.check(
        (await stored(page)).easy.games === 1,
        "one click does not reset the statistics"
      );
      await press(ctx, page.locator(".reset-stats"));
      const cleared = await stored(page);
      ctx.check(
        cleared.easy.games === 0 &&
          cleared.history.length === 0 &&
          Object.keys(cleared.achievements).length === 0 &&
          cleared.daily.results.length === 0 &&
          cleared.pairs === 0,
        "a reset clears history, achievements and daily results",
        JSON.stringify(cleared).slice(0, 200)
      );
      await closeModal(ctx);
      await openStatistics(ctx);
      ctx.check(
        await page.locator(".statistics-empty").isVisible(),
        "the dialog is empty again after a reset"
      );
    },

    /* a full history: the dialog still fits, and can be used with keys */
    async statsFull(ctx) {
      const { page } = ctx;
      await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
      await page.evaluate(
        ([key, value]) => localStorage.setItem(key, value),
        [STATISTICS_KEY, JSON.stringify(fullStatistics(Date.now()))]
      );
      await load(page);

      await openSidebar(ctx);
      await openSection(ctx, "STATISTICS");
      ctx.check(
        (await page.locator(".total-games-value").textContent()) === "44",
        "the sidebar counts the saved games"
      );
      await checkTouchTargets(ctx, [".view-all", ".daily-play"], "sidebar");
      await press(ctx, page.locator(".view-all"));
      await checkTabs(ctx, "statistics");

      await press(ctx, page.locator("#statistics-tab-history"));
      const chart = await page.evaluate(() => {
        const box = document.querySelector(".accuracy-chart");
        const svg = box.querySelector("svg").getBoundingClientRect();
        const outer = box.getBoundingClientRect();
        return {
          fits: svg.right <= outer.right + 1 && svg.width > 150,
          line: box.querySelector(".chart-line").getAttribute("d").length,
          label: box.getAttribute("aria-label"),
          rows: document.querySelectorAll(".statistics-history tbody tr")
            .length,
        };
      });
      ctx.check(chart.fits && chart.line > 100, "the chart is drawn and fits");
      ctx.check(
        /Accuracy of the last 30 games/.test(chart.label) && chart.rows === 44,
        "the chart is described, and a table has every game",
        `${chart.label} / ${chart.rows} rows`
      );

      if (!ctx.touch) {
        /* arrows walk the tabs and the games of the chart */
        await page.locator("#statistics-tab-history").focus();
        await page.keyboard.press("ArrowRight");
        ctx.check(
          (await page
            .locator("#statistics-tab-achievements")
            .getAttribute("aria-selected")) === "true",
          "arrow keys change the tab"
        );
        await page.keyboard.press("ArrowLeft");
        await page.locator(".accuracy-chart").focus();
        const before = await page.locator(".chart-readout").textContent();
        await page.keyboard.press("ArrowLeft");
        const after = await page.locator(".chart-readout").textContent();
        ctx.check(
          before !== after && /turns/.test(after),
          "arrow keys read single games of the chart",
          after
        );
      } else {
        const box = await page.locator(".accuracy-chart svg").boundingBox();
        await page.touchscreen.tap(
          box.x + box.width / 2,
          box.y + box.height / 2
        );
        ctx.check(
          /turns/.test(await page.locator(".chart-readout").textContent()),
          "a tap on the chart reads one game"
        );
      }
      await shot(ctx, "stats-history");

      for (const mode of ["light", "dark"]) {
        await page.evaluate(
          (value) => (document.documentElement.dataset.mode = value),
          mode
        );
        const faint = await page.evaluate(() => {
          const channels = (color) => color.match(/[\d.]+/g).map(Number);
          const luminance = (color) => {
            const [r, g, b] = channels(color).map((v) => {
              const c = v / 255;
              return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const back = luminance(
            getComputedStyle(document.querySelector(".modal-content"))
              .backgroundColor
          );
          return [...document.querySelectorAll(".statistics-history tbody td")]
            .slice(0, 5)
            .map((el) => {
              const text = luminance(getComputedStyle(el).color);
              return (
                (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05)
              );
            })
            .filter((ratio) => ratio < 4.5);
        });
        ctx.check(
          faint.length === 0,
          `the numbers are readable in ${mode} mode`,
          faint.map((ratio) => ratio.toFixed(2)).join(" ")
        );
      }
    },

    /* one board a day: the same again today, another one tomorrow */
    async statsDaily(ctx) {
      const context = ctx.page.context();
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      /* no share sheet: the result has to go to the clipboard */
      const noShare = () =>
        Object.defineProperty(Navigator.prototype, "share", {
          value: undefined,
          configurable: true,
        });

      const { page } = ctx;
      /* the clock of the device, so that the day can change */
      await page.clock.install({ time: DAY });
      await page.clock.resume();
      await page.addInitScript(noShare);

      await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
      await page.evaluate(
        ([key, value]) => localStorage.setItem(key, value),
        [
          PREFERENCES_KEY,
          JSON.stringify({ difficultyId: "casual", effects: "calm" }),
        ]
      );
      await load(page, 20);

      await openSidebar(ctx);
      const entry = page.locator(".daily");
      ctx.check(
        /Not played yet/.test(await entry.textContent()) &&
          /Mar/.test(await entry.textContent()),
        "the daily entry shows today and that it is open",
        await entry.textContent()
      );
      await checkTouchTargets(ctx, [".daily-play"], "daily entry");
      await shot(ctx, "stats-daily-entry");

      await startDaily(ctx);
      const first = await sources(page);
      ctx.check(
        (await page.locator(".live-chip").textContent()) === "Daily",
        "the board says it is the daily challenge"
      );
      await checkNoPageOverflow(ctx, "daily board");

      await press(ctx, page.locator(".play-again-button"));
      await page.waitForFunction(
        () => document.querySelectorAll(".card").length === 20
      );
      ctx.check(
        (await page.locator(".live-chip").count()) === 0,
        "New Game after a daily deals the saved board size"
      );
      const preferences = await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)),
        PREFERENCES_KEY
      );
      ctx.check(
        preferences.difficultyId === "casual",
        "the daily challenge leaves the saved preferences alone",
        JSON.stringify(preferences)
      );

      await startDaily(ctx);
      ctx.check(
        JSON.stringify(await sources(page)) === JSON.stringify(first),
        "the daily board is the same when dealt again"
      );

      await page.clock.setSystemTime(DAY + 5 * 3600000);
      await load(page, 20);
      await startDaily(ctx);
      ctx.check(
        JSON.stringify(await sources(page)) === JSON.stringify(first),
        "the daily board is the same later that day"
      );

      /* one miss, then the whole board */
      const all = await pairs(page);
      await press(ctx, card(page, all[0][0]));
      await press(ctx, card(page, all[1][0]));
      await page.waitForFunction(
        () => !document.querySelector(".card.flipped:not(.matched)")
      );
      await solve(ctx, (i) => press(ctx, card(page, i)));
      await page.locator(".result-daily").waitFor();
      const saved = (await stored(page)).daily;
      ctx.check(
        saved.results.length === 1 &&
          saved.results[0].day === "2026-03-09" &&
          saved.results[0].turns === 16 &&
          saved.results[0].pattern === "1" + "0".repeat(14) &&
          saved.run.current === 1,
        "the result of the day is saved",
        JSON.stringify(saved)
      );

      await press(ctx, page.locator(".result-daily .share-button"));
      await page.locator(".share-status:not(:empty)").waitFor();
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      ctx.check(
        copied.startsWith("Memory Daily 2026-03-09\n") &&
          /16 turns/.test(copied) &&
          copied.includes("🟨" + "🟩".repeat(14)),
        "Copy result puts the result on the clipboard",
        copied
      );
      ctx.check(
        /Copied/.test(
          await page.locator(".result-daily .share-button").textContent()
        ),
        "copying is confirmed on the button"
      );
      await checkModal(ctx, "win-daily", ".result-daily");
      await closeModal(ctx);

      /* a second go is practice */
      await openSidebar(ctx);
      ctx.check(
        /16 turns/.test(await entry.textContent()) &&
          /1 day in a row/.test(await entry.textContent()),
        "the daily entry shows the result and the run",
        await entry.textContent()
      );
      await shot(ctx, "stats-daily-done");
      await startDaily(ctx);
      await solve(ctx, (i) => press(ctx, card(page, i)));
      await page.locator(".result-daily").waitFor();
      const after = await stored(page);
      ctx.check(
        /practice/i.test(await page.locator(".result-daily").textContent()) &&
          after.daily.results.length === 1 &&
          after.daily.results[0].turns === 16 &&
          after.hard.games === 1,
        "playing the daily again changes nothing",
        JSON.stringify(after.daily)
      );
      await closeModal(ctx);

      /* the result can still be copied the next time the game is opened */
      await load(page, 20);
      await openSidebar(ctx);
      const share = page.locator(".daily .share-button");
      await share.scrollIntoViewIfNeeded();
      await press(ctx, share);
      await page.locator(".daily .share-status:not(:empty)").waitFor();
      ctx.check(
        (await page.evaluate(() => navigator.clipboard.readText())) === copied,
        "the result can be copied from the sidebar"
      );

      /* the next day: another board, and the run is still alive */
      await page.clock.setSystemTime(DAY + 24 * 3600000);
      await load(page, 20);
      await openSidebar(ctx);
      ctx.check(
        /Not played yet/.test(await entry.textContent()) &&
          /1 day in a row/.test(await entry.textContent()),
        "the next day the daily is open again and the run goes on",
        await entry.textContent()
      );
      await startDaily(ctx);
      ctx.check(
        JSON.stringify(await sources(page)) !== JSON.stringify(first),
        "the daily board is another one the next day"
      );
    },

    /* time, accuracy and streak: on every board, and out of the way */
    async statsLive(ctx) {
      const { page } = ctx;
      const viewport = page.viewportSize();

      for (const difficultyId of Object.keys(DIFFICULTIES)) {
        await loadDifficulty(page, difficultyId);
        const boxes = await page.evaluate(() => {
          const rect = (el) => {
            const r = el.getBoundingClientRect();
            return { l: r.left, t: r.top, r: r.right, b: r.bottom };
          };
          return {
            live: rect(document.querySelector(".live-stats")),
            again: rect(document.querySelector(".play-again-button")),
            cards: [...document.querySelectorAll(".card")].map(rect),
            others: [".turn-number", ".play-again-button"].map((s) =>
              rect(document.querySelector(s))
            ),
          };
        });
        const inside = (b) =>
          b.l >= -0.5 &&
          b.t >= -0.5 &&
          b.r <= viewport.width + 0.5 &&
          b.b <= viewport.height + 0.5;
        const overlap = (a, b) =>
          Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 &&
          Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;

        ctx.check(
          inside(boxes.live) && inside(boxes.again),
          `live numbers and New Game are on screen (${difficultyId})`,
          JSON.stringify([boxes.live, boxes.again])
        );
        ctx.check(
          ![...boxes.cards, ...boxes.others].some((b) =>
            overlap(b, boxes.live)
          ),
          `live numbers cover nothing (${difficultyId})`
        );
        await checkNoPageOverflow(ctx, `live numbers ${difficultyId}`);
      }
      await shot(ctx, "stats-live");

      /* the clock starts with the first card and stops with the last pair */
      await loadDifficulty(page, "easy");
      const values = () =>
        page.evaluate(() =>
          [...document.querySelectorAll(".live-value")].map(
            (el) => el.textContent
          )
        );
      ctx.check(
        JSON.stringify(await values()) === JSON.stringify(["0:00", "—", "x0"]),
        "live numbers start at nothing",
        JSON.stringify(await values())
      );
      await page.waitForTimeout(1200);
      ctx.check((await values())[0] === "0:00", "the clock waits for a card");

      const all = await pairs(page);
      for (const i of all[0]) await press(ctx, card(page, i));
      await page.waitForFunction(
        () => document.querySelector(".live-value").textContent !== "0:00"
      );
      ctx.check(
        JSON.stringify((await values()).slice(1)) ===
          JSON.stringify(["100%", "x1"]),
        "accuracy and streak follow the game",
        JSON.stringify(await values())
      );
      await press(ctx, card(page, all[1][0]));
      await press(ctx, card(page, all[2][0]));
      ctx.check(
        JSON.stringify((await values()).slice(1)) ===
          JSON.stringify(["50%", "x0"]),
        "a miss halves the accuracy and ends the streak",
        JSON.stringify(await values())
      );
      await page.waitForFunction(
        () => !document.querySelector(".card.flipped:not(.matched)")
      );
      for (const pair of all.slice(1)) {
        for (const i of pair) await press(ctx, card(page, i));
      }
      await page.locator(".game-finished").waitFor();
      const [time] = await values();
      await page.waitForTimeout(1300);
      ctx.check(
        (await values())[0] === time &&
          (
            await page.locator(".game-finished .results").textContent()
          ).includes(time),
        "the clock stops at the time of the summary",
        `${time} / ${await page.locator(".game-finished .results").textContent()}`
      );
      await settle(page, ".modal-content");
    },
  };
};
