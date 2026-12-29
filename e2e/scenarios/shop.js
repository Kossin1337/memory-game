/*
 * The shop: sparks in the header, what is locked in the sidebar, buying in
 * two steps, and what a player owns from the start or from before.
 */
module.exports = (helpers) => {
  const {
    PREFERENCES_KEY,
    STATISTICS_KEY,
    WALLET_KEY,
    setWallet,
    isCompact,
    press,
    settle,
    settleBoard,
    load,
    shot,
    board,
    checkNoPageOverflow,
    checkTouchTargets,
    waitSidebar,
    openSidebar,
    openSection,
    checkModal,
    closeModal,
  } = helpers;

  /* the decks of src/game/config.ts: two of them are free */
  const DECK_COUNT = 10;
  /* what src/game/shop.ts asks for */
  const PRICE = { neon: 300, giga: 400, titan: 900, echo: 250 };
  /* the second press of a purchase has to wait a moment, see Offer.tsx */
  const SECOND_PRESS_MS = 450;

  /* the awards for owning and earning are paid already: the sums stay plain */
  const wallet = (sparks, owned = []) => ({
    version: 1,
    sparks,
    earned: sparks,
    paid: [
      "sparks-500",
      "sparks-2500",
      "owned-1",
      "owned-5",
      "owned-all",
      "decks-owned-all",
      "spells-own-all",
    ].map((id) => `achievement:${id}`),
    owned,
    casts: {},
  });

  const stored = (page, key) =>
    page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);

  const store = (page, key, value) =>
    page.evaluate(
      ([k, v]) => localStorage.setItem(k, v),
      [key, JSON.stringify(value)]
    );

  const cards = (page, count) =>
    page.waitForFunction(
      (n) => document.querySelectorAll(".card").length === n,
      count
    );

  /* the folder the faces on the board come from: "/neon/heart.png" is neon */
  const decksOnBoard = async (page) => [
    ...new Set((await board(page)).map(({ src }) => src.split("/")[1])),
  ];

  const item = (page, id) => page.locator(`#shop-item-${id.replace(":", "-")}`);
  const action = (page, id) => item(page, id).locator(".item-action");

  const dialog = (page) => page.locator(".modal-content .shop");

  const waitClosed = (page) =>
    page.locator(".modal-content").waitFor({ state: "detached" });

  const openByChip = async (ctx) => {
    await press(ctx, ctx.page.locator(".balance-chip"));
    await dialog(ctx.page).waitFor();
    await settle(ctx.page, ".modal-content");
  };

  const openEvent = async (page, detail) => {
    await page.evaluate(
      (d) =>
        window.dispatchEvent(
          new CustomEvent("memory-game:open-shop", { detail: d })
        ),
      detail
    );
    await dialog(page).waitFor();
    await settle(page, ".modal-content");
  };

  const tab = (page) =>
    page.locator('.shop-tab[aria-selected="true"]').getAttribute("id");

  /* the amount next to the spark, once it has stopped counting */
  const shows = (page, selector, text) =>
    page
      .waitForFunction(
        ([s, t]) => document.querySelector(s)?.textContent === t,
        [selector, text],
        { timeout: 3000 }
      )
      .then(
        () => true,
        () => false
      );
  const CHIP = ".balance-chip .balance-amount";
  const BALANCE = ".shop-balance .sparks > span[aria-hidden]";

  /* every number an amount shows from now on, to see whether it counts */
  const watch = (page, selector) =>
    page.evaluate((s) => {
      const el = document.querySelector(s);
      window.shopSeen = [];
      new MutationObserver(() =>
        window.shopSeen.push(Number(el.textContent.replace(/\D/g, "")))
      ).observe(el, { childList: true, characterData: true, subtree: true });
    }, selector);
  const watched = (page) => page.evaluate(() => window.shopSeen);

  /* the item is where it can be seen and used, and the focus is in it */
  const checkAt = async (ctx, id, where) => {
    const { page } = ctx;
    await page.waitForTimeout(200);
    const state = await page.evaluate(
      (domId) => {
        const el = document.getElementById(domId);
        const body = document.querySelector(".modal-body");
        const top = document.querySelector(".shop-top");
        if (!el || !body || !top) return null;
        const box = el.getBoundingClientRect();
        const frame = body.getBoundingClientRect();
        const covered = top.getBoundingClientRect().bottom;
        const button = el.querySelector(".item-action") || el;
        const b = button.getBoundingClientRect();
        const hit = document.elementFromPoint(
          b.left + b.width / 2,
          b.top + Math.min(b.height / 2, 20)
        );
        return {
          /* a tall item can't be seen whole on a short screen: its top is */
          seen:
            box.top >= covered - 1 &&
            Math.min(box.bottom, box.top + 120) <= frame.bottom + 1,
          usable: !!hit && (button === hit || button.contains(hit)),
          focus: el.contains(document.activeElement),
        };
      },
      `shop-item-${id.replace(":", "-")}`
    );
    ctx.check(
      !!state && state.seen && state.usable,
      `the shop opens at ${id} (${where})`,
      JSON.stringify(state)
    );
    ctx.check(!!state && state.focus, `the focus is on ${id} (${where})`);
  };

  const buy = async (ctx, id) => {
    await press(ctx, action(ctx.page, id));
    await ctx.page.waitForTimeout(SECOND_PRESS_MS);
    await press(ctx, action(ctx.page, id));
  };

  return {
    /* a new player: what costs sparks is locked and leads to the shop */
    async shopLocked(ctx) {
      const { page } = ctx;
      await setWallet(page, null);
      await load(page);

      const first = await stored(page, WALLET_KEY);
      ctx.check(
        !!first && first.sparks === 0 && first.owned.length === 0,
        "a new player gets an empty wallet",
        JSON.stringify(first)
      );
      ctx.check(await shows(page, CHIP, "0"), "the header shows no sparks");

      await openSidebar(ctx);
      await openSection(ctx, "DIFFICULTY");
      const boxes = await page.evaluate(() =>
        Object.fromEntries(
          [...document.querySelectorAll(".dif-box")].map((el) => [
            el.classList[2],
            {
              locked: el.classList.contains("locked"),
              pressed: el.getAttribute("aria-pressed"),
              text: el.textContent,
            },
          ])
        )
      );
      ctx.check(
        Object.keys(boxes).length === 7,
        "the sidebar lists seven boards",
        Object.keys(boxes).join(" ")
      );
      ctx.check(
        ["easy", "casual", "hard", "ultra", "mega"].every(
          (id) => boxes[id] && !boxes[id].locked && boxes[id].pressed !== null
        ),
        "the free boards can be chosen",
        JSON.stringify(boxes)
      );
      ctx.check(
        ["giga", "titan"].every(
          (id) =>
            boxes[id] &&
            boxes[id].locked &&
            boxes[id].pressed === null &&
            boxes[id].text.includes(String(PRICE[id]))
        ),
        "the boards that cost sparks are locked and show their price",
        JSON.stringify(boxes)
      );
      await shot(ctx, "shop-picker-boards");

      await press(ctx, page.locator(".dif-box.giga"));
      await dialog(page).waitFor();
      await settle(page, ".modal-content");
      ctx.check(
        (await tab(page)) === "shop-tab-board",
        "a locked board opens the shop at the boards"
      );
      await checkAt(ctx, "board:giga", "from the sidebar");
      ctx.check(
        (await page.locator(".card").count()) === 12 &&
          (await stored(page, PREFERENCES_KEY))?.difficultyId !== "giga",
        "a locked board is not dealt"
      );
      ctx.check(
        (await item(page, "board:giga").locator(".item-missing").textContent())
          .replace(",", "")
          .includes(String(PRICE.giga)),
        "the shop says how many sparks are missing"
      );
      ctx.check(
        /awards.*games.*daily/i.test(
          await page.locator(".shop-notice").textContent()
        ),
        "an empty wallet is told where sparks come from"
      );

      /* the button is there for everybody, but it does not sell */
      const refuse = action(page, "board:giga");
      ctx.check(
        (await refuse.getAttribute("aria-disabled")) === "true",
        "Buy is marked as unavailable without the sparks"
      );
      if (ctx.touch) await refuse.tap({ force: true });
      else await refuse.click({ force: true });
      await page.waitForTimeout(SECOND_PRESS_MS);
      if (ctx.touch) await refuse.tap({ force: true });
      else await refuse.click({ force: true });
      ctx.check(
        /not enough sparks/i.test(
          await page.locator(".shop-notice").textContent()
        ),
        "pressing Buy without the sparks says why not"
      );
      const after = await stored(page, WALLET_KEY);
      ctx.check(
        after.sparks === 0 && after.owned.length === 0,
        "nothing can be bought without the sparks",
        JSON.stringify(after)
      );
      await shot(ctx, "shop-short");
      await closeModal(ctx);

      await openSidebar(ctx);
      await openSection(ctx, "DECKS");
      const decks = await page.evaluate(() =>
        [...document.querySelectorAll("button.deck")].map((el) => ({
          name: el.querySelector(".deck-name").textContent,
          locked: el.classList.contains("locked"),
          pressed: el.getAttribute("aria-pressed"),
        }))
      );
      ctx.check(
        decks.length === DECK_COUNT &&
          decks.filter(({ locked }) => locked).length === DECK_COUNT - 2 &&
          decks
            .filter(({ locked }) => !locked)
            .every(({ pressed }) => pressed !== null) &&
          decks
            .filter(({ locked }) => locked)
            .every(({ pressed }) => pressed === null),
        "every deck but the two free ones is locked",
        JSON.stringify(decks)
      );
      await page.locator("button.deck.locked").first().scrollIntoViewIfNeeded();
      await shot(ctx, "shop-picker-decks");
      await checkTouchTargets(
        ctx,
        [".dif-box", "button.deck", ".deck-shop", ".sidebar-item"],
        "pickers with locks"
      );

      await press(ctx, page.locator("button.deck.locked").first());
      await dialog(page).waitFor();
      await settle(page, ".modal-content");
      ctx.check(
        (await tab(page)) === "shop-tab-deck",
        "a locked deck opens the shop at the decks"
      );
      await checkAt(ctx, "deck:neon", "from the sidebar");
      ctx.check(
        (await decksOnBoard(page)).join() === "ghosts",
        "a locked deck is not dealt"
      );
      await closeModal(ctx);

      /* anything in the app can send a player to the shop */
      await load(page);
      await openEvent(page, "spell:chain");
      ctx.check(
        (await tab(page)) === "shop-tab-spell",
        "the open-shop event opens the section of its item"
      );
      await checkAt(ctx, "spell:chain", "from the event");
      await shot(ctx, "shop-event");
      await openEvent(page, "board:titan");
      ctx.check(
        (await tab(page)) === "shop-tab-board",
        "the event moves an open shop to another item"
      );
      await checkAt(ctx, "board:titan", "from the event, shop open");
      await closeModal(ctx);
      await openEvent(page, undefined);
      ctx.check(true, "the event opens the shop without an item");
      await closeModal(ctx);
      await openEvent(page, { nonsense: true });
      ctx.check(true, "the event opens the shop whatever it carries");
      await closeModal(ctx);
      await checkNoPageOverflow(ctx, "after the shop");
    },

    /* sparks in the wallet: two presses buy, and what is bought is there */
    async shopBuy(ctx) {
      const { page } = ctx;
      await setWallet(page, wallet(1000));
      await load(page);
      ctx.check(
        await shows(page, CHIP, "1,000"),
        "the header shows the sparks of the wallet"
      );

      await openByChip(ctx);
      ctx.check(
        await shows(page, BALANCE, "1,000"),
        "the shop shows the balance"
      );
      const neon = action(page, "deck:neon");
      ctx.check(
        (await neon.textContent()) === "Buy" &&
          (await neon.getAttribute("aria-disabled")) === null,
        "a deck that can be paid for offers Buy"
      );

      /* one press does not buy */
      await press(ctx, neon);
      ctx.check(
        (await neon.textContent()) === "Confirm",
        "Buy asks to be confirmed in place"
      );
      ctx.check(
        (await stored(page, WALLET_KEY)).sparks === 1000,
        "nothing is paid before the purchase is confirmed"
      );
      await shot(ctx, "shop-confirm");

      await neon.focus();
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
      ctx.check(
        (await dialog(page).isVisible()) &&
          (await neon.textContent()) === "Buy",
        "Escape takes a pending purchase back and leaves the shop open"
      );

      await press(ctx, neon);
      await page.waitForTimeout(SECOND_PRESS_MS);
      await press(ctx, page.locator(".shop-header"));
      ctx.check(
        (await neon.textContent()) === "Buy",
        "a press somewhere else takes a pending purchase back"
      );
      const asked = await page.locator(".shop-notice").textContent();
      ctx.check(
        !/confirm/i.test(asked),
        "and nobody is asked to confirm it any more",
        asked
      );
      ctx.check(
        (await stored(page, WALLET_KEY)).owned.length === 0,
        "a purchase that was taken back buys nothing"
      );

      await watch(page, BALANCE);
      await buy(ctx, "deck:neon");
      await page.waitForFunction(
        () =>
          document.querySelector("#shop-item-deck-neon .item-action")
            ?.textContent === "Play"
      );
      let now = await stored(page, WALLET_KEY);
      ctx.check(
        now.sparks === 1000 - PRICE.neon &&
          now.owned.join() === "deck:neon" &&
          now.earned === 1000,
        "confirming pays the price and the deck is owned",
        JSON.stringify(now)
      );
      const notice = page.locator(".shop-notice");
      ctx.check(
        /NEON is yours/.test(await notice.textContent()) &&
          (await notice.getAttribute("aria-live")) === "polite",
        "the purchase is confirmed in words, politely announced"
      );
      ctx.check(
        (await item(page, "deck:neon").locator(".item-tag.owned").count()) ===
          1,
        "the deck is marked as owned"
      );
      ctx.check(
        await shows(page, BALANCE, String(1000 - PRICE.neon)),
        "the balance in the shop goes down by the price"
      );
      const counted = await watched(page);
      ctx.check(
        counted.some((n) => n < 1000 && n > 1000 - PRICE.neon),
        "the balance counts down to its new amount",
        counted.slice(0, 8).join(" ")
      );
      await shot(ctx, "shop-bought");

      /* usable right away */
      await page.waitForTimeout(SECOND_PRESS_MS);
      await press(ctx, neon);
      await waitClosed(page);
      await cards(page, 12);
      await page.waitForFunction(() =>
        [...document.querySelectorAll(".card img.front")].every((img) =>
          img.getAttribute("src").startsWith("/neon/")
        )
      );
      ctx.check(true, "Play deals the deck that was just bought");
      ctx.check(
        await shows(page, CHIP, String(1000 - PRICE.neon)),
        "the header shows the new balance"
      );

      await load(page);
      now = await stored(page, WALLET_KEY);
      ctx.check(
        now.sparks === 1000 - PRICE.neon && now.owned.join() === "deck:neon",
        "the purchase is still there after a reload",
        JSON.stringify(now)
      );
      ctx.check(
        (await decksOnBoard(page)).join() === "neon",
        "the bought deck is still being played after a reload"
      );
      await openSidebar(ctx);
      await openSection(ctx, "DECKS");
      ctx.check(
        (await page
          .locator("button.deck", { hasText: "NEON" })
          .getAttribute("aria-pressed")) === "true",
        "the bought deck is the chosen one in the sidebar"
      );

      /* a board, from its lock in the sidebar */
      await openSection(ctx, "DIFFICULTY");
      await press(ctx, page.locator(".dif-box.giga"));
      await dialog(page).waitFor();
      await settle(page, ".modal-content");
      await buy(ctx, "board:giga");
      await page.waitForFunction(
        () =>
          document.querySelector("#shop-item-board-giga .item-action")
            ?.textContent === "Play"
      );
      now = await stored(page, WALLET_KEY);
      ctx.check(
        now.sparks === 1000 - PRICE.neon - PRICE.giga &&
          now.owned.includes("board:giga"),
        "a board is bought the same way",
        JSON.stringify(now)
      );
      ctx.check(
        (
          await item(page, "board:titan").locator(".item-missing").textContent()
        ).startsWith(String(PRICE.titan - now.sparks)),
        "what is missing for the next board follows the balance"
      );
      await page.waitForTimeout(SECOND_PRESS_MS);
      await press(ctx, action(page, "board:giga"));
      await waitClosed(page);
      await cards(page, 72);
      ctx.check(true, "Play deals the board that was just bought");
      if (await isCompact(page)) {
        ctx.check(
          await waitSidebar(page, false),
          "playing from the shop closes the drawer"
        );
      }
      await page.reload({ waitUntil: "load" });
      await cards(page, 72);
      await openSidebar(ctx);
      await openSection(ctx, "DIFFICULTY");
      ctx.check(
        (await page.locator(".dif-box.giga").getAttribute("aria-pressed")) ===
          "true",
        "the bought board is chosen and unlocked after a reload"
      );
      ctx.check(
        await page.locator(".dif-box.titan.locked").isVisible(),
        "a board that was not bought stays locked"
      );

      /* a spell is owned, there is nothing to play in the shop */
      await openEvent(page, "spell:echo");
      await buy(ctx, "spell:echo");
      await page.waitForFunction(
        () =>
          document.querySelectorAll("#shop-item-spell-echo .item-tag.owned")
            .length === 1
      );
      now = await stored(page, WALLET_KEY);
      ctx.check(
        now.sparks === 1000 - PRICE.neon - PRICE.giga - PRICE.echo &&
          now.owned.includes("spell:echo"),
        "a spell is bought the same way",
        JSON.stringify(now)
      );
      ctx.check(
        (await action(page, "spell:echo").count()) === 0 &&
          (await page.evaluate(() =>
            document
              .querySelector(".modal-content")
              .contains(document.activeElement)
          )),
        "a bought spell has no button left and the focus stays in the shop"
      );
      ctx.check(
        (await item(page, "spell:echo").locator(".tier.now").count()) === 1 &&
          /0 of 5 casts/.test(
            await item(page, "spell:echo")
              .locator(".tier-progress")
              .textContent()
          ),
        "a bought spell starts at its first tier"
      );
      await closeModal(ctx);
    },

    /* what is owned without buying, and what an unowned choice turns into */
    async shopRules(ctx) {
      const { page } = ctx;

      /* somebody who played neon before there were sparks */
      await setWallet(page, null);
      await store(page, STATISTICS_KEY, { decks: { neon: 3, freaks: 0 } });
      await store(page, PREFERENCES_KEY, { deckId: "neon" });
      await load(page);
      let now = await stored(page, WALLET_KEY);
      ctx.check(
        /* owning it is the first award of the collector: 20 sparks */
        !!now && now.owned.join() === "deck:neon" && now.sparks <= 20,
        "a deck played before this version is owned",
        JSON.stringify(now)
      );
      ctx.check(
        (await decksOnBoard(page)).join() === "neon" &&
          (await stored(page, PREFERENCES_KEY)).deckId === "neon",
        "and it is still the deck on the board"
      );
      await openSidebar(ctx);
      await openSection(ctx, "DECKS");
      ctx.check(
        (await page
          .locator("button.deck", { hasText: "NEON" })
          .getAttribute("aria-pressed")) === "true" &&
          (await page.locator("button.deck.locked").count()) === DECK_COUNT - 3,
        "the other decks that cost sparks are locked"
      );

      /* a saved deck that is not owned gives way to one that is */
      await setWallet(page, wallet(0));
      await store(page, PREFERENCES_KEY, {
        deckId: "freaks",
        difficultyId: "casual",
        theme: "purple",
      });
      await load(page, 20);
      const saved = await stored(page, PREFERENCES_KEY);
      ctx.check(
        (await decksOnBoard(page)).join() === "ghosts" &&
          saved.deckId === "ghosts",
        "a saved deck that is not owned falls back to an owned one",
        JSON.stringify(saved)
      );
      ctx.check(
        saved.difficultyId === "casual" && saved.theme === "purple",
        "the rest of the saved choice is kept",
        JSON.stringify(saved)
      );

      await store(page, PREFERENCES_KEY, { difficultyId: "titan" });
      await page.reload({ waitUntil: "load" });
      await cards(page, 56);
      ctx.check(
        (await stored(page, PREFERENCES_KEY)).difficultyId === "mega",
        "a saved board that is not owned falls back to the biggest owned one"
      );

      /*
       * The daily board is a free taste of whatever deck is its turn. The
       * decks take turns by the day: look ahead for one that is not owned.
       */
      await store(page, PREFERENCES_KEY, { deckId: "monsters" });
      let daily = "";
      for (let ahead = 0; ahead < 6; ahead++) {
        await page.clock.setFixedTime(Date.now() + ahead * 24 * 3600 * 1000);
        await load(page);
        await openSidebar(ctx);
        daily = (await page.locator(".daily-board").textContent())
          .split("·")
          .pop()
          .trim()
          .toLowerCase();
        if (!["ghosts", "monsters"].includes(daily)) break;
      }
      ctx.check(
        daily !== "" && !["ghosts", "monsters"].includes(daily),
        "a day comes when the daily board is of a deck that is not owned",
        daily
      );
      await press(ctx, page.locator(".daily-play"));
      await cards(page, 30);
      ctx.check(
        (await decksOnBoard(page)).join() === daily,
        `the daily board deals its deck, owned or not (${daily})`,
        (await decksOnBoard(page)).join()
      );
      ctx.check(
        (await stored(page, PREFERENCES_KEY)).deckId === "monsters",
        "and leaves the saved deck alone"
      );
      await load(page);
      ctx.check(
        (await decksOnBoard(page)).join() === "monsters",
        "the next game is of the saved deck again"
      );
    },

    /* the switch that deals another owned deck with every New Game */
    async deckShuffle(ctx) {
      const { page } = ctx;
      await setWallet(page, wallet(0, ["deck:neon"]));
      await load(page);

      const newGame = async () => {
        await press(ctx, page.locator(".play-again-button"));
        await settleBoard(page);
        return (await decksOnBoard(page)).join();
      };
      const toSwitch = async () => {
        await openSidebar(ctx);
        await openSection(ctx, "DECKS");
        const toggle = page.locator(".deck-shuffle");
        await toggle.scrollIntoViewIfNeeded();
        return toggle;
      };

      let toggle = await toSwitch();
      ctx.check(
        (await toggle.getAttribute("aria-checked")) === "false",
        "decks are not shuffled until the player asks"
      );
      await checkTouchTargets(ctx, [".deck-shuffle"], "shuffle switch");
      await press(ctx, toggle);
      ctx.check(
        (await toggle.getAttribute("aria-checked")) === "true",
        "the shuffle switch turns on"
      );
      await shot(ctx, "deck-shuffle");
      if (await isCompact(page)) await page.keyboard.press("Escape");

      const dealt = [(await decksOnBoard(page)).join()];
      for (let i = 0; i < 6; i++) dealt.push(await newGame());
      ctx.check(
        dealt.slice(1).every((deck, i) => deck !== dealt[i]),
        "a shuffled New Game never deals the same deck twice in a row",
        dealt.join(" > ")
      );
      ctx.check(
        dealt.every((deck) => ["ghosts", "monsters", "neon"].includes(deck)),
        "a shuffled New Game deals only decks the player owns",
        dealt.join(" > ")
      );

      /* the deck in the list follows the board, and the choice is kept */
      const last = dealt[dealt.length - 1];
      await load(page);
      toggle = await toSwitch();
      const chosen = await page
        .locator('button.deck[aria-pressed="true"] .deck-name')
        .textContent();
      ctx.check(
        (await toggle.getAttribute("aria-checked")) === "true" &&
          chosen.toLowerCase() === last,
        "shuffling and the last deck are remembered",
        `${chosen} after ${last}`
      );

      await press(ctx, toggle);
      if (await isCompact(page)) await page.keyboard.press("Escape");
      const still = [await newGame(), await newGame(), await newGame()];
      ctx.check(
        still.every((deck) => deck === last),
        "without shuffling New Game keeps the deck",
        still.join(" > ")
      );
    },

    /* a deck can be looked into, bought and played from there */
    async shopInside(ctx) {
      const { page } = ctx;
      await setWallet(page, wallet(520, ["deck:neon"]));
      await load(page);
      await openEvent(page, "deck");

      const look = item(page, "deck:trippy").locator(".deck-look");
      await look.scrollIntoViewIfNeeded();
      await press(ctx, look);
      await page.locator(".gallery-cards").waitFor();
      await page
        .waitForFunction(() =>
          [...document.querySelectorAll(".gallery-card")].every(
            (img) => img.complete && img.naturalWidth > 0
          )
        )
        .catch(() => {});

      const inside = await page.evaluate(() => {
        const body = document.querySelector(".modal-body");
        const frame = body.getBoundingClientRect();
        const cards = [...document.querySelectorAll(".gallery-card")];
        const boxes = cards.map((img) => img.getBoundingClientRect());
        return {
          count: cards.length,
          loaded: cards.filter((img) => img.naturalWidth > 0).length,
          decks: [
            ...new Set(
              cards.map((img) => img.getAttribute("src").split("/")[1])
            ),
          ],
          smallest: Math.round(Math.min(...boxes.map((b) => b.width))),
          square: boxes.every((b) => Math.abs(b.width - b.height) < 1),
          within: boxes.every(
            (b) => b.left >= frame.left - 0.5 && b.right <= frame.right + 0.5
          ),
          sideways: body.scrollWidth - body.clientWidth,
          top: body.scrollTop,
          focus: document.activeElement.className,
          list: !!document.querySelector(".shop-items"),
        };
      });
      ctx.check(
        inside.count === 21 &&
          inside.loaded === 21 &&
          inside.decks.join() === "trippy",
        "a deck shows all of its cards",
        JSON.stringify(inside)
      );
      ctx.check(
        inside.square && inside.within && inside.sideways <= 1,
        "the cards of a deck fit the shop",
        JSON.stringify(inside)
      );
      ctx.check(
        inside.smallest >= 56,
        "the cards of a deck are big enough to see",
        `${inside.smallest}px`
      );
      ctx.check(
        inside.top === 0 && /gallery-back/.test(inside.focus) && !inside.list,
        "a deck opens at its top with the way back in focus",
        JSON.stringify(inside)
      );
      await checkTouchTargets(
        ctx,
        [".gallery-back", ".shop-item.inside .item-action"],
        "inside a deck"
      );
      await shot(ctx, "shop-inside");

      await action(page, "deck:trippy").scrollIntoViewIfNeeded();
      await buy(ctx, "deck:trippy");
      ctx.check(
        await shows(page, "#shop-item-deck-trippy .item-action", "Play"),
        "a deck can be bought while looking at it"
      );
      const paid = await stored(page, WALLET_KEY);
      ctx.check(
        paid.owned.includes("deck:trippy") && paid.sparks === 520 - 300,
        "and it is paid for once",
        JSON.stringify(paid)
      );

      await page.locator(".gallery-back").scrollIntoViewIfNeeded();
      await press(ctx, page.locator(".gallery-back"));
      await page.locator(".shop-items").waitFor();
      await page.waitForTimeout(150);
      const back = await page.evaluate(() => {
        const el = document.activeElement;
        const body = document
          .querySelector(".modal-body")
          .getBoundingClientRect();
        const top = document.querySelector(".shop-top").getBoundingClientRect();
        const box = el.getBoundingClientRect();
        return {
          focus: `${el.className} in ${el.closest("li")?.id}`,
          seen: box.top >= top.bottom - 1 && box.bottom <= body.bottom + 1,
          gallery: !!document.querySelector(".gallery-cards"),
        };
      });
      ctx.check(
        back.focus === "deck-look unstyled-button in shop-item-deck-trippy" &&
          back.seen &&
          !back.gallery,
        "the way back leads to the deck that was looked at",
        JSON.stringify(back)
      );

      /* another tab and back: the list again, not the deck */
      await press(ctx, item(page, "deck:neon").locator(".deck-look"));
      await page.locator(".gallery-cards").waitFor();
      await press(ctx, page.locator("#shop-tab-board"));
      await press(ctx, page.locator("#shop-tab-deck"));
      ctx.check(
        (await page.locator(".shop-items").count()) === 1 &&
          (await page.locator(".gallery-cards").count()) === 0,
        "leaving the decks closes the deck that was open"
      );

      await press(ctx, item(page, "deck:trippy").locator(".deck-look"));
      await page.locator(".gallery-cards").waitFor();
      await action(page, "deck:trippy").scrollIntoViewIfNeeded();
      await page.waitForTimeout(SECOND_PRESS_MS);
      await press(ctx, action(page, "deck:trippy"));
      await waitClosed(page);
      await settleBoard(page);
      ctx.check(
        (await decksOnBoard(page)).join() === "trippy",
        "Play inside a deck deals that deck",
        (await decksOnBoard(page)).join()
      );
    },

    /* the header with a long balance, and the dialog on every screen */
    async shopFit(ctx) {
      const { page } = ctx;
      const compact = async () => isCompact(page);

      await setWallet(page, wallet(12345, ["deck:neon", "spell:echo"]));
      await load(page);
      ctx.check(
        await shows(page, CHIP, "12.3k"),
        "a five-digit balance is written short in the header"
      );

      const header = await page.evaluate(() => {
        const rect = (selector) => {
          const el = document.querySelector(selector);
          if (!el || !el.getClientRects().length) return null;
          const r = el.getBoundingClientRect();
          return {
            selector,
            l: r.left,
            t: r.top,
            r: r.right,
            b: r.bottom,
            w: el.offsetWidth,
            h: el.offsetHeight,
          };
        };
        const title = document.querySelector(".navigation-header");
        return {
          parts: [
            ".menu-button",
            ".navigation-header",
            ".balance-chip",
            ".mute-button",
            ".settings-button",
          ]
            .map(rect)
            .filter(Boolean),
          font: parseFloat(getComputedStyle(title).fontSize),
          clipped: title.scrollWidth - title.clientWidth,
          pill: rect(".balance-chip .balance"),
        };
      });
      const { width } = page.viewportSize();
      const overlapping = header.parts.flatMap((a, i) =>
        header.parts
          .slice(i + 1)
          .filter(
            (b) =>
              Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0.5 &&
              Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0.5
          )
          .map((b) => `${a.selector} and ${b.selector}`)
      );
      ctx.check(
        overlapping.length === 0,
        "nothing in the header overlaps",
        overlapping.join(", ")
      );
      ctx.check(
        header.parts.every(({ l, r }) => l >= -0.5 && r <= width + 0.5),
        "the header fits the screen",
        JSON.stringify(header.parts)
      );
      const chip = header.parts.find((p) => p.selector === ".balance-chip");
      ctx.check(
        header.pill.l >= chip.l - 0.5 && header.pill.r <= chip.r + 0.5,
        "the balance fits its place in the header",
        JSON.stringify([chip, header.pill])
      );
      const title = header.parts.find(
        (p) => p.selector === ".navigation-header"
      );
      ctx.check(
        header.font >= 12 && header.clipped <= 1 && title.h <= 46,
        "the title can still be read",
        `${header.font}px, clipped ${header.clipped}px, ${title.h}px high`
      );
      await checkTouchTargets(
        ctx,
        [".balance-chip", ".mute-button", ".settings-button", ".menu-button"],
        "header"
      );
      await checkNoPageOverflow(ctx, "header with sparks");
      await shot(ctx, "shop-header");

      /* sparks that arrive are seen in the header */
      await page.evaluate((key) => {
        const next = JSON.parse(localStorage.getItem(key));
        next.sparks += 40;
        next.earned += 40;
        localStorage.setItem(key, JSON.stringify(next));
        window.dispatchEvent(new StorageEvent("storage", { key }));
      }, WALLET_KEY);
      ctx.check(
        await shows(page, CHIP, "12.3k"),
        "the header follows the wallet"
      );
      ctx.check(
        (
          await page.locator(".balance-chip").getAttribute("aria-label")
        ).includes("12385"),
        "the exact balance is in the name of the button"
      );

      /* rich: everything can be bought. Every section, and a pending Buy */
      await openByChip(ctx);
      const PANELS = {
        deck: "deck:trippy",
        board: "board:giga",
        spell: "spell:chain",
      };
      const checkPanels = async (name) => {
        for (const [kind, id] of Object.entries(PANELS)) {
          await press(ctx, page.locator(`#shop-tab-${kind}`));
          await item(page, id).waitFor();
          await checkModal(ctx, `shop-${name}-${kind}`, ".shop");
          const wide = await page.evaluate(() => {
            const panel = document
              .querySelector(".modal-body")
              .getBoundingClientRect();
            return [...document.querySelectorAll(".shop *")]
              .filter((el) => {
                const box = el.getBoundingClientRect();
                return (
                  box.width > 0 &&
                  (box.left < panel.left - 0.5 || box.right > panel.right + 0.5)
                );
              })
              .map((el) => el.className || el.tagName)
              .slice(0, 5);
          });
          ctx.check(
            wide.length === 0,
            `nothing sticks out of the shop (${name}, ${kind})`,
            wide.join(", ")
          );
        }
      };
      await checkPanels("rich");
      await press(ctx, page.locator("#shop-tab-deck"));
      await press(ctx, action(page, "deck:trippy"));
      await checkModal(ctx, "shop-confirming", ".shop");
      await closeModal(ctx);

      /* poor: the longest texts, a hint and what is missing everywhere */
      await setWallet(page, wallet(40));
      await load(page);
      await openByChip(ctx);
      await checkPanels("poor");
      await closeModal(ctx);

      /* the icons on top of the sidebar are buttons now */
      await openSidebar(ctx);
      await press(ctx, page.locator('.sidebar-item[aria-label="Shop"]'));
      await dialog(page).waitFor();
      ctx.check(true, "the gem in the sidebar opens the shop");
      await closeModal(ctx);
      await press(ctx, page.locator('.sidebar-item[aria-label="Statistics"]'));
      await page.locator(".statistics-dialog").waitFor();
      ctx.check(true, "the chart in the sidebar opens the statistics");
      await closeModal(ctx);
      if (await compact()) {
        await openSection(ctx, "DECKS");
        await press(ctx, page.locator(".deck-shop"));
        await dialog(page).waitFor();
        ctx.check(
          (await tab(page)) === "shop-tab-deck",
          "the shop tile under the decks opens the decks of the shop"
        );
        await closeModal(ctx);
      }
      await checkNoPageOverflow(ctx, "after the dialogs");
    },

    /* everything with keys: in, around, a purchase, and out again */
    async shopKeys(ctx) {
      const { page } = ctx;
      /* and all of it for somebody who asked for less motion */
      await page.emulateMedia({ reducedMotion: "reduce" });
      await setWallet(page, wallet(500));
      await load(page);

      await page.locator(".balance-chip").focus();
      await page.keyboard.press("Enter");
      await dialog(page).waitFor();
      await settle(page, ".modal-content");
      const inside = () =>
        page.evaluate(() =>
          document
            .querySelector(".modal-content")
            .contains(document.activeElement)
        );
      ctx.check(await inside(), "the focus moves into the shop");

      /* Tab goes around and never leaves */
      const seen = new Set();
      let escaped = 0;
      /* close, the chosen tab, and of every deck its picture and its button */
      const stops = 2 + 2 * (await page.locator(".shop-item.deck").count());
      for (let i = 0; i < stops + 4; i++) {
        await page.keyboard.press("Tab");
        if (!(await inside())) escaped++;
        seen.add(
          await page.evaluate(
            () =>
              document.activeElement.id ||
              document.activeElement.getAttribute("aria-label") ||
              document.activeElement.className
          )
        );
      }
      ctx.check(
        escaped === 0,
        "Tab stays inside the shop",
        `${escaped} times outside`
      );
      ctx.check(
        seen.size === stops && seen.has("Close") && seen.has("shop-tab-deck"),
        "Tab reaches the close button, the tabs and every item",
        [...seen].join(" | ")
      );
      await page.keyboard.press("Shift+Tab");
      ctx.check(await inside(), "Shift+Tab stays inside the shop too");

      /* arrows change the section */
      await page.locator("#shop-tab-deck").focus();
      await page.keyboard.press("ArrowRight");
      ctx.check(
        (await tab(page)) === "shop-tab-board" &&
          (await page.evaluate(() => document.activeElement.id)) ===
            "shop-tab-board",
        "the right arrow moves to the next section"
      );
      await page.keyboard.press("End");
      ctx.check((await tab(page)) === "shop-tab-spell", "End goes to the last");
      await page.keyboard.press("ArrowRight");
      ctx.check(
        (await tab(page)) === "shop-tab-deck",
        "the arrows go around the sections"
      );

      /* a purchase by keys: Enter, Enter */
      const neon = action(page, "deck:neon");
      await neon.focus();
      await page.keyboard.press("Enter");
      ctx.check(
        (await neon.textContent()) === "Confirm",
        "Enter on Buy asks to confirm"
      );
      await page.keyboard.press("Tab");
      ctx.check(
        (await neon.textContent()) === "Buy",
        "moving on with Tab takes the purchase back"
      );
      await neon.focus();
      await watch(page, BALANCE);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(SECOND_PRESS_MS);
      await page.keyboard.press("Enter");
      await page.waitForFunction(
        () =>
          document.querySelector("#shop-item-deck-neon .item-action")
            ?.textContent === "Play"
      );
      await page.waitForTimeout(300);
      const jumped = await watched(page);
      ctx.check(
        jumped.length > 0 && jumped.every((n) => n === 500 - PRICE.neon),
        "with less motion the balance is simply the new amount",
        jumped.slice(0, 8).join(" ")
      );
      ctx.check(
        await page.evaluate(
          () =>
            getComputedStyle(document.querySelector("#shop-item-deck-neon"))
              .animationName === "none"
        ),
        "with less motion a purchase does not flash"
      );
      const now = await stored(page, WALLET_KEY);
      ctx.check(
        now.sparks === 500 - PRICE.neon && now.owned.join() === "deck:neon",
        "Enter on Confirm buys",
        JSON.stringify(now)
      );
      ctx.check(
        await page.evaluate(
          () =>
            document.activeElement ===
            document.querySelector("#shop-item-deck-neon .item-action")
        ),
        "the focus stays on the item that was bought"
      );

      await page.keyboard.press("Escape");
      await waitClosed(page);
      ctx.check(
        await page.evaluate(() =>
          document.activeElement.classList.contains("balance-chip")
        ),
        "Escape closes the shop and the focus returns to where it came from"
      );

      /* from a lock in the sidebar, and back to it */
      await openSidebar(ctx);
      await openSection(ctx, "DIFFICULTY");
      await page.locator(".dif-box.titan").focus();
      await page.keyboard.press("Enter");
      await dialog(page).waitFor();
      await settle(page, ".modal-content");
      await checkAt(ctx, "board:titan", "by keyboard");
      await page.keyboard.press("Escape");
      await waitClosed(page);
      ctx.check(
        await page.evaluate(() =>
          document.activeElement.classList.contains("titan")
        ),
        "the focus returns to the locked board"
      );
      if (await isCompact(page)) {
        ctx.check(
          await waitSidebar(page, true),
          "closing the shop leaves the drawer open"
        );
      }
      await settleBoard(page);
    },
  };
};
