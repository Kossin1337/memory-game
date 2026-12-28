/*
 * Spells and the big boards they belong to.
 *
 *   spells     the bar, every spell with a mouse, a finger and the keyboard,
 *              what is refused, the locked slots, a spell that evolves, a
 *              whole game with spells and a table of two.
 *   spellFit   the three big boards with their bar on this screen.
 *   spellRoom  two pages in one room on a board with spells.
 */
module.exports = (helpers) => {
  const {
    BASE_URL,
    STATISTICS_KEY,
    WALLET_KEY,
    BIG_BOARDS,
    isCompact,
    press,
    settle,
    settleBoard,
    loadDifficulty,
    shot,
    board,
    pairs,
    turns,
    card,
    checkNoPageOverflow,
    checkBoard,
    checkTouchTargets,
    openSidebar,
    openSection,
    waitSidebar,
    sidebarShown,
  } = helpers;

  const HINT_KEY = "memory-game:spell-hint";
  const COSTS = { glimpse: 30, ward: 35, echo: 20, chain: 50, nova: 80 };

  /* a big board, the first-time hint read already unless it is wanted */
  const open = async (ctx, difficultyId, options = {}, page = ctx.page) => {
    const { settings = {}, wallet = {}, hint = false } = options;
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await page.evaluate(
      ([key, read]) =>
        read ? localStorage.setItem(key, "true") : localStorage.removeItem(key),
      [HINT_KEY, !hint]
    );
    await loadDifficulty(page, difficultyId, settings, wallet);
  };

  const spell = (page, id) => page.locator(`.spell[data-spell="${id}"]`);
  const mana = async (page) =>
    Number(await page.locator(".mana-meter").getAttribute("aria-valuenow"));
  const status = async (page) =>
    (await page.locator(".spell-status").textContent()).trim();
  const count = (page, selector) => page.locator(selector).count();
  const stored = (page, key) =>
    page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);

  const hasClass = (page, i, name) =>
    page.evaluate(
      ([index, wanted]) =>
        document.querySelectorAll(".card")[index].classList.contains(wanted),
      [i, name]
    );
  const waitClass = (page, i, name, on = true) =>
    page.waitForFunction(
      ([index, wanted, there]) =>
        document.querySelectorAll(".card")[index].classList.contains(wanted) ===
        there,
      [i, name, on]
    );
  const waitNone = (page, selector, timeout = 6000) =>
    page.waitForFunction((s) => !document.querySelector(s), selector, {
      timeout,
    });

  /* the pairs nobody has found yet, as indexes */
  const hidden = async (page) => {
    const cards = await board(page);
    return (await pairs(page)).filter(([a]) => !cards[a].matched);
  };
  const take = async (ctx, page, pair) => {
    for (const i of pair) await press(ctx, card(page, i));
    await waitClass(page, pair[1], "matched");
  };
  const takeNext = async (ctx, page, times = 1) => {
    for (let i = 0; i < times; i++)
      await take(ctx, page, (await hidden(page))[0]);
  };
  const miss = async (ctx, page) => {
    const [first, second] = await hidden(page);
    await press(ctx, card(page, first[0]));
    await press(ctx, card(page, second[0]));
    return [first[0], second[0]];
  };

  const inside = (page, selector) =>
    page.evaluate((s) => {
      const el = document.querySelector(s);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return (
        r.width > 0 &&
        r.left >= -0.5 &&
        r.top >= -0.5 &&
        r.right <= innerWidth + 0.5 &&
        r.bottom <= innerHeight + 0.5
      );
    }, selector);

  /* the bar and the board share the screen with the header and New Game */
  const checkBar = async (ctx, where) => {
    const { page } = ctx;
    ctx.check(
      await inside(page, ".spell-bar"),
      `the spell bar is on screen (${where})`
    );
    ctx.check(
      await inside(page, ".play-again-button"),
      `New Game is on screen (${where})`
    );
    ctx.check(
      await inside(page, ".navigation-header"),
      `the header is on screen (${where})`
    );
    const clash = await page.evaluate(() => {
      const box = (s) => {
        const el = document.querySelector(s);
        return el && el.getClientRects().length
          ? el.getBoundingClientRect()
          : null;
      };
      const over = (a, b) =>
        a &&
        b &&
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      const bar = [...document.querySelectorAll(".spell, .mana-meter")].map(
        (el) => el.getBoundingClientRect()
      );
      const others = [
        ".board-scroll",
        ".play-again-button",
        ".turn-number",
        ".menu-button",
        ".settings-button",
        ".scoreboard",
        ".live-stats",
      ];
      return others.filter((s) => bar.some((r) => over(r, box(s))));
    });
    ctx.check(
      clash.length === 0,
      `the spell bar covers nothing (${where})`,
      clash.join(" ")
    );
    await checkTouchTargets(ctx, [".spell"], `spells ${where}`);
  };

  /* a card of a pair nobody has found, face down, away from the edges */
  const target = async (page, [rows, cols] = [7, 8]) => {
    const cards = await board(page);
    const free = cards.flatMap(({ matched, flipped }, i) =>
      matched || flipped ? [] : i
    );
    const inner = free.filter((i) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      return row > 0 && row < rows - 1 && col > 0 && col < cols - 1;
    });
    return inner[Math.floor(inner.length / 2)] ?? free[0];
  };

  return {
    async spells(ctx) {
      const { page } = ctx;
      const how = ctx.touch ? "tap" : "click";

      /* ---------- a board without spells shows nothing of them ---------- */
      await loadDifficulty(page, "ultra");
      ctx.check(
        (await count(page, ".spell-bar, .spell, .mana-meter")) === 0 &&
          (await count(page, ".app-content.spellbound")) === 0,
        "a classic board has no spell bar"
      );

      /* ---------- the hint of the first time ---------- */
      await open(ctx, "mega", { hint: true });
      ctx.check(
        await page.locator(".spell-hint").isVisible(),
        "the first time a hint explains the spells"
      );
      await checkBoard(ctx, "mega", "mega with the hint");
      await shot(ctx, "spell-hint");
      await press(ctx, page.locator(".spell-hint-close"));
      ctx.check(
        (await count(page, ".spell-hint")) === 0 &&
          (await stored(page, HINT_KEY)) === true,
        "the hint goes away for good"
      );
      await page.reload({ waitUntil: "load" });
      await page.locator(".spell-bar").waitFor();
      await settleBoard(page);
      await page.waitForTimeout(300);
      ctx.check(
        (await count(page, ".spell-hint")) === 0,
        "the hint does not come back after a reload"
      );

      /* ---------- the bar ---------- */
      await open(ctx, "mega");
      await checkBar(ctx, "mega");
      const meter = await page.evaluate(() => {
        const el = document.querySelector(".mana-meter");
        return {
          role: el.getAttribute("role"),
          now: el.getAttribute("aria-valuenow"),
          max: el.getAttribute("aria-valuemax"),
          text: el.getAttribute("aria-valuetext"),
        };
      });
      ctx.check(
        meter.role === "meter" && meter.now === "30" && meter.max === "100",
        "the mana meter says how full it is",
        JSON.stringify(meter)
      );
      const slots = await page.evaluate(() =>
        [...document.querySelectorAll(".spell")].map((el) => ({
          id: el.dataset.spell,
          tier: el.dataset.tier,
          locked: el.classList.contains("locked"),
          label: el.getAttribute("aria-label"),
        }))
      );
      ctx.check(
        slots.map(({ id }) => id).join() === "glimpse,ward,echo,chain,nova" &&
          slots.every(({ locked, tier }) => !locked && tier === "1"),
        "every owned spell has a button, at tier I",
        JSON.stringify(slots)
      );
      ctx.check(
        slots.every(({ label }) => /mana/i.test(label) && /tier/i.test(label)),
        "a spell button says its cost and tier",
        slots.map(({ label }) => label).join(" | ")
      );
      await shot(ctx, "spell-bar");

      /* ---------- refused ---------- */
      const refused = await spell(page, "chain").evaluate((el) => ({
        why: el.dataset.refused,
        disabled: el.getAttribute("aria-disabled"),
        title: el.getAttribute("title"),
      }));
      ctx.check(
        refused.why === "mana" &&
          refused.disabled === "true" &&
          /mana/i.test(refused.title),
        "a spell that costs too much says so",
        JSON.stringify(refused)
      );
      /* aria-disabled: Playwright would wait for it, a player just presses */
      await (ctx.touch
        ? spell(page, "chain").tap({ force: true })
        : spell(page, "chain").click({ force: true }));
      ctx.check(
        /mana/i.test(await status(page)) &&
          (await mana(page)) === 30 &&
          (await count(page, ".grid-wrapper.aiming")) === 0,
        "pressing it casts nothing and says why",
        await status(page)
      );

      /* ---------- Glimpse, with the pointer ---------- */
      await press(ctx, spell(page, "glimpse"));
      ctx.check(
        (await spell(page, "glimpse").getAttribute("aria-pressed")) ===
          "true" && (await count(page, ".grid-wrapper.aiming")) === 1,
        `a ${how} arms a spell that needs a card`
      );
      ctx.check(
        /pick a card/i.test(await status(page)),
        "an armed spell asks for a card",
        await status(page)
      );
      await shot(ctx, "spell-armed");
      const seen = await target(page);
      await press(ctx, card(page, seen));
      await page.waitForFunction(() => document.querySelector(".card.shown"));
      ctx.check(
        (await count(page, ".card.shown")) === 5 &&
          (await hasClass(page, seen, "shown")),
        "Glimpse shows the card and the four next to it",
        `${await count(page, ".card.shown")} shown`
      );
      ctx.check(
        (await mana(page)) === 0 &&
          (await spell(page, "glimpse").getAttribute("aria-pressed")) ===
            "false",
        "the cast is paid with mana",
        `${await mana(page)} mana`
      );
      ctx.check(
        /Glimpse shows 5 cards/i.test(await status(page)),
        "what a spell did is said in words",
        await status(page)
      );
      ctx.check((await turns(page)) === 0, "a spell is not a turn");
      await page.waitForTimeout(250);
      await shot(ctx, "spell-glimpse");
      await waitNone(page, ".card.shown");
      ctx.check(
        (await board(page)).every(({ flipped }) => !flipped),
        "the cards of a Glimpse turn back"
      );

      /* ---------- mana ---------- */
      await takeNext(ctx, page, 3);
      ctx.check(
        (await mana(page)) === 45,
        "pairs fill the mana, more for matches in a row",
        `${await mana(page)} mana after 10 + 15 + 20`
      );

      /* ---------- putting a spell down ---------- */
      const pressed = () => spell(page, "echo").getAttribute("aria-pressed");
      await press(ctx, spell(page, "echo"));
      const armed = await pressed();
      await page.keyboard.press("Escape");
      const afterEscape = await pressed();
      await press(ctx, spell(page, "echo"));
      await press(ctx, spell(page, "echo"));
      const afterSame = await pressed();
      await press(ctx, spell(page, "echo"));
      await press(ctx, page.locator(".navigation-header"));
      const afterOutside = await pressed();
      ctx.check(
        armed === "true" &&
          afterEscape === "false" &&
          afterSame === "false" &&
          afterOutside === "false" &&
          (await mana(page)) === 45,
        "Escape, the same spell or a press elsewhere puts a spell down",
        JSON.stringify({ armed, afterEscape, afterSame, afterOutside })
      );

      /* ---------- Echo, with the keyboard ---------- */
      const heard = await target(page);
      await card(page, heard).focus();
      await page.keyboard.press("3");
      ctx.check((await pressed()) === "true", "a number key arms a spell");
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.querySelector(".card.lit"));
      const twin = (await pairs(page))
        .find((pair) => pair.includes(heard))
        .find((i) => i !== heard);
      /* the words follow the light, a frame later on a busy device */
      await page
        .waitForFunction(
          () =>
            /^Echo/.test(
              document.querySelector(".spell-status").textContent.trim()
            ),
          null,
          { timeout: 3000 }
        )
        .catch(() => {});
      const said = await status(page);
      const lit = await count(page, ".card.lit");
      /* cards that are found already stay dark */
      ctx.check(
        (await hasClass(page, twin, "lit")) &&
          (await hasClass(page, heard, "echoed")) &&
          lit >= 1 &&
          lit <= 8,
        "Echo lights the row or the column of the twin",
        `${lit} lit`
      );
      ctx.check(
        /^Echo: the twin is in (row|column) \d+\.?$/.test(said),
        "Echo says where the twin is",
        `"${said}"`
      );
      ctx.check(
        (await mana(page)) === 25 &&
          (await board(page)).every(
            ({ flipped, matched }) => !flipped || matched
          ),
        "Echo turns no card over",
        `${await mana(page)} mana`
      );
      await page.waitForTimeout(250);
      await shot(ctx, "spell-echo");

      /* ---------- Ward ---------- */
      await takeNext(ctx, page, 2);
      ctx.check(
        (await count(page, ".card.lit")) === 0,
        "the Echo is over when the turn is"
      );
      const beforeWard = await mana(page);
      await page.keyboard.press("2");
      await page.waitForFunction(() =>
        document.querySelector(".grid-wrapper.warded")
      );
      ctx.check(
        (await mana(page)) === beforeWard - COSTS.ward &&
          /ward/i.test(
            await page.locator(".mana-meter").getAttribute("aria-label")
          ),
        "Ward is cast at once and stands around the board",
        `${beforeWard} -> ${await mana(page)} mana`
      );
      ctx.check(
        (await spell(page, "ward").getAttribute("data-refused")) === "warded",
        "a second Ward waits until the first is used"
      );
      await page.waitForTimeout(300);
      await shot(ctx, "spell-ward");
      const turnsBefore = await turns(page);
      const missed = await miss(ctx, page);
      await waitClass(page, missed[1], "forgiven");
      ctx.check(
        (await count(page, ".card.forgiven")) === 2 &&
          (await count(page, ".card.wrong")) === 0,
        "a miss under a Ward is not shown as a miss"
      );
      ctx.check(
        /ward/i.test(await status(page)),
        "the forgiven miss is said in words",
        await status(page)
      );
      await waitClass(page, missed[0], "flipped", false);
      await waitClass(page, missed[1], "flipped", false);
      ctx.check(
        (await count(page, ".grid-wrapper.warded")) === 0 &&
          (await turns(page)) === turnsBefore + 1,
        "the Ward is used up by the miss"
      );
      const afterWard = await mana(page);
      await takeNext(ctx, page);
      ctx.check(
        (await mana(page)) - afterWard === 30,
        "the streak holds through a forgiven miss",
        `+${(await mana(page)) - afterWard} mana for the next pair`
      );

      /* ---------- Chain Lightning ---------- */
      while ((await mana(page)) < COSTS.chain) await takeNext(ctx, page);
      const beforeChain = await mana(page);
      const found = (await board(page)).filter(({ matched }) => matched).length;
      const struck = (await hidden(page))[0];
      await press(ctx, spell(page, "chain"));
      await press(ctx, card(page, struck[0]));
      await waitClass(page, struck[1], "matched");
      await page.waitForTimeout(120);
      await shot(ctx, "spell-chain");
      ctx.check(
        (await hasClass(page, struck[0], "matched")) &&
          (await board(page)).filter(({ matched }) => matched).length ===
            found + 2,
        "Chain Lightning finds the pair of the card"
      );
      ctx.check(
        (await mana(page)) <= beforeChain - COSTS.chain + 30 &&
          /Chain Lightning found/i.test(await status(page)),
        "and it is paid and said",
        `${beforeChain} -> ${await mana(page)} mana, "${await status(page)}"`
      );

      /* ---------- Supernova ---------- */
      while ((await mana(page)) < COSTS.nova) await takeNext(ctx, page);
      const dark = (await board(page)).filter(({ matched }) => !matched).length;
      await card(page, (await hidden(page))[0][0]).focus();
      await page.keyboard.press("5");
      await page.waitForFunction(() => document.querySelector(".card.shown"));
      ctx.check(
        (await count(page, ".card.shown")) === dark,
        "Supernova shows every hidden card",
        `${await count(page, ".card.shown")} of ${dark}`
      );
      await page.waitForTimeout(150);
      await shot(ctx, "spell-nova");
      await waitNone(page, ".card.shown");
      ctx.check(
        (await board(page)).filter(
          ({ flipped, matched }) => flipped && !matched
        ).length === 0,
        "and they all turn back"
      );

      /* ---------- the game is won and remembered with its spells ---------- */
      for (const pair of await hidden(page)) await take(ctx, page, pair);
      await page.locator(".game-finished").waitFor();
      const wallet = await stored(page, WALLET_KEY);
      ctx.check(
        ["glimpse", "ward", "echo", "chain", "nova"].every(
          (id) => wallet.casts[id] === 1
        ),
        "every cast is counted for the spell",
        JSON.stringify(wallet.casts)
      );
      const statistics = await stored(page, STATISTICS_KEY);
      ctx.check(
        statistics?.mega?.games === 1,
        "a game on a big board is recorded",
        JSON.stringify(statistics?.mega)
      );
      /* the awards read the casts of the game: one for the first spell */
      ctx.check(
        "spell-1" in (statistics?.achievements ?? {}),
        "casting a spell unlocks its award",
        Object.keys(statistics?.achievements ?? {}).join(" ")
      );
      await shot(ctx, "spell-won");

      /* ---------- spells that are not owned ---------- */
      await open(ctx, "mega", { wallet: { owned: [] } });
      ctx.check(
        (await count(page, ".spell.locked")) === 3 &&
          (await count(page, ".spell:not(.locked)")) === 2,
        "spells that are not owned are locked slots",
        `${await count(page, ".spell.locked")} locked`
      );
      await checkBar(ctx, "locked slots");
      await page.evaluate(() => {
        window.__shop = [];
        window.addEventListener("memory-game:open-shop", (event) =>
          window.__shop.push(event.detail)
        );
      });
      await press(ctx, spell(page, "echo"));
      await page.waitForTimeout(100);
      ctx.check(
        (await page.evaluate(() => window.__shop.join())) === "spell:echo",
        "a locked slot asks for the shop",
        await page.evaluate(() => window.__shop.join())
      );
      await page.keyboard.press("Escape");
      await page.keyboard.press("5");
      ctx.check(
        (await mana(page)) === 30 && (await count(page, ".card.shown")) === 0,
        "a spell that is not owned can not be cast"
      );
      await shot(ctx, "spell-locked");

      /* ---------- a spell evolves ---------- */
      await open(ctx, "mega", { wallet: { casts: { glimpse: 4 } } });
      ctx.check(
        (await spell(page, "glimpse").getAttribute("data-tier")) === "1",
        "four casts are still tier I"
      );
      await press(ctx, spell(page, "glimpse"));
      await press(ctx, card(page, await target(page)));
      await page.locator(".spell-evolved").waitFor();
      ctx.check(
        (await count(page, ".card.shown")) === 5,
        "the cast that makes it grow is still the old tier"
      );
      await page.waitForTimeout(400);
      await shot(ctx, "spell-evolved");
      ctx.check(
        (await spell(page, "glimpse").getAttribute("data-tier")) === "2" &&
          (await stored(page, WALLET_KEY)).casts.glimpse === 5,
        "the fifth cast makes Glimpse tier II"
      );
      ctx.check(
        await inside(page, ".spell-evolved"),
        "the news of it fits the screen"
      );
      await page.reload({ waitUntil: "load" });
      await page.locator(".spell-bar").waitFor();
      await settleBoard(page);
      ctx.check(
        (await spell(page, "glimpse").getAttribute("data-tier")) === "2",
        "and it is still tier II after a reload"
      );
      await page.waitForTimeout(400);
      await press(ctx, spell(page, "glimpse"));
      await press(ctx, card(page, await target(page)));
      await page.waitForFunction(() => document.querySelector(".card.shown"));
      ctx.check(
        (await count(page, ".card.shown")) === 9 &&
          (await count(page, ".spell-evolved")) === 0,
        "tier II shows all eight around the card",
        `${await count(page, ".card.shown")} shown`
      );

      /* ---------- two at one table ---------- */
      await open(ctx, "mega", {
        settings: {
          playerCount: 2,
          players: [
            { name: "Ann", color: "blue" },
            { name: "Ben", color: "orange" },
          ],
        },
      });
      await page.locator(".scoreboard").waitFor();
      await checkBar(ctx, "two players");
      await checkNoPageOverflow(ctx, "two players with spells");
      await checkBoard(ctx, "mega", "mega with two players");
      await press(ctx, spell(page, "glimpse"));
      await press(ctx, card(page, await target(page)));
      await page.waitForFunction(() => document.querySelector(".card.shown"));
      const ann = await mana(page);
      await waitNone(page, ".card.shown");
      const first = await miss(ctx, page);
      await waitClass(page, first[0], "flipped", false);
      await waitClass(page, first[1], "flipped", false);
      const ben = await mana(page);
      ctx.check(
        ann === 0 && ben === 30,
        "every player at the table has mana of their own",
        `Ann ${ann}, Ben ${ben}`
      );
      await takeNext(ctx, page);
      await press(ctx, spell(page, "ward"));
      await page.waitForFunction(() =>
        document.querySelector(".grid-wrapper.warded")
      );
      const second = await miss(ctx, page);
      await waitClass(page, second[1], "forgiven");
      await waitClass(page, second[0], "flipped", false);
      await waitClass(page, second[1], "flipped", false);
      const current = await page.evaluate(() =>
        [...document.querySelectorAll(".score")].findIndex((el) =>
          el.classList.contains("current")
        )
      );
      ctx.check(
        current === 1,
        "a forgiven miss does not pass the turn",
        `seat ${current} plays`
      );
      await shot(ctx, "spell-table");

      /* ---------- without motion ---------- */
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(ctx, "mega", { settings: { effects: "off" } });
      await press(ctx, spell(page, "glimpse"));
      await press(ctx, card(page, await target(page)));
      await page.waitForFunction(() => document.querySelector(".card.shown"));
      ctx.check(
        (await count(page, ".card.shown")) === 5,
        "spells work without motion and without effects"
      );
      await waitNone(page, ".card.shown");
      await page.emulateMedia({ reducedMotion: null });
    },

    async spellFit(ctx) {
      const { page } = ctx;
      const sizes = {};
      for (const difficultyId of BIG_BOARDS) {
        await open(ctx, difficultyId, { hint: true });
        await checkBoard(ctx, difficultyId, `${difficultyId} with the hint`);
        await press(ctx, page.locator(".spell-hint-close"));
        await page.waitForTimeout(350);
        await settleBoard(page);
        await checkNoPageOverflow(ctx, difficultyId);
        await checkBoard(ctx, difficultyId);
        await checkBar(ctx, difficultyId);

        const look = await page.evaluate(() => {
          const wrapper = document.querySelector(".grid-wrapper");
          const r = (s) => {
            const b = document.querySelector(s).getBoundingClientRect();
            return [b.left, b.top].map(Math.round).join();
          };
          return {
            size: document.querySelector(".card").offsetWidth,
            scroll: wrapper.dataset.scroll || "",
            hints: document.querySelectorAll(".scroll-more.on").length,
            header: r(".navigation-header"),
            bar: r(".spell-bar"),
            button: r(".play-again-button"),
          };
        });
        sizes[difficultyId] = `${look.size}px${
          look.scroll ? ` scroll ${look.scroll}` : ""
        }`;

        if (look.scroll) {
          ctx.check(
            look.hints === 1,
            `a board that scrolls shows where there is more (${difficultyId})`,
            `${look.hints} hints`
          );
          /* the far end: a finger gets every card, the rest stays put */
          const last = (await count(page, ".card")) - 1;
          await press(ctx, card(page, last));
          await waitClass(page, last, "flipped");
          const after = await page.evaluate(() => {
            const r = (s) => {
              const b = document.querySelector(s).getBoundingClientRect();
              return [b.left, b.top].map(Math.round).join();
            };
            const scroller = document.querySelector(".board-scroll");
            return {
              moved: scroller.scrollLeft + scroller.scrollTop,
              page: scrollX + scrollY,
              header: r(".navigation-header"),
              bar: r(".spell-bar"),
              button: r(".play-again-button"),
            };
          });
          ctx.check(
            after.moved > 0 &&
              after.page === 0 &&
              after.header === look.header &&
              after.bar === look.bar &&
              after.button === look.button,
            `the board scrolls and everything else stays (${difficultyId})`,
            JSON.stringify(after)
          );
          /* a spell at the far end lands on the cards it is cast on */
          await press(ctx, spell(page, "glimpse"));
          await press(ctx, card(page, last - 1));
          await page.waitForFunction(() =>
            document.querySelector(".card.shown")
          );
          ctx.check(
            await hasClass(page, last - 1, "shown"),
            `a spell is cast on a card of the far end (${difficultyId})`
          );
          await page.waitForTimeout(200);
          await shot(ctx, `spellfit-${difficultyId}-far`);
          await waitNone(page, ".card.shown");
        } else {
          await shot(ctx, `spellfit-${difficultyId}`);
        }
      }
      ctx.check(true, `card sizes: ${JSON.stringify(sizes)}`);
      console.log(`  [spellFit] ${ctx.device}: ${JSON.stringify(sizes)}`);
    },

    async spellRoom(ctx) {
      const guest = ctx.page;
      const names = (name) => ({
        playerCount: 1,
        players: [{ name, color: "blue" }],
      });
      await open(ctx, "mega", { settings: names("Gustav") });

      const host = await guest.context().newPage();
      host.setDefaultTimeout(6000);
      const errors = [];
      host.on("pageerror", (error) => errors.push(error.message));
      const at = (page) => ({ ...ctx, page });
      await host.goto(BASE_URL, { waitUntil: "load" });
      await host.waitForFunction(
        () => document.querySelectorAll(".card").length === 56
      );
      await settleBoard(host);
      await host.waitForTimeout(300);

      const players = async (page) => {
        await openSidebar(at(page));
        await openSection(at(page), "PLAYERS");
        await page.locator(".players-box").waitFor();
        await settle(page, ".players-box");
      };
      await players(host);
      await press(ctx, host.locator(".players-box .together-button"));
      await host.locator(".play-together").waitFor();
      await host.locator(".room-name").fill("Hana");
      await press(ctx, host.locator(".create-room"));
      await host.locator(".play-together .code").waitFor();
      const code = (
        await host.locator(".play-together .code").textContent()
      ).replace(/\s/g, "");

      await guest.bringToFront();
      await players(guest);
      await press(ctx, guest.locator(".players-box .together-button"));
      await guest.locator(".play-together").waitFor();
      await guest.locator(".room-code-input").fill(code);
      await press(ctx, guest.locator(".join-room"));
      await guest.locator(".play-together .room-seats li").nth(1).waitFor();
      await host.bringToFront();
      await host.locator(".play-together .room-seats li").nth(1).waitFor();
      await press(ctx, host.locator(".start-room"));
      for (const page of [host, guest]) {
        await page.locator(".modal-content").waitFor({ state: "detached" });
        await page.locator(".scoreboard").waitFor();
        await page.waitForFunction(
          () =>
            document.querySelectorAll(".card").length === 56 &&
            !document.querySelector(".card.flipped, .card.matched")
        );
        await waitSidebar(page, !(await isCompact(page)));
        if ((await isCompact(page)) && (await sidebarShown(page))) {
          await page.keyboard.press("Escape");
          await waitSidebar(page, false);
        }
        await page.locator(".spell-bar").waitFor();
      }
      ctx.check(true, "a room on a big board has the spell bar on both pages");

      /* the host plays first: its spell shows on both pages */
      ctx.check(
        (await spell(guest, "glimpse").getAttribute("data-refused")) === "turn",
        "a guest can not cast when it is not its turn",
        await spell(guest, "glimpse").getAttribute("data-refused")
      );
      await press(at(host), spell(host, "glimpse"));
      const seen = await target(host);
      await press(at(host), card(host, seen));
      for (const page of [host, guest]) {
        await page.waitForFunction(
          () => document.querySelectorAll(".card.shown").length === 5
        );
      }
      ctx.check(true, "the host's Glimpse shows the same cards to the guest");
      ctx.check(
        (await mana(host)) === 0 && (await mana(guest)) === 30,
        "every page shows the mana of its own seat",
        `host ${await mana(host)}, guest ${await mana(guest)}`
      );
      for (const page of [host, guest]) await waitNone(page, ".card.shown");
      ctx.check(true, "the cards turn back on both pages");

      /* a miss passes the turn, then the guest casts */
      const missed = await miss(at(host), host);
      for (const page of [host, guest]) {
        await waitClass(page, missed[0], "flipped", false);
        await waitClass(page, missed[1], "flipped", false);
      }
      await guest.bringToFront();
      await guest.waitForFunction(
        () =>
          !document.querySelector('.spell[data-spell="echo"]').dataset.refused
      );
      const heard = await target(guest);
      await card(guest, heard).focus();
      await guest.keyboard.press("3");
      await guest.keyboard.press("Enter");
      for (const page of [guest, host]) {
        await page.waitForFunction(() => document.querySelector(".card.lit"));
      }
      ctx.check(
        (await count(guest, ".card.lit")) === (await count(host, ".card.lit")),
        "the guest's Echo lights the same cards on both pages",
        `${await count(guest, ".card.lit")} / ${await count(host, ".card.lit")}`
      );
      ctx.check(
        (await mana(guest)) === 10,
        "the host takes the mana of a guest's spell",
        `${await mana(guest)} mana`
      );
      await guest.waitForTimeout(250);
      await shot(ctx, "spell-room-guest");
      await take(at(guest), guest, (await hidden(guest))[0]);
      await host.waitForFunction(
        () => document.querySelectorAll(".card.matched").length === 2
      );
      ctx.check(
        (await mana(guest)) === 20 && (await count(host, ".card.lit")) === 0,
        "the room goes on after the spell",
        `${await mana(guest)} mana`
      );
      const wallet = await stored(guest, WALLET_KEY);
      ctx.check(
        wallet.casts.glimpse === 1 && wallet.casts.echo === 1,
        "a page counts the casts of its own seat only",
        JSON.stringify(wallet.casts)
      );
      ctx.check(errors.length === 0, "no errors on the host", errors.join());
      await host.close();
    },
  };
};
