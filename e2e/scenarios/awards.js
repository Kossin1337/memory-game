/*
 * Awards and sparks: what a win pays, the awards tab with its categories,
 * legendary and secret awards, and that nothing is ever paid twice.
 */
module.exports = (helpers) => {
  const {
    BASE_URL,
    STATISTICS_KEY,
    isCompact,
    press,
    load,
    shot,
    card,
    checkNoPageOverflow,
    openSidebar,
    openSection,
    checkModal,
    closeModal,
    solve,
  } = helpers;

  const WALLET_KEY = "memory-game:wallet";
  const RARITIES = ["Common", "Rare", "Epic", "Legendary"];
  /* what a locked secret must not give away */
  const SECRET_TITLES = [
    "Fifty-Fifty",
    "Goldfish",
    "Jackpot",
    "Deja Vu",
    "Grand Tour",
    "Full Spectrum",
  ];

  const stored = (page, key) =>
    page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);

  const seed = async (page, entries) => {
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await page.evaluate((list) => {
      localStorage.clear();
      /* this scenario brings its own wallet, or none: see setWallet in run.js */
      localStorage.setItem("e2e:own-wallet", "1");
      list.forEach(([key, value]) =>
        localStorage.setItem(key, JSON.stringify(value))
      );
    }, Object.entries(entries));
  };

  const number = (text) => Number(text.replace(/[^\d]/g, ""));

  const openAwards = async (ctx) => {
    await openSidebar(ctx);
    await openSection(ctx, "STATISTICS");
    await press(ctx, ctx.page.locator(".view-all"));
    await ctx.page.locator(".statistics-dialog").waitFor();
    await press(ctx, ctx.page.locator("#statistics-tab-achievements"));
    await ctx.page.locator(".achievements").waitFor();
  };

  /* the cards on screen, as a player reads them */
  const cards = (page) =>
    page.evaluate(() =>
      [...document.querySelectorAll(".achievements .achievement")].map(
        (el) => ({
          id: el.dataset.award ?? null,
          classes: [...el.classList],
          title: el.querySelector(".achievement-title").textContent,
          rarity: el.querySelector(".achievement-rarity").textContent,
          state: el.querySelector(".achievement-state").textContent,
          reward: el.querySelector(".sparks span[aria-hidden]").textContent,
          text: el.textContent,
        })
      )
    );

  const selected = (page, id) =>
    page.locator(`#award-category-${id}`).getAttribute("aria-selected");

  /* a few weeks of play from before there were sparks */
  const before = (now) => {
    const day = 86400000;
    const board = (games, turns, bestTimeMs, more = {}) => ({
      games,
      totalTurns: turns,
      bestTimeMs,
      bestTurns: Math.round(turns / games) - 2,
      totalTimeMs: games * bestTimeMs * 1.5,
      perfectGames: 0,
      threeStarGames: 0,
      bestStreak: 3,
      bestScore: 500,
      ...more,
    });
    return {
      version: 2,
      easy: board(12, 150, 30000, {
        perfectGames: 1,
        threeStarGames: 4,
        bestStreak: 6,
        bestScore: 690,
      }),
      hard: board(3, 110, 200000),
      pairs: 117,
      decks: { ghosts: 15 },
      history: [],
      days: { days: 6, current: 1, longest: 2, lastDay: null },
      firstGameAt: now - 20 * day,
      lastGameAt: now - day,
      achievements: {
        "first-game": now - 20 * day,
        "streak-3": now - 19 * day,
        "games-10": now - 8 * day,
        "no-miss": now - 3 * day,
        "lucky-guess": now - 2 * day,
      },
      multiplayerGames: 0,
    };
  };

  return {
    /* the first win: sparks in the toast, the summary and the awards tab */
    async awards(ctx) {
      const { page } = ctx;
      await seed(page, {});
      await load(page);
      const empty = await stored(page, WALLET_KEY);
      ctx.check(
        empty.sparks === 0 && empty.paid.length === 0,
        "a new player starts without sparks",
        JSON.stringify(empty)
      );

      await solve(ctx, (i) => press(ctx, card(page, i)));
      const grand = page.locator(".achievement-toast.legendary");
      await grand.waitFor({ state: "attached" });
      const toasts = await page.evaluate(() => {
        const box = document.querySelector(".achievement-toasts");
        const all = [...box.querySelectorAll(".achievement-toast")];
        const first = all[0].getBoundingClientRect();
        return {
          first: all[0].className,
          text: box.textContent,
          left: first.left,
          right: first.right,
          rewards: all
            .filter((el) => el.querySelector(".sparks"))
            .map((el) => [
              el.querySelector(".toast-rarity").textContent,
              el.querySelector(".sparks span[aria-hidden]").textContent,
              el.querySelector(".sparks .sparks-label").textContent,
            ]),
        };
      });
      ctx.check(
        /legendary/.test(toasts.first) &&
          /Legendary award unlocked/.test(toasts.text) &&
          /Sixth Sense/.test(toasts.text),
        "a game without a miss is cheered with the legendary toast first",
        toasts.text
      );
      ctx.check(
        toasts.rewards.length === 2 &&
          toasts.rewards[0].join() === "Legendary,+250,plus 250 sparks" &&
          toasts.rewards.every(
            ([rarity, shown]) =>
              RARITIES.includes(rarity) && /^\+\d+$/.test(shown)
          ),
        "every toast names the rarity and the sparks of its award",
        JSON.stringify(toasts.rewards)
      );
      ctx.check(
        toasts.left >= 0 && toasts.right <= page.viewportSize().width,
        "the legendary toast fits the screen",
        `${toasts.left} - ${toasts.right}`
      );
      await checkNoPageOverflow(ctx, "legendary toast");
      await shot(ctx, "awards-toast");

      await page.locator(".game-finished .result-sparks").waitFor();
      const wallet = await stored(page, WALLET_KEY);
      const statistics = await stored(page, STATISTICS_KEY);
      const summary = await page.evaluate(() => ({
        total: document.querySelector(
          ".result-sparks > .sparks span[aria-hidden]"
        ).textContent,
        parts: document.querySelector(".sparks-parts")?.textContent ?? "",
        awards: [...document.querySelectorAll(".result-unlocked li")].map(
          (el) => ({
            title: el.querySelector(".unlocked-title").textContent,
            rarity: el.querySelector(".unlocked-rarity").textContent,
            reward: el.querySelector(".sparks span[aria-hidden]")?.textContent,
            legendary: el.classList.contains("legendary"),
          })
        ),
      }));
      const fromAwards = summary.awards.reduce(
        (sum, { reward }) => sum + number(reward ?? "0"),
        0
      );
      /* twelve cards, three stars: 3 x 6 / 3 */
      ctx.check(
        summary.parts === `Game +6 · Awards +${fromAwards}` &&
          number(summary.total) === 6 + fromAwards,
        "the win summary adds up what the game and its awards paid",
        `${summary.total} / ${summary.parts}`
      );
      ctx.check(
        wallet.sparks === number(summary.total) &&
          wallet.earned === wallet.sparks,
        "the wallet holds what the summary says",
        `${wallet.sparks} / ${summary.total}`
      );
      ctx.check(
        summary.awards.length === Object.keys(statistics.achievements).length &&
          summary.awards.every(
            ({ rarity, reward }) =>
              RARITIES.includes(rarity) && /^\+\d+$/.test(reward ?? "")
          ) &&
          summary.awards.filter(({ legendary }) => legendary).length === 1,
        "every unlocked award is listed with its rarity and sparks",
        JSON.stringify(summary.awards)
      );
      ctx.check(
        Object.keys(statistics.achievements).every((id) =>
          wallet.paid.includes(`achievement:${id}`)
        ) && wallet.paid.length === summary.awards.length,
        "the wallet remembers every award it paid",
        wallet.paid.join(" ")
      );
      await checkModal(ctx, "awards-win", ".result-sparks");
      await shot(ctx, "awards-win");
      await closeModal(ctx);

      await openAwards(ctx);
      const totals = await page.evaluate(() =>
        [...document.querySelectorAll(".awards-total")].map(
          (el) =>
            (
              el.querySelector(".sparks span[aria-hidden]") ??
              el.querySelector(".total-value")
            ).textContent
        )
      );
      const unlocked = (await cards(page)).filter(({ classes }) =>
        classes.includes("unlocked")
      );
      ctx.check(
        unlocked.length === summary.awards.length &&
          number(totals[0].split("/")[0]) === unlocked.length &&
          /^1 \/ \d$/.test(totals[2].trim()),
        "the awards tab counts what is unlocked, and the legendary ones",
        totals.join(" | ")
      );
      ctx.check(
        number(totals[1]) === fromAwards &&
          unlocked.reduce((sum, { reward }) => sum + number(reward), 0) ===
            fromAwards,
        "the awards tab shows the sparks the awards paid",
        totals[1]
      );
      await closeModal(ctx);

      /* nothing is paid again: not by a reload, not after a reset */
      await load(page);
      await page.waitForTimeout(400);
      ctx.check(
        JSON.stringify(await stored(page, WALLET_KEY)) ===
          JSON.stringify(wallet),
        "a reload pays nothing"
      );
      ctx.check(
        (await page.locator(".achievement-toast").count()) === 0,
        "and cheers for nothing"
      );

      await press(ctx, page.locator(".settings-button"));
      await page.locator(".reset-stats").scrollIntoViewIfNeeded();
      ctx.check(
        /Sparks .* stay/.test(await page.locator(".reset-note").textContent()),
        "the settings say that a reset keeps the sparks"
      );
      await press(ctx, page.locator(".reset-stats"));
      await press(ctx, page.locator(".reset-stats"));
      const reset = await stored(page, STATISTICS_KEY);
      ctx.check(
        Object.keys(reset.achievements).length === 0 &&
          JSON.stringify(await stored(page, WALLET_KEY)) ===
            JSON.stringify(wallet),
        "a reset clears the awards and keeps the wallet"
      );
      await closeModal(ctx);

      await load(page);
      await solve(ctx, (i) => press(ctx, card(page, i)));
      await page.locator(".game-finished .result-sparks").waitFor();
      const again = await stored(page, WALLET_KEY);
      const second = await page.evaluate(() => ({
        total: document.querySelector(
          ".result-sparks > .sparks span[aria-hidden]"
        ).textContent,
        titles: document.querySelectorAll(".result-unlocked .unlocked-title")
          .length,
        rewards: document.querySelectorAll(".result-unlocked .sparks").length,
      }));
      ctx.check(
        again.sparks === wallet.sparks + 6 &&
          again.paid.length === wallet.paid.length,
        "awards unlocked again after a reset are not paid again",
        `${wallet.sparks} -> ${again.sparks}`
      );
      ctx.check(
        second.total === "+6" && second.titles > 0 && second.rewards === 0,
        "and the summary does not promise sparks for them",
        JSON.stringify(second)
      );
    },

    /* years of play from before the sparks: paid once, and a full tab */
    async awardsFull(ctx) {
      const { page } = ctx;
      const now = Date.now();
      await seed(page, { [STATISTICS_KEY]: before(now) });
      await load(page);

      await page.locator(".achievement-toast.back-pay").waitFor();
      const backPay = number(
        await page
          .locator(".achievement-toast.back-pay .sparks span[aria-hidden]")
          .textContent()
      );
      const wallet = await stored(page, WALLET_KEY);
      const statistics = await stored(page, STATISTICS_KEY);
      const ids = Object.keys(statistics.achievements);
      ctx.check(
        ids.length > 5 &&
          ids.every((id) => wallet.paid.includes(`achievement:${id}`)) &&
          wallet.paid.length === ids.length,
        "awards from before the sparks are paid on the first visit",
        `${ids.length} awards, ${wallet.paid.length} paid`
      );
      /* five were unlocked before: 20 + 20 + 20 + 250 + 20 */
      ctx.check(
        backPay === 330 && wallet.sparks >= backPay,
        "a toast says what the old awards paid",
        `${backPay} of ${wallet.sparks}`
      );
      await checkNoPageOverflow(ctx, "back pay toast");

      await load(page);
      await page.waitForTimeout(500);
      ctx.check(
        JSON.stringify(await stored(page, WALLET_KEY)) ===
          JSON.stringify(wallet) &&
          JSON.stringify(await stored(page, STATISTICS_KEY)) ===
            JSON.stringify(statistics),
        "the next visit pays nothing and unlocks nothing"
      );
      ctx.check(
        (await page.locator(".achievement-toast").count()) === 0,
        "the next visit is quiet"
      );

      await openAwards(ctx);
      await checkModal(ctx, "awards", ".achievements");
      const compact = await isCompact(page);
      const all = await cards(page);
      const sum = all
        .filter(({ classes }) => classes.includes("unlocked"))
        .reduce((total, { reward }) => total + number(reward), 0);
      ctx.check(
        all.length >= 60 && sum === wallet.sparks && sum === wallet.earned,
        "the wallet holds exactly the rewards of the unlocked awards",
        `${all.length} awards, ${sum} / ${wallet.sparks}`
      );
      ctx.check(
        all.every(({ rarity }) => RARITIES.includes(rarity)) &&
          RARITIES.every((name) => all.some(({ rarity }) => rarity === name)),
        "every award says its rarity in words"
      );
      ctx.check(
        all.every(({ classes, reward }) =>
          classes.includes("unlocked")
            ? /^\+\d+$/.test(reward)
            : /^\d+$/.test(reward)
        ),
        "every award shows its reward, paid ones with a plus"
      );

      const sticking = await page.evaluate(() => {
        const panel = document
          .querySelector(".statistics-panel")
          .getBoundingClientRect();
        return [...document.querySelectorAll(".awards-main *, .awards-total")]
          .filter((el) => {
            const box = el.getBoundingClientRect();
            return (
              box.width > 1 &&
              (box.right > panel.right + 1 || box.left < panel.left - 1)
            );
          })
          .map((el) => el.className || el.tagName)
          .slice(0, 3);
      });
      ctx.check(
        sticking.length === 0,
        "no award sticks out of the dialog",
        sticking.join(" ")
      );
      await shot(ctx, "awards-tab");

      /* legendary: one unlocked with its foil, the others waiting */
      const foil = (id) =>
        page.evaluate((award) => {
          const el = document.querySelector(`[data-award="${award}"]`);
          el.scrollIntoView({ block: "center" });
          const shape = (node) =>
            getComputedStyle(
              node.querySelector(".award-badge")
            ).getPropertyValue("--shape");
          return {
            classes: [...el.classList],
            turning: getComputedStyle(el, "::before").animationName,
            foil: getComputedStyle(el, "::before").backgroundImage,
            state: el.querySelector(".achievement-state").textContent,
            ownShape: shape(el),
            plainShape: shape(document.querySelector(".achievement.common")),
          };
        }, id);
      const won = await foil("no-miss");
      const open = await foil("games-500");
      ctx.check(
        won.classes.includes("legendary") &&
          won.classes.includes("unlocked") &&
          won.turning === "foil-turn" &&
          /gradient/.test(won.foil) &&
          /^Unlocked /.test(won.state),
        "an unlocked legendary award has its turning foil",
        JSON.stringify(won)
      );
      ctx.check(
        open.classes.includes("locked") &&
          open.turning === "none" &&
          open.state === "15 / 500",
        "a locked legendary award waits quietly and shows how far it is",
        JSON.stringify(open)
      );
      ctx.check(
        won.ownShape !== won.plainShape && won.ownShape === open.ownShape,
        "a legendary badge has a shape of its own, not only a colour"
      );
      await page.emulateMedia({ reducedMotion: "reduce" });
      ctx.check(
        (await foil("no-miss")).turning === "none",
        "the foil stands still for reduced motion"
      );
      await page.emulateMedia({ reducedMotion: null });
      await shot(ctx, "awards-legendary");

      /* the categories: by touch or click, then with the keys */
      const secretTab = page.locator("#award-category-secret");
      await secretTab.scrollIntoViewIfNeeded();
      await press(ctx, secretTab);
      const secrets = await cards(page);
      ctx.check(
        (await selected(page, "secret")) === "true" &&
          (await selected(page, "all")) === "false" &&
          secrets.length >= 6 &&
          secrets.every(({ classes }) => classes.includes("secret")),
        "a category shows its own awards and nothing else",
        `${secrets.length} cards`
      );
      const reach = await page.evaluate(() => {
        const rail = document.querySelector(".award-categories");
        const box = rail.getBoundingClientRect();
        const tab = document
          .querySelector("#award-category-secret")
          .getBoundingClientRect();
        return {
          scrolls: rail.scrollWidth > rail.clientWidth + 1,
          inside: tab.left >= box.left - 1 && tab.right <= box.right + 1,
          tabs: rail.querySelectorAll('[role="tab"]').length,
          counts: [...rail.querySelectorAll(".category-count")].every((el) =>
            /^\d+\/ of \d+$/.test(el.textContent)
          ),
        };
      });
      ctx.check(
        reach.inside && reach.tabs === 11 && reach.counts,
        "every category can be reached and shows its progress",
        JSON.stringify(reach)
      );
      if (compact) {
        ctx.check(
          reach.scrolls,
          "on a small screen the categories scroll sideways"
        );
      }

      const hidden = secrets.filter(({ classes }) =>
        classes.includes("locked")
      );
      const found = secrets.filter(({ classes }) =>
        classes.includes("unlocked")
      );
      ctx.check(
        hidden.length >= 5 &&
          hidden.every(
            ({ id, title, state }) =>
              id === null && title === "???" && state === "Secret"
          ),
        "a locked secret shows question marks and no name",
        JSON.stringify(hidden.slice(0, 2))
      );
      const markup = await page
        .locator(".achievements")
        .evaluate((el) => el.outerHTML);
      ctx.check(
        SECRET_TITLES.every((title) => !markup.includes(title)) &&
          !/\d\s*(times|turns|misses|seconds)/i.test(
            hidden.map(({ text }) => text).join(" ")
          ),
        "nothing in the page gives a locked secret away"
      );
      ctx.check(
        found.length === 1 &&
          found[0].id === "lucky-guess" &&
          found[0].title === "Lucky Guess" &&
          /first two cards/.test(found[0].text),
        "an unlocked secret shows what it was",
        JSON.stringify(found)
      );
      await shot(ctx, "awards-secret");

      if (!ctx.touch) {
        await secretTab.focus();
        await page.keyboard.press("ArrowRight");
        ctx.check(
          (await selected(page, "all")) === "true" &&
            (await page.evaluate(() => document.activeElement.id)) ===
              "award-category-all",
          "the arrow keys walk the categories, round the end"
        );
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("ArrowDown");
        ctx.check(
          (await selected(page, "mastery")) === "true",
          "arrow keys go on to the next category"
        );
        await page.keyboard.press("End");
        const end = await selected(page, "secret");
        await page.keyboard.press("Home");
        ctx.check(
          end === "true" && (await selected(page, "all")) === "true",
          "Home and End jump to the first and the last category"
        );
        await page.keyboard.press("Tab");
        ctx.check(
          await page.evaluate(() =>
            document.activeElement.classList.contains("award-filter")
          ),
          "Tab leaves the categories for the filters"
        );
        await page.keyboard.press("ArrowRight");
        ctx.check(
          (await selected(page, "all")) === "true",
          "the arrow keys only move the categories from the categories"
        );
      } else {
        const journey = page.locator("#award-category-journey");
        await journey.scrollIntoViewIfNeeded();
        await press(ctx, journey);
        ctx.check(
          (await selected(page, "journey")) === "true" &&
            (await cards(page)).every(({ id }) => id !== null),
          "a tap changes the category"
        );
        const first = page.locator("#award-category-all");
        await first.scrollIntoViewIfNeeded();
        await press(ctx, first);
      }

      /* the filters */
      const filter = (name) =>
        page.locator(".award-filter", { hasText: new RegExp(`^${name}$`) });
      await filter("Unlocked").scrollIntoViewIfNeeded();
      await press(ctx, filter("Unlocked"));
      const newest = Math.max(...Object.values(statistics.achievements));
      const shown = await cards(page);
      ctx.check(
        (await filter("Unlocked").getAttribute("aria-pressed")) === "true" &&
          shown.length === ids.length &&
          shown.every(({ classes }) => classes.includes("unlocked")) &&
          statistics.achievements[shown[0].id] === newest &&
          shown[shown.length - 1].id === "first-game",
        "Unlocked shows what is unlocked, the newest first",
        shown.map(({ id }) => id).join(" ")
      );
      await press(ctx, filter("Locked"));
      const locked = await cards(page);
      ctx.check(
        locked.length === all.length - ids.length &&
          locked.every(({ classes }) => classes.includes("locked")),
        "Locked shows the rest",
        `${locked.length} of ${all.length}`
      );
      await press(ctx, filter("All"));
      await checkNoPageOverflow(ctx, "awards tab");

      /* seven boards: the records and the sidebar have room for all */
      await press(ctx, page.locator("#statistics-tab-records"));
      const records = await page.evaluate(() => {
        const panel = document
          .querySelector(".statistics-panel")
          .getBoundingClientRect();
        const heads = [
          ...document.querySelectorAll(".records-table thead th.board"),
        ];
        return {
          boards: heads.length,
          withSpells: heads.filter((el) => /with spells/.test(el.textContent))
            .length,
          cut: heads.filter((el) => {
            const name = el.querySelector(".board-name");
            const box = el.getBoundingClientRect();
            return (
              name.scrollWidth > el.clientWidth + 1 ||
              box.right > panel.right + 1
            );
          }).length,
          sizes: heads
            .map((el) => {
              const name = el.querySelector(".board-name");
              return `${name.textContent} ${name.scrollWidth}/${
                el.clientWidth
              } ${Math.round(el.getBoundingClientRect().right)}/${Math.round(
                panel.right
              )}`;
            })
            .join(", "),
        };
      });
      ctx.check(
        records.boards === 7 && records.withSpells === 3 && records.cut === 0,
        "the records have room for seven boards and mark those with spells",
        JSON.stringify(records)
      );
      await shot(ctx, "awards-records");
      await closeModal(ctx);

      await openSidebar(ctx);
      const sidebar = await page.evaluate(() => {
        const list = document.querySelector(".statistics-container");
        const boards = [...list.querySelectorAll(".difficulty")];
        return {
          boards: boards.length,
          withSpells: list.querySelectorAll('[aria-label="with spells"]')
            .length,
          cut: boards.filter(
            (el) =>
              el.scrollWidth > el.clientWidth + 1 ||
              el.getBoundingClientRect().right >
                list.getBoundingClientRect().right + 1
          ).length,
        };
      });
      ctx.check(
        sidebar.boards === 7 && sidebar.withSpells === 3 && sidebar.cut === 0,
        "the sidebar lists seven boards and marks those with spells",
        JSON.stringify(sidebar)
      );
    },

    /* what the shop and the spells did shows up as awards, paid once */
    async awardsWallet(ctx) {
      const { page } = ctx;
      await seed(page, {
        [WALLET_KEY]: {
          version: 1,
          sparks: 120,
          earned: 480,
          paid: [],
          owned: ["deck:neon"],
          casts: { glimpse: 5 },
        },
      });
      await load(page);

      await page.locator(".achievement-toast").first().waitFor();
      const text = await page.locator(".achievement-toasts").textContent();
      const statistics = await stored(page, STATISTICS_KEY);
      const wallet = await stored(page, WALLET_KEY);
      const expected = ["owned-1", "spell-1", "spell-tier-2", "sparks-500"];
      ctx.check(
        expected.every((id) => id in statistics.achievements) &&
          Object.keys(statistics.achievements).length === expected.length,
        "the wallet unlocks awards for the shop and the spells",
        Object.keys(statistics.achievements).join(" ")
      );
      /* three common awards make 540 earned: over 500, one more award */
      ctx.check(
        wallet.sparks === 120 + 4 * 20 &&
          wallet.earned === 480 + 4 * 20 &&
          wallet.paid.length === 4,
        "each is paid once, also the one the payments themselves unlocked",
        JSON.stringify(wallet)
      );
      ctx.check(
        /Award unlocked/.test(text) && !/already had/.test(text),
        "they are cheered as new, not as back pay",
        text
      );

      await load(page);
      await page.waitForTimeout(500);
      ctx.check(
        JSON.stringify(await stored(page, WALLET_KEY)) ===
          JSON.stringify(wallet) &&
          (await page.locator(".achievement-toast").count()) === 0,
        "a reload pays nothing more"
      );

      await openAwards(ctx);
      const spells = page.locator("#award-category-spells");
      await spells.scrollIntoViewIfNeeded();
      await press(ctx, spells);
      const list = await cards(page);
      ctx.check(
        list.filter(({ classes }) => classes.includes("unlocked")).length ===
          2 &&
          list.some(({ id, state }) => id === "spell-25" && state === "5 / 25"),
        "the awards for spells show the casts of the wallet",
        list.map(({ id, state }) => `${id} ${state}`).join(", ")
      );
      await checkModal(ctx, "awards-spells", ".achievements");
    },
  };
};
