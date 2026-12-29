/*
 * Several players: pass-and-play on one device and a room between two pages
 * of the same browser.
 */
module.exports = (helpers) => {
  const {
    BASE_URL,
    DIFFICULTIES,
    isCompact,
    press,
    settle,
    loadDifficulty,
    shot,
    board,
    pairs,
    card,
    checkNoPageOverflow,
    checkBoard,
    checkTouchTargets,
    sidebarShown,
    waitSidebar,
    openSidebar,
    openSection,
    checkModal,
  } = helpers;

  const NAMES = ["Ann", "Bartholomew", "Cy", "Dee"];
  const COLORS = ["blue", "orange", "green", "pink"];
  /* the longest names there can be, the widest letters */
  const WIDE = ["WWWWWWWWWWWW", "MMMMMMMMMMMM", "Wilhelmina M", "QQQQQQQQQQQQ"];

  const seats = (names) => names.map((name, i) => ({ name, color: COLORS[i] }));

  const table = (playerCount, names = NAMES) => ({
    playerCount,
    players: seats(names),
  });

  /* what the scoreboard says */
  const scores = (page) =>
    page.evaluate(() => ({
      names: [...document.querySelectorAll(".score .score-text")].map((el) =>
        el.textContent.trim()
      ),
      pairs: [...document.querySelectorAll(".score .score-pairs")].map((el) =>
        Number(el.textContent)
      ),
      current: [...document.querySelectorAll(".score")].findIndex((el) =>
        el.classList.contains("current")
      ),
      status: (
        document.querySelector(".turn-status")?.textContent || ""
      ).trim(),
    }));

  const waitStatus = (page, text) =>
    page.waitForFunction(
      (wanted) =>
        (document.querySelector(".turn-status")?.textContent || "").trim() ===
        wanted,
      text
    );

  const waitCard = (page, i, state) =>
    page.waitForFunction(
      ([index, wanted]) => {
        const el = document.querySelectorAll(".card")[index];
        const up =
          el.classList.contains("flipped") || el.classList.contains("matched");
        return wanted === "up" ? up : !up;
      },
      [i, state]
    );

  const flip = async (ctx, page, i) => {
    await press(ctx, card(page, i));
    await waitCard(page, i, "up");
  };

  const take = async (ctx, page, pair) => {
    for (const i of pair) await flip(ctx, page, i);
    await page.waitForFunction(
      (index) =>
        document.querySelectorAll(".card")[index].classList.contains("matched"),
      pair[1]
    );
  };

  /* two cards that do not match: they turn back and the turn passes */
  const miss = async (ctx, page, a, b) => {
    await flip(ctx, page, a);
    await flip(ctx, page, b);
    await waitCard(page, a, "down");
    await waitCard(page, b, "down");
  };

  const closeSidebar = async (ctx, page = ctx.page) => {
    if (!(await isCompact(page)) || !(await sidebarShown(page))) return;
    await page.keyboard.press("Escape");
    if (await waitSidebar(page, false)) return;
    await press(ctx, page.locator(".menu-button"));
    await waitSidebar(page, false);
  };

  const rect = (page, selector) =>
    page.evaluate((s) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height].map((n) => Math.round(n));
    }, selector);

  /* everything of the game screen that a solo player sees */
  const soloLook = async (page) => ({
    header: await rect(page, ".game-navigation"),
    title: await rect(page, ".navigation-header"),
    board: await rect(page, ".grid-wrapper"),
    card: await rect(page, ".card"),
    turns: await rect(page, ".turns-counter"),
    button: await rect(page, ".play-again-button"),
    scoreboard: await page.locator(".scoreboard").count(),
    banner: await page.locator(".turn-banner").count(),
    tinted: await page.locator("[data-player-color]:not(.sidebar *)").count(),
    shared: await page.locator(".app-content.shared").count(),
  });

  const players = async (ctx, page = ctx.page) => {
    await openSidebar({ ...ctx, page });
    await openSection({ ...ctx, page }, "PLAYERS");
    await page.locator(".players-box").waitFor();
    await settle(page, ".players-box");
  };

  /* the scoreboard and the buttons around the board with a full table */
  const checkTable = async (ctx, where) => {
    const { page } = ctx;
    const { width, height } = page.viewportSize();
    const data = await page.evaluate(() => {
      const box = (el) => {
        const r = el.getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.bottom };
      };
      const hit = (el) => {
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(
          r.left + r.width / 2,
          r.top + r.height / 2
        );
        return !!top && (el === top || el.contains(top));
      };
      const chips = [...document.querySelectorAll(".score")];
      const names = [...document.querySelectorAll(".score .score-text")];
      const status = document.querySelector(".turn-status");
      const button = document.querySelector(".play-again-button");
      const grid = document.querySelector(".card-grid");
      return {
        chips: chips.map(box),
        chipsHit: chips.every(hit),
        /* a short name needs less room than a long one */
        names: names.map((el) => [el.clientWidth, el.scrollWidth]),
        numbers: [...document.querySelectorAll(".score .score-pairs")].map(
          (el) => el.scrollWidth - el.clientWidth
        ),
        status: box(status),
        statusText: status.textContent.trim(),
        statusCut: status.scrollWidth - status.clientWidth,
        button: box(button),
        buttonHit: hit(button),
        /* of a board that scrolls, the part that shows */
        grid: (() => {
          const all = box(grid);
          const scroller = document.querySelector(".board-scroll");
          if (!document.querySelector(".grid-wrapper")?.dataset.scroll)
            return all;
          const view = box(scroller);
          return {
            l: Math.max(all.l, view.l),
            t: Math.max(all.t, view.t),
            r: Math.min(all.r, view.r),
            b: Math.min(all.b, view.b),
          };
        })(),
        font: Math.min(
          ...names.map((el) => parseFloat(getComputedStyle(el).fontSize))
        ),
      };
    });

    const inside = (b) =>
      b.l >= -0.5 && b.t >= -0.5 && b.r <= width + 0.5 && b.b <= height + 0.5;
    const apart = (a, b) =>
      a.r <= b.l + 0.5 ||
      b.r <= a.l + 0.5 ||
      a.b <= b.t + 0.5 ||
      b.b <= a.t + 0.5;

    ctx.check(
      data.chips.length === 4 && data.chips.every(inside),
      `every player is on screen (${where})`,
      JSON.stringify(data.chips)
    );
    const overlapping = data.chips.some((a, i) =>
      data.chips.some((b, j) => i < j && !apart(a, b))
    );
    ctx.check(!overlapping, `players do not overlap (${where})`);
    ctx.check(
      data.chips.every((chip) => apart(chip, data.grid)) &&
        apart(data.status, data.grid),
      `the scoreboard does not cover the board (${where})`,
      JSON.stringify({ chips: data.chips, grid: data.grid })
    );
    ctx.check(data.chipsHit, `nothing covers the scoreboard (${where})`);
    ctx.check(
      data.names.every(([shown, whole]) => shown >= Math.min(whole, 24)) &&
        data.font >= 11,
      `names stay readable (${where})`,
      `widths ${data.names.map((n) => n.join("/")).join(" ")}, font ${data.font}px`
    );
    ctx.check(
      data.numbers.every((extra) => extra <= 1),
      `scores are not cut off (${where})`,
      data.numbers.join(" ")
    );
    ctx.check(
      inside(data.status) && data.statusText.length > 0,
      `the turn line is on screen (${where})`,
      JSON.stringify(data.status)
    );
    ctx.check(
      data.statusCut <= 1,
      `the turn line is not cut off (${where})`,
      `${data.statusCut}px`
    );
    ctx.check(
      inside(data.button) && data.buttonHit,
      `New Game stays on screen (${where})`,
      JSON.stringify(data.button)
    );
    ctx.check(
      apart(data.button, data.grid) &&
        data.chips.every((chip) => apart(chip, data.button)),
      `New Game is clear of the board and the players (${where})`
    );
  };

  return {
    /* 2 and 4 players on one device, to the end */
    async multiplayer(ctx) {
      const { page } = ctx;

      await loadDifficulty(page, "easy");
      const before = await soloLook(page);
      ctx.check(
        before.scoreboard === 0 && before.shared === 0 && before.tinted === 0,
        "a solo game has no scoreboard",
        JSON.stringify(before)
      );

      /* the section in the sidebar */
      await players(ctx);
      const pressed = await page
        .locator(".player-count .count[aria-pressed=true]")
        .getAttribute("aria-label");
      ctx.check(pressed === "1 player", "one player by default", pressed);
      ctx.check(
        (await page.locator(".player-row").count()) === 1 &&
          (await page.locator(".name-input").inputValue()) === "Player 1",
        "the first player is called Player 1"
      );
      await checkTouchTargets(
        ctx,
        [".players-box button", ".players-box input"],
        "players section"
      );
      await press(ctx, page.locator('.count[aria-label="2 players"]'));
      await page.locator(".player-row").nth(1).waitFor();

      /* names: typed, cleaned, never empty */
      const first = page.locator(".name-input").nth(0);
      const second = page.locator(".name-input").nth(1);
      await first.fill("  Ann  ");
      await second.fill("Bartholomew the Third");
      await second.press("Enter");
      ctx.check(
        (await second.inputValue()) === "Bartholomew",
        "a name is cut to 12 characters",
        await second.inputValue()
      );
      await second.fill("");
      await second.press("Enter");
      ctx.check(
        (await second.inputValue()) === "Player 2",
        "a name is never empty",
        await second.inputValue()
      );
      await second.fill("Ben");
      await second.press("Enter");

      /* a colour is taken by one player only */
      const colours = () =>
        page.evaluate(() =>
          [...document.querySelectorAll(".player-row")].map((el) =>
            el.getAttribute("data-player-color")
          )
        );
      const [was] = await colours();
      await press(ctx, page.locator(".color-button").nth(0));
      const now = await colours();
      ctx.check(
        now[0] !== was && now[0] !== now[1],
        "a player can change colour, never to the one of another",
        now.join(" ")
      );
      await shot(ctx, "players-section");
      await closeSidebar(ctx);

      /* the scoreboard */
      await page.locator(".scoreboard").waitFor();
      let seen = await scores(page);
      ctx.check(
        seen.names.join() === "Ann,Ben" && seen.pairs.join() === "0,0",
        "the scoreboard shows every player",
        JSON.stringify(seen)
      );
      ctx.check(
        seen.current === 0 && seen.status === "Ann's turn",
        "the first player starts",
        JSON.stringify(seen)
      );
      const live = await page.evaluate(() => {
        const el = document.querySelector(".turn-status");
        return [
          el.getAttribute("aria-live"),
          el.getAttribute("role"),
          document.querySelector(".score.current").getAttribute("aria-current"),
          document.querySelector(".scoreboard").getAttribute("aria-label"),
        ];
      });
      ctx.check(
        live[0] === "polite" && live[1] === "status" && live[2] === "true",
        "turns are announced politely",
        live.join(" ")
      );
      const tint = await page.evaluate(() => [
        document
          .querySelector(".grid-wrapper")
          .getAttribute("data-player-color"),
        document
          .querySelector(".score.current")
          .getAttribute("data-player-color"),
      ]);
      ctx.check(
        tint[0] === now[0] && tint[1] === now[0],
        "the board carries the colour of the player in turn",
        tint.join(" ")
      );

      /* a match scores and the same player goes again */
      const found = await pairs(page);
      await take(ctx, page, found[0]);
      seen = await scores(page);
      ctx.check(
        seen.pairs.join() === "1,0" && seen.current === 0,
        "a match scores and the player goes again",
        JSON.stringify(seen)
      );
      const owner = await card(page, found[0][0]).getAttribute(
        "data-player-color"
      );
      ctx.check(
        owner === now[0],
        "a found pair keeps the colour of its finder"
      );

      /* a miss passes the turn once the cards are back */
      await flip(ctx, page, found[1][0]);
      await flip(ctx, page, found[2][0]);
      seen = await scores(page);
      ctx.check(
        seen.current === 0,
        "the turn waits until the cards turn back",
        JSON.stringify(seen)
      );
      await press(ctx, card(page, found[3][0]));
      await page.waitForTimeout(250);
      ctx.check(
        !(await board(page))[found[3][0]].flipped,
        "no third card while two are shown"
      );
      await waitCard(page, found[1][0], "down");
      await waitStatus(page, "Ben's turn");
      seen = await scores(page);
      ctx.check(
        seen.current === 1 && seen.pairs.join() === "1,0",
        "a miss passes the turn",
        JSON.stringify(seen)
      );
      const focus = await page.evaluate(() => {
        const el = document.activeElement;
        return !el || el === document.body || el.classList.contains("card");
      });
      ctx.check(focus, "the announcement does not take the focus");
      ctx.check(
        (await page.locator(".turn-banner").count()) <= 1 &&
          (await page.evaluate(() => {
            const el = document.querySelector(".turn-banner");
            return !el || getComputedStyle(el).pointerEvents === "none";
          })),
        "the turn banner never takes a tap"
      );
      await shot(ctx, "players-2");

      /* Ben takes three, misses, Ann takes the last two: 3 to 3 */
      await take(ctx, page, found[1]);
      await take(ctx, page, found[2]);
      await take(ctx, page, found[3]);
      await miss(ctx, page, found[4][0], found[5][0]);
      await waitStatus(page, "Ann's turn");
      await take(ctx, page, found[4]);
      await take(ctx, page, found[5]);

      await page.locator(".game-finished").waitFor();
      await page.locator(".player-ranking").waitFor();
      await settle(page, ".modal-content");
      const tie = await page.evaluate(() => ({
        title: document.querySelector(".player-ranking .title").textContent,
        winners: document.querySelectorAll(".rank.winner").length,
        rows: document.querySelectorAll(".rank").length,
        places: [...document.querySelectorAll(".rank .place")].map((el) =>
          el.textContent.trim()
        ),
        solo: !!document
          .querySelector(".game-finished")
          .textContent.match(/congratulations/i),
      }));
      ctx.check(
        /^tie/i.test(tie.title) &&
          tie.title.includes("Ann") &&
          tie.title.includes("Ben"),
        "a tie is called a tie",
        tie.title
      );
      ctx.check(
        tie.winners === 2 && tie.rows === 2 && tie.places.join() === "1,1",
        "both share the first place",
        JSON.stringify(tie)
      );
      ctx.check(!tie.solo, "the summary does not congratulate one player");
      seen = await scores(page);
      ctx.check(
        seen.pairs.join() === "3,3" && /^tie/i.test(seen.status),
        "scores add up to the pairs of the board",
        JSON.stringify(seen)
      );
      await checkModal(ctx, "players-tie", ".player-ranking");

      /* the names are still there after a reload */
      await page.reload({ waitUntil: "load" });
      await page.locator(".scoreboard").waitFor();
      await page.waitForFunction(
        () => document.querySelectorAll(".card").length === 12
      );
      seen = await scores(page);
      ctx.check(
        seen.names.join() === "Ann,Ben" && seen.pairs.join() === "0,0",
        "players and names survive a reload",
        JSON.stringify(seen)
      );
      const kept = await page.evaluate(() =>
        document.querySelector(".score").getAttribute("data-player-color")
      );
      ctx.check(kept === now[0], "colours survive a reload", kept);

      /* four players, through the dialog */
      await players(ctx);
      await press(ctx, page.locator(".players-box .together-button"));
      await checkModal(ctx, "play-together", ".play-together");
      const honest = await page.locator(".play-together .limits").textContent();
      ctx.check(
        /this browser/i.test(honest) && /server/i.test(honest),
        "the dialog says what rooms can not do",
        honest
      );
      await press(
        ctx,
        page.locator(
          '.pass-and-play button[aria-label="4 players on this device"]'
        )
      );
      await page.locator(".modal-content").waitFor({ state: "detached" });
      ctx.check(
        await waitSidebar(page, !(await isCompact(page))),
        "choosing players in the dialog shows the board"
      );
      await page.waitForFunction(
        () => document.querySelectorAll(".score").length === 4
      );
      await helpers.settleBoard(page);
      seen = await scores(page);
      ctx.check(
        seen.names.join() === "Ann,Ben,Player 3,Player 4",
        "new players get a default name",
        seen.names.join()
      );

      /* everybody finds one pair and misses, then the first takes the rest */
      const deal = await pairs(page);
      const last = [deal[4][0], deal[5][0]];
      for (let seat = 0; seat < 4; seat++) {
        await take(ctx, page, deal[seat]);
        await miss(ctx, page, ...last);
        await page.waitForFunction(
          (next) =>
            [...document.querySelectorAll(".score")].findIndex((el) =>
              el.classList.contains("current")
            ) === next,
          (seat + 1) % 4
        );
      }
      seen = await scores(page);
      ctx.check(
        seen.pairs.join() === "1,1,1,1" && seen.status === "Ann's turn",
        "turns go round the table",
        JSON.stringify(seen)
      );
      await take(ctx, page, deal[4]);
      await take(ctx, page, deal[5]);
      await page.locator(".player-ranking").waitFor();
      await settle(page, ".modal-content");
      const end = await page.evaluate(() => ({
        title: document.querySelector(".player-ranking .title").textContent,
        winner: [...document.querySelectorAll(".rank.winner .name")].map((el) =>
          el.textContent.trim()
        ),
        names: [...document.querySelectorAll(".rank .name")].map((el) =>
          el.textContent.trim()
        ),
        pairs: [...document.querySelectorAll(".rank .pairs")].map((el) =>
          parseInt(el.textContent, 10)
        ),
        places: [...document.querySelectorAll(".rank .place")].map((el) =>
          el.textContent.trim()
        ),
      }));
      ctx.check(
        end.title === "Ann wins" && end.winner.join() === "Ann",
        "the summary names the winner",
        JSON.stringify(end)
      );
      ctx.check(
        end.pairs.join() === "3,1,1,1" &&
          end.pairs.reduce((a, b) => a + b, 0) === 6 &&
          end.places.join() === "1,2,2,2",
        "the ranking adds up and shares places",
        JSON.stringify(end)
      );
      await checkModal(ctx, "players-summary", ".player-ranking");

      /* play again keeps the table */
      await press(
        ctx,
        page.locator(".game-finished button", { hasText: /play again/i })
      );
      await page.locator(".modal-content").waitFor({ state: "detached" });
      await page.waitForFunction(
        () => !document.querySelector(".card.matched, .card.flipped")
      );
      seen = await scores(page);
      ctx.check(
        seen.pairs.join() === "0,0,0,0" && seen.current === 0,
        "a new game starts at nil with the first player",
        JSON.stringify(seen)
      );

      /* back to one player: the screen of a solo game */
      await players(ctx);
      await press(ctx, page.locator('.count[aria-label="1 player"]'));
      await page.locator(".scoreboard").waitFor({ state: "detached" });
      await closeSidebar(ctx);
      await helpers.settleBoard(page);
      await page.waitForTimeout(300);
      const after = await soloLook(page);
      ctx.check(
        JSON.stringify(after) === JSON.stringify(before),
        "one player again looks like a solo game",
        `${JSON.stringify(before)} / ${JSON.stringify(after)}`
      );
      const stored = await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)),
        helpers.PREFERENCES_KEY
      );
      ctx.check(
        stored.playerCount === 1 && stored.players[0].name === "Ann",
        "the names are kept for the next time",
        JSON.stringify(stored.players)
      );
    },

    /* a full table on every board: nothing is pushed off the screen */
    async multiplayerFit(ctx) {
      const { page } = ctx;
      for (const difficultyId of Object.keys(DIFFICULTIES)) {
        await loadDifficulty(page, difficultyId, table(4, WIDE));
        await page.locator(".scoreboard").waitFor();
        const where = `${difficultyId}, 4 players`;
        await checkNoPageOverflow(ctx, where);
        await checkBoard(ctx, difficultyId, where);
        await checkTable(ctx, where);
        await checkTouchTargets(ctx, [".play-again-button"], where);
        if (difficultyId === "easy" || difficultyId === "ultra")
          await shot(ctx, `players-4-${difficultyId}`);
      }

      /* light mode and a neon theme, with a pair found and a turn passed */
      for (const look of [
        { theme: "blue", mode: "light" },
        { theme: "neon-pink", mode: "dark" },
      ]) {
        await loadDifficulty(page, "casual", { ...table(4), ...look });
        const found = await pairs(page);
        await take(ctx, page, found[0]);
        await miss(ctx, page, found[1][0], found[2][0]);
        await waitStatus(page, "Bartholomew's turn");
        const where = `${look.theme} ${look.mode}`;
        /* the colours of the chips fade from one player to the next */
        await page.waitForTimeout(600);
        await checkTable(ctx, where);
        const contrast = await page.evaluate(() => {
          const lum = (color) => {
            const [r, g, b] = color
              .match(/[\d.]+/g)
              .slice(0, 3)
              .map((v) => {
                const c = Number(v) / 255;
                return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
              });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const ratio = (a, b) => {
            const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
            return (hi + 0.05) / (lo + 0.05);
          };
          const page = getComputedStyle(document.body).backgroundColor;
          return [...document.querySelectorAll(".score")].map((el) => {
            const text = getComputedStyle(
              el.querySelector(".score-text")
            ).color;
            const own = getComputedStyle(el).backgroundColor;
            /* a chip without a fill shows the page behind it */
            const back = /^rgba\(.*,\s*0\)$/.test(own) ? page : own;
            return Math.round(ratio(text, back) * 10) / 10;
          });
        });
        ctx.check(
          contrast.every((ratio) => ratio >= 3),
          `player colours are readable (${where})`,
          contrast.join(" ")
        );
        await shot(ctx, `players-4-${look.theme}-${look.mode}`);
      }
    },

    /* a room: the host in a second page, this page joins */
    async multiplayerRoom(ctx) {
      const guest = ctx.page;
      await loadDifficulty(guest, "easy", table(1, ["Gustav"]));

      const host = await guest.context().newPage();
      host.setDefaultTimeout(6000);
      const errors = [];
      host.on("pageerror", (error) => errors.push(error.message));
      host.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      const at = (page) => ({ ...ctx, page });

      await host.goto(BASE_URL, { waitUntil: "load" });
      await host.waitForFunction(
        () => document.querySelectorAll(".card").length === 12
      );
      await helpers.settleBoard(host);
      await host.waitForTimeout(300);

      /* the host opens a room */
      await players(ctx, host);
      await press(ctx, host.locator(".players-box .together-button"));
      await host.locator(".play-together").waitFor();
      await host.locator(".room-name").fill("Hana");
      await press(ctx, host.locator(".create-room"));
      await host.locator(".play-together .code").waitFor();
      const code = (
        await host.locator(".play-together .code").textContent()
      ).replace(/\s/g, "");
      ctx.check(
        /^[A-Z]{4}$/.test(code),
        "a room has a code of 4 letters",
        code
      );
      ctx.check(
        await host.locator(".start-room").isDisabled(),
        "a room does not start with one player"
      );
      ctx.check(
        (await host.locator(".copy-code").count()) === 1,
        "the code can be copied"
      );

      /* a code nobody opened */
      await guest.bringToFront();
      await players(ctx);
      await press(ctx, guest.locator(".players-box .together-button"));
      await guest.locator(".play-together").waitFor();
      const wrong = code === "BBBB" ? "CCCC" : "BBBB";
      await guest.locator(".room-code-input").fill(wrong);
      await press(ctx, guest.locator(".join-room"));
      await guest.locator(".play-together .problem").waitFor();
      const missing = await guest
        .locator(".play-together .problem")
        .textContent();
      ctx.check(
        /no room/i.test(missing),
        "an unknown code is answered clearly",
        missing
      );

      /* the right one, typed in small letters */
      await guest.locator(".room-code-input").fill(code.toLowerCase());
      await press(ctx, guest.locator(".join-room"));
      await guest.locator(".play-together .room-seats li").nth(1).waitFor();
      await host.locator(".play-together .room-seats li").nth(1).waitFor();
      const lobby = (page) =>
        page.evaluate(() =>
          [...document.querySelectorAll(".play-together .room-seats li")].map(
            (el) => el.querySelector(".seat-name").textContent.trim()
          )
        );
      ctx.check(
        (await lobby(host)).join() === "Hana,Gustav" &&
          (await lobby(guest)).join() === "Hana,Gustav",
        "both pages list the players of the room",
        `${await lobby(host)} / ${await lobby(guest)}`
      );
      ctx.check(
        (await guest.locator(".start-room").count()) === 0,
        "only the host can start"
      );
      await checkModal(ctx, "room-lobby", ".play-together");
      await host.bringToFront();
      await checkModal(at(host), "room-host", ".play-together");

      /* the game */
      await press(ctx, host.locator(".start-room"));
      for (const page of [host, guest]) {
        await page.locator(".modal-content").waitFor({ state: "detached" });
        await page.locator(".scoreboard").waitFor();
        await page.waitForFunction(
          () =>
            document.querySelectorAll(".card").length === 12 &&
            !document.querySelector(".card.flipped, .card.matched")
        );
        ctx.check(
          await waitSidebar(page, !(await isCompact(page))),
          "starting the room shows the board"
        );
      }
      const faces = async (page) =>
        (await board(page)).map(({ src }) => src).join();
      const state = async (page) =>
        JSON.stringify({
          cards: (await board(page)).map(({ flipped, matched }) =>
            matched ? 2 : flipped ? 1 : 0
          ),
          ...(await scores(page)),
          status: undefined,
        });
      ctx.check(
        (await faces(host)) === (await faces(guest)),
        "both pages are dealt the same board"
      );
      ctx.check(
        (await scores(host)).status === "Your turn" &&
          (await scores(guest)).status === "Waiting for Hana",
        "each page says whose turn it is",
        `${(await scores(host)).status} / ${(await scores(guest)).status}`
      );
      ctx.check(
        (await guest.locator(".play-again-button").count()) === 0 &&
          (await host.locator(".play-again-button").count()) === 1,
        "only the host deals while a game runs"
      );

      /* not your turn: nothing happens, anywhere */
      const found = await pairs(host);
      await guest.bringToFront();
      await press(ctx, card(guest, found[0][0]));
      await guest.waitForTimeout(400);
      ctx.check(
        (await state(guest)) === (await state(host)) &&
          !(await board(guest)).some(
            ({ flipped, matched }) => flipped && !matched
          ),
        "a flip out of turn is refused"
      );

      /* the host scores, the guest sees it */
      await host.bringToFront();
      await take(ctx, host, found[0]);
      await guest.waitForFunction(
        (index) =>
          document
            .querySelectorAll(".card")
            [index].classList.contains("matched"),
        found[0][1]
      );
      ctx.check(
        (await state(guest)) === (await state(host)) &&
          (await scores(guest)).pairs.join() === "1,0",
        "the other page follows the game",
        `${await state(host)} / ${await state(guest)}`
      );

      /* the host misses, the turn goes to the guest */
      await flip(ctx, host, found[1][0]);
      await flip(ctx, host, found[2][0]);
      await waitCard(guest, found[2][0], "up");
      await waitStatus(guest, "Your turn");
      await waitStatus(host, "Waiting for Gustav");
      await waitCard(host, found[2][0], "down");
      await shot(at(host), "room-waiting");
      await press(ctx, card(host, found[3][0]));
      await host.waitForTimeout(400);
      ctx.check(
        !(await board(host)).some(
          ({ flipped, matched }) => flipped && !matched
        ),
        "the host can not play for a guest either"
      );

      await guest.bringToFront();
      await take(ctx, guest, found[1]);
      await host.waitForFunction(
        (index) =>
          document
            .querySelectorAll(".card")
            [index].classList.contains("matched"),
        found[1][1]
      );
      ctx.check(
        (await state(guest)) === (await state(host)) &&
          (await scores(host)).pairs.join() === "1,1" &&
          (await scores(host)).current === 1,
        "boards and scores are the same on both pages",
        `${await state(host)} / ${await state(guest)}`
      );
      await checkNoPageOverflow(ctx, "room");
      await shot(ctx, "room-turn");

      /* the guest takes the rest: one result on both pages */
      for (const pair of found.slice(2)) await take(ctx, guest, pair);
      const result = (page) =>
        page.evaluate(() => ({
          title: document.querySelector(".player-ranking .title").textContent,
          rows: [...document.querySelectorAll(".rank")].map((el) =>
            [".name", ".pairs"]
              .map((part) => el.querySelector(part).textContent.trim())
              .join(" ")
          ),
        }));
      for (const page of [guest, host]) {
        await page.locator(".player-ranking").waitFor();
      }
      const mine = await result(guest);
      const theirs = await result(host);
      ctx.check(
        mine.title === "Gustav wins" && theirs.title === mine.title,
        "both pages name the same winner",
        `${mine.title} / ${theirs.title}`
      );
      ctx.check(
        /you/i.test(mine.rows[0]) && !/you/i.test(theirs.rows[0]),
        "the ranking marks the player of this page",
        `${mine.rows.join(", ")} / ${theirs.rows.join(", ")}`
      );
      await checkModal(ctx, "room-summary", ".player-ranking");

      /* leaving and coming back to a game that is over pays nothing more */
      const purse = (page) =>
        page.evaluate(() => {
          const read = (key) => JSON.parse(localStorage.getItem(key) ?? "{}");
          const wallet = read("memory-game:wallet");
          const statistics = read("memory-game:statistics");
          return `${wallet.sparks} sparks, ${statistics.multiplayerGames} games`;
        });
      await guest.waitForTimeout(600);
      const before = await purse(guest);
      await guest.keyboard.press("Escape");
      await guest.locator(".modal-content").waitFor({ state: "detached" });
      await players(ctx);
      await press(ctx, guest.locator(".players-box .leave-button"));
      await guest.locator(".scoreboard").waitFor({ state: "detached" });
      await guest.waitForFunction(
        () =>
          document.querySelectorAll(".card").length === 12 &&
          !document.querySelector(".card.flipped, .card.matched")
      );
      await guest.waitForTimeout(600);
      ctx.check(
        (await purse(guest)) === before,
        "leaving a room records no game",
        `${before} / ${await purse(guest)}`
      );
      await players(ctx);
      await press(ctx, guest.locator(".players-box .together-button"));
      await guest.locator(".play-together").waitFor();
      await guest.locator(".room-code-input").fill(code);
      await press(ctx, guest.locator(".join-room"));
      await guest.locator(".player-ranking").waitFor();
      await guest.waitForTimeout(600);
      ctx.check(
        (await purse(guest)) === before,
        "a finished game joined again is not paid again",
        `${before} / ${await purse(guest)}`
      );

      /* once a game is over anybody may deal the next one */
      const old = await faces(host);
      await press(
        ctx,
        guest.locator(".game-finished button", { hasText: /play again/i })
      );
      for (const page of [guest, host]) {
        await page.locator(".modal-content").waitFor({ state: "detached" });
        await page.waitForFunction(
          () =>
            document.querySelectorAll(".card").length === 12 &&
            !document.querySelector(".card.flipped, .card.matched")
        );
      }
      ctx.check(
        (await faces(host)) === (await faces(guest)) &&
          (await faces(host)) !== old,
        "the next game is a new board, the same on both pages"
      );
      ctx.check(
        (await scores(guest)).pairs.join() === "0,0" &&
          (await scores(guest)).status === "Waiting for Hana" &&
          (await scores(host)).status === "Your turn",
        "the next game starts at nil",
        JSON.stringify(await scores(guest))
      );

      /* the section of the sidebar shows the room */
      await players(ctx);
      const section = await guest.locator(".players-box").textContent();
      ctx.check(
        section.replace(/\s/g, "").includes(code) &&
          /leave room/i.test(section),
        "the sidebar shows the room and a way out",
        section
      );
      await closeSidebar(ctx);

      /* the host goes away */
      await host.close({ runBeforeUnload: true }).catch(() => {});
      if (!host.isClosed()) await host.close();
      await guest.locator(".play-together .problem").waitFor({ timeout: 8000 });
      const gone = await guest.locator(".play-together .problem").textContent();
      ctx.check(/host closed/i.test(gone), "a closed room says why", gone);
      await shot(ctx, "room-closed");
      await press(ctx, guest.locator(".modal-close"));
      await guest.locator(".modal-content").waitFor({ state: "detached" });
      await guest.locator(".scoreboard").waitFor({ state: "detached" });
      await guest.waitForFunction(
        () =>
          document.querySelectorAll(".card").length === 12 &&
          !document.querySelector(".card.flipped, .card.matched")
      );
      ctx.check(
        (await guest.locator(".play-again-button").count()) === 1,
        "after a room the game of this device is back"
      );
      ctx.check(
        errors.length === 0,
        "no errors in the page of the host",
        [...new Set(errors)].slice(0, 3).join(" | ")
      );
    },
  };
};
