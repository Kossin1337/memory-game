/*
 * Device matrix end-to-end suite. Plain node, needs Playwright with Chromium.
 *
 *   yarn build && yarn start -p 3000
 *   node e2e/run.js
 *
 * Environment:
 *   BASE_URL     app under test (default http://localhost:3000)
 *   SHOT_DIR     screenshots and results.json (default <tmp>/memory-e2e)
 *   ONLY         regular expression, run matching devices only
 *   SCENARIOS    regular expression, run matching scenarios only
 *   CONCURRENCY  devices run in parallel (default 3)
 *
 * Exits with 1 if any check fails. Warnings don't fail the run.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { chromium, devices } = require("playwright");

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const SHOT_DIR = process.env.SHOT_DIR || path.join(os.tmpdir(), "memory-e2e");
const ONLY = new RegExp(process.env.ONLY || "", "i");
const SCENARIOS = new RegExp(process.env.SCENARIOS || "", "i");
const CONCURRENCY = Number(process.env.CONCURRENCY) || 3;

/* must match the app's compact breakpoint */
const COMPACT_QUERY = "(max-width: 899px), (max-height: 499px)";
const PREFERENCES_KEY = "memory-game:preferences";
const STATISTICS_KEY = "memory-game:statistics";
const WALLET_KEY = "memory-game:wallet";
/* set by setWallet: this scenario brings its own wallet */
const OWN_WALLET = "e2e:own-wallet";

const DIFFICULTIES = {
  easy: [3, 4],
  casual: [4, 5],
  hard: [5, 6],
  ultra: [6, 7],
  mega: [7, 8],
  giga: [8, 9],
  titan: [9, 10],
};
/* the boards with spells: two of them are bought in the shop */
const BIG_BOARDS = ["mega", "giga", "titan"];
/* a big board never shrinks below this under a finger, it scrolls instead */
const SCROLL_CARD = 34;

const THEMES = [
  "green",
  "yellow",
  "purple",
  "blue",
  "magenta",
  "red",
  "neon-pink",
  "neon-cyan",
  "neon-lime",
  "neon-orange",
];

const MIN_CARD = 32; /* below this a card can't be hit: failure */
const TOUCH = 44;
const MAX_CARD = 260;
/* the app's largest card: when both orientations reach it, either is fine */
const CAPPED_CARD = 180;

const inset = (top, bottom, side = 0) => ({
  top,
  bottom,
  left: side,
  right: side,
});
/* devices with rounded screens, as iOS reports them */
const INSETS = {
  "iphone-13": inset(47, 34),
  "iphone-13-landscape": inset(0, 21, 47),
  "iphone-14": inset(47, 34),
  "iphone-14-landscape": inset(0, 21, 47),
  "ipad-pro-11": inset(24, 20),
  "ipad-pro-11-landscape": inset(24, 20),
};

const device = (label, name) => ({ label, options: devices[name] });
const desktop = (width, height) => ({
  label: `desktop-${width}x${height}`,
  options: { viewport: { width, height } },
});
const both = (label, name) => [
  device(label, name),
  device(`${label}-landscape`, `${name} landscape`),
];

const MATRIX = [
  /* Playwright's "iPhone SE" is the 320x568 first generation */
  ...both("small-320x568", "iPhone SE"),
  ...both("iphone-se3", "iPhone SE (3rd gen)"),
  ...both("iphone-13", "iPhone 13"),
  ...both("iphone-14", "iPhone 14"),
  ...both("pixel-7", "Pixel 7"),
  ...both("pixel-9-pro-xl", "Pixel 9 Pro XL"),
  ...both("ipad-mini", "iPad Mini"),
  ...both("ipad-pro-11", "iPad Pro 11"),
  desktop(1280, 720),
  desktop(1440, 900),
  desktop(1920, 1080),
];

/* ---------- reporting ---------- */

const results = [];

const reporter = (deviceName, scenario) => {
  const add = (level, name, detail) =>
    results.push({ device: deviceName, scenario, level, name, detail });
  return {
    check(ok, name, detail = "") {
      /* TRACE=1 prints every check as it is made, to see where a run stops */
      if (process.env.TRACE)
        console.log(`${deviceName} ${ok ? "ok  " : "FAIL"} ${name}`);
      add(ok ? "pass" : "fail", name, ok ? "" : detail);
      return ok;
    },
    warn(ok, name, detail = "") {
      if (!ok) add("warn", name, detail);
      return ok;
    },
  };
};

/* ---------- page helpers ---------- */

const isCompact = (page) =>
  page.evaluate((q) => matchMedia(q).matches, COMPACT_QUERY);

const press = (ctx, locator) => (ctx.touch ? locator.tap() : locator.click());

/* waits until an element stops moving (modals and the drawer animate) */
const settle = async (page, selector) => {
  let previous = "";
  for (let i = 0; i < 30; i++) {
    const current = await page.evaluate((s) => {
      const el = document.querySelector(s);
      if (!el) return "none";
      const r = el.getBoundingClientRect();
      return `${r.x},${r.y},${r.width},${r.height},${
        getComputedStyle(el).opacity
      }`;
    }, selector);
    if (current === previous) return;
    previous = current;
    await page.waitForTimeout(80);
  }
};

/* cards scale and fade in one after another, measure only when all have landed */
const settleBoard = (page) =>
  page.waitForFunction(() =>
    [...document.querySelectorAll(".card")].every(
      (el) =>
        Number(getComputedStyle(el).opacity) > 0.99 &&
        Math.abs(el.getBoundingClientRect().width - el.offsetWidth) < 1
    )
  );

const load = async (page, cards = 12) => {
  await page.goto(BASE_URL, { waitUntil: "load" });
  await page.waitForFunction(
    (n) => document.querySelectorAll(".card").length === n,
    cards
  );
  await page.waitForFunction(() =>
    [...document.images].every((img) => img.complete)
  );
  await settleBoard(page);
  await settle(page, ".sidebar");
  await page.waitForTimeout(300);
};

/* a wallet that owns everything the shop sells, see src/game/shop.ts */
const fullWallet = (wallet = {}) => ({
  version: 1,
  sparks: 0,
  earned: 0,
  /* owning it all unlocks awards: they are paid, the balance stays 0 */
  paid: [
    "owned-1",
    "owned-5",
    "owned-all",
    "decks-owned-all",
    "spells-own-all",
  ].map((id) => `achievement:${id}`),
  owned: [
    ...["ghosts", "monsters", "neon", "trippy", "freaks", "vices"].map(
      (id) => `deck:${id}`
    ),
    ...["easy", "casual", "hard", "ultra", "mega", "giga", "titan"].map(
      (id) => `board:${id}`
    ),
    ...["glimpse", "ward", "echo", "chain", "nova"].map((id) => `spell:${id}`),
  ],
  casts: {},
  ...wallet,
});

/*
 * Scenarios pick decks and boards as they like: every page starts as a player
 * who owns all of them, before the app runs. A scenario about the shop sets
 * its own wallet with setWallet.
 */
const ownEverything = (context) =>
  context.addInitScript(
    ([key, marker, wallet]) => {
      try {
        if (localStorage.getItem(marker) !== null) return;
        if (localStorage.getItem(key) === null)
          localStorage.setItem(key, wallet);
      } catch {
        /* a page without storage, e.g. about:blank */
      }
    },
    [WALLET_KEY, OWN_WALLET, JSON.stringify(fullWallet())]
  );

/*
 * The wallet of this scenario from the next load on: an object as it is
 * stored, or null for a player who does not have one yet.
 */
const setWallet = async (page, wallet) => {
  if (!page.url().startsWith(BASE_URL))
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await page.evaluate(
    ([key, marker, value]) => {
      localStorage.setItem(marker, "1");
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    },
    [WALLET_KEY, OWN_WALLET, wallet === null ? null : JSON.stringify(wallet)]
  );
};

/* the same wallet, for the scenarios that change a part of it */
const FULL_WALLET = fullWallet();

const loadDifficulty = async (page, difficultyId, settings = {}, wallet) => {
  const [rows, cols] = DIFFICULTIES[difficultyId];
  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await page.evaluate(
    (entries) =>
      entries.forEach(([key, value]) => localStorage.setItem(key, value)),
    [
      [
        PREFERENCES_KEY,
        JSON.stringify({
          difficultyId,
          deckId: "ghosts",
          theme: "yellow",
          ...settings,
        }),
      ],
      /* the big boards are bought: the wallet of these tests has them */
      ...(wallet || BIG_BOARDS.includes(difficultyId)
        ? [[WALLET_KEY, JSON.stringify({ ...FULL_WALLET, ...wallet })]]
        : []),
    ]
  );
  await load(page, rows * cols);
};

const shot = (ctx, name) =>
  ctx.page.screenshot({
    path: path.join(SHOT_DIR, `${ctx.device}-${name}.png`),
  });

const board = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll(".card")].map((card) => ({
      src: card.querySelector("img.front").getAttribute("src"),
      flipped: card.classList.contains("flipped"),
      matched: card.classList.contains("matched"),
    }))
  );

/* [[i, j], ...] indexes of the matching cards */
const pairs = async (page) => {
  const bySrc = new Map();
  (await board(page)).forEach(({ src }, i) =>
    bySrc.set(src, [...(bySrc.get(src) || []), i])
  );
  return [...bySrc.values()];
};

const turns = async (page) =>
  Number(await page.locator(".turn-number").textContent());

const card = (page, i) => page.locator(".card").nth(i);

const centre = async (locator) => {
  const { x, y, width, height } = await locator.boundingBox();
  return [x + width / 2, y + height / 2];
};

/* ---------- geometry ---------- */

const checkNoPageOverflow = async (ctx, where) => {
  const o = await ctx.page.evaluate(() => {
    const root = document.documentElement;
    return {
      x: Math.max(root.scrollWidth, document.body.scrollWidth) - innerWidth,
      y: Math.max(root.scrollHeight, document.body.scrollHeight) - innerHeight,
    };
  });
  /* isMobile grows innerWidth to fit the content, so compare the set size */
  const size = await ctx.page.evaluate(() => [innerWidth, innerHeight]);
  const { width, height } = ctx.page.viewportSize();
  ctx.check(
    o.x <= 0 && size[0] <= width,
    `no horizontal overflow (${where})`,
    `overflow ${o.x}px, layout width ${size[0]} of ${width}`
  );
  ctx.check(
    o.y <= 0 && size[1] <= height,
    `no vertical page overflow (${where})`,
    `overflow ${o.y}px, layout height ${size[1]} of ${height}`
  );
};

const checkBoard = async (ctx, difficultyId, where = difficultyId) => {
  const { page } = ctx;
  const viewport = page.viewportSize();
  const compact = await isCompact(page);
  const [rows, cols] = DIFFICULTIES[difficultyId];

  /* cards thrown onto a board that scrolls stretch it for a moment: wait */
  await page
    .waitForFunction(
      () => {
        if (!document.querySelector(".grid-wrapper")?.dataset.scroll)
          return true;
        const scroller = document.querySelector(".board-scroll");
        const now = `${scroller.scrollWidth}x${scroller.scrollHeight}`;
        const same = window.__boardSize === now;
        window.__boardSize = now;
        return same;
      },
      null,
      { polling: 250, timeout: 5000 }
    )
    .catch(() => {});

  const data = await page.evaluate(() => {
    const rect = (el) => {
      const r = el.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    };
    /* a big board on a small screen scrolls one way inside its own box */
    const scroll = document.querySelector(".grid-wrapper").dataset.scroll;
    const scroller = document.querySelector(".board-scroll");
    const view = scroll ? rect(scroller) : null;
    const elements = [...document.querySelectorAll(".card")];
    const cards = elements.map((el) => ({
      ...rect(el),
      w: el.offsetWidth,
      h: el.offsetHeight,
      covered: true,
    }));
    /* every card is looked at where it shows, page by page of the scroll */
    const stops = (way) => {
      const moves = scroll === way || scroll === "both";
      const [all, shown] =
        way === "x"
          ? [scroller?.scrollWidth, scroller?.clientWidth]
          : [scroller?.scrollHeight, scroller?.clientHeight];
      const far = moves ? all - shown : 0;
      const list = [0];
      while (list[list.length - 1] < far)
        list.push(Math.min(far, list[list.length - 1] + shown * 0.6));
      return list;
    };
    stops("x").forEach((left) =>
      stops("y").forEach((top) => {
        if (scroll) scroller.scrollTo(left, top);
        elements.forEach((el, i) => {
          const box = rect(el);
          const x = (box.l + box.r) / 2;
          const y = (box.t + box.b) / 2;
          if (view && (x < view.l || x > view.r || y < view.t || y > view.b))
            return;
          const hit = document.elementFromPoint(x, y);
          if (hit && el.contains(hit)) cards[i].covered = false;
        });
      })
    );
    if (scroll) scroller.scrollTo(0, 0);
    /* the board as it is laid out: a card that tilts or jumps is not more
       board to scroll to, and what it sticks out by is cut, not scrolled */
    const laid = document.querySelector(".card-grid");
    const pad = scroll && getComputedStyle(scroller);
    const overflow = scroll && {
      x: Math.round(
        laid.offsetWidth -
          (scroller.clientWidth -
            parseFloat(pad.paddingLeft) -
            parseFloat(pad.paddingRight))
      ),
      y: Math.round(
        laid.offsetHeight -
          (scroller.clientHeight -
            parseFloat(pad.paddingTop) -
            parseFloat(pad.paddingBottom))
      ),
      touch: getComputedStyle(scroller).touchAction,
      contain: getComputedStyle(scroller).overscrollBehavior,
    };
    const chrome = [
      ".navigation-header",
      ".turn-number",
      ".menu-button",
      ".settings-button",
      ".play-again-button",
    ].flatMap((selector) => {
      const el = document.querySelector(selector);
      if (!el || !el.getClientRects().length) return [];
      return [{ selector, ...rect(el) }];
    });
    const wrapper = document.querySelector(".grid-wrapper");
    const area = {
      w: wrapper.clientWidth,
      h: wrapper.clientHeight,
      gap: parseFloat(
        getComputedStyle(document.querySelector(".card-grid")).columnGap
      ),
    };
    return { cards, chrome, scroll, view, overflow, area };
  });

  const overlap = (a, b) =>
    Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 &&
    Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;

  const { cards, chrome, scroll, view, overflow, area } = data;
  ctx.check(
    cards.length === rows * cols,
    `card count (${where})`,
    `${cards.length}`
  );

  /* of a board that scrolls, the part that shows is what has to fit */
  const clip = (c) =>
    view
      ? {
          ...c,
          l: Math.max(c.l, view.l),
          t: Math.max(c.t, view.t),
          r: Math.min(c.r, view.r),
          b: Math.min(c.b, view.b),
        }
      : c;
  const visible = cards.map(clip).filter((c) => c.r > c.l && c.b > c.t);
  const outside = visible.filter(
    (c) =>
      c.l < -0.5 ||
      c.t < -0.5 ||
      c.r > viewport.width + 0.5 ||
      c.b > viewport.height + 0.5
  );
  ctx.check(
    outside.length === 0,
    `every card inside viewport (${where})`,
    `${outside.length}/${cards.length} outside`
  );

  if (scroll) {
    const fine = await page.evaluate(
      () => matchMedia("(pointer: fine)").matches
    );
    ctx.check(
      BIG_BOARDS.includes(difficultyId) && !fine,
      `only a big board under a finger scrolls (${where})`,
      `${difficultyId} scrolls ${scroll}`
    );
    /* both ways only where one way would leave cards too small to hit */
    const both = scroll === "both";
    const across = scroll === "x" ? "y" : "x";
    ctx.check(
      both
        ? overflow.x > 1 && overflow.y > 1
        : overflow[scroll] > 1 && overflow[across] <= 1,
      both
        ? `board scrolls both ways (${where})`
        : `board scrolls one way only (${where})`,
      `x ${overflow.x}px, y ${overflow.y}px`
    );
    ctx.check(
      (both
        ? /pan-x/.test(overflow.touch) && /pan-y/.test(overflow.touch)
        : overflow.touch === `pan-${scroll}`) && overflow.contain !== "auto",
      `board scroll does not move the page (${where})`,
      `touch-action ${overflow.touch}, overscroll ${overflow.contain}`
    );
    /* across the scroll every card shows whole */
    const cut = cards.filter((c) =>
      both
        ? false
        : scroll === "x"
          ? c.t < view.t - 0.5 || c.b > view.b + 0.5
          : c.l < view.l - 0.5 || c.r > view.r + 0.5
    );
    ctx.check(
      cut.length === 0,
      `no card is cut across the scroll (${where})`,
      `${cut.length} cut`
    );
    ctx.check(
      Math.min(...cards.map((c) => Math.min(c.w, c.h))) >= SCROLL_CARD,
      `a board that scrolls keeps cards of ${SCROLL_CARD}px (${where})`,
      `${Math.min(...cards.map((c) => c.w))}px`
    );
  }

  const overlapping = cards.filter((c, i) =>
    cards.some((d, j) => j > i && overlap(c, d))
  );
  ctx.check(
    overlapping.length === 0,
    `cards don't overlap each other (${where})`,
    `${overlapping.length} overlapping`
  );

  chrome.forEach((el) => {
    const hits = visible.filter((c) => overlap(c, el)).length;
    ctx.check(
      hits === 0,
      `cards clear of ${el.selector} (${where})`,
      `${hits} cards overlap it`
    );
  });

  const covered = cards.filter((c) => c.covered).length;
  ctx.check(
    covered === 0,
    `no card is covered (${where})`,
    `${covered} cards not hittable at their centre`
  );

  const sizes = cards.map((c) => Math.min(c.w, c.h));
  const min = Math.min(...sizes);
  const max = Math.max(...cards.map((c) => Math.max(c.w, c.h)));
  ctx.check(
    min >= MIN_CARD && max <= MAX_CARD,
    `card size ${MIN_CARD}-${MAX_CARD}px (${where})`,
    `${min}-${max}px`
  );
  if (compact)
    ctx.warn(
      min >= TOUCH,
      `card is a ${TOUCH}px touch target (${where})`,
      `${min}px`
    );
  ctx.check(
    cards.every((c) => Math.abs(c.w - c.h) <= 2),
    `cards are square (${where})`,
    `${cards[0]?.w}x${cards[0]?.h}`
  );

  const distinct = (key) =>
    new Set(cards.map((c) => Math.round(c[key] / 4))).size;
  const big = BIG_BOARDS.includes(difficultyId);
  if (
    compact &&
    !big &&
    viewport.height > viewport.width &&
    min < CAPPED_CARD
  ) {
    ctx.check(
      distinct("l") === Math.min(rows, cols),
      `portrait board is transposed (${where})`,
      `${distinct("l")} columns, expected ${Math.min(rows, cols)}`
    );
  }
  /* a big board has a spell bar over it: it lies the way its own area does */
  if (big && !scroll) {
    const across = distinct("l");
    const down = (rows * cols) / across;
    const fill = (space, count) => (space - (count - 1) * area.gap) / count;
    const other = Math.min(fill(area.w, down), fill(area.h, across));
    ctx.check(
      min >= Math.min(other, CAPPED_CARD) - 1,
      `board lies the way that gives the larger cards (${where})`,
      `${min}px in ${across} columns, ${other.toFixed(1)}px turned`
    );
  }
};

/* every matching, visible element is at least 44x44 */
const checkTouchTargets = async (ctx, selectors, where) => {
  if (!(await isCompact(ctx.page))) return;
  const small = await ctx.page.evaluate(
    ([list, size]) =>
      list.flatMap((selector) =>
        [...document.querySelectorAll(selector)]
          .filter((el) => el.getClientRects().length)
          /* offset sizes ignore transforms of running animations */
          .filter((el) => el.offsetWidth < size || el.offsetHeight < size)
          .map((el) => `${selector} ${el.offsetWidth}x${el.offsetHeight}`)
      ),
    [selectors, TOUCH]
  );
  ctx.check(
    small.length === 0,
    `touch targets >= ${TOUCH}px (${where})`,
    [...new Set(small)].join(", ")
  );
};

/* ---------- drawer ---------- */

const sidebarShown = (page) =>
  page.evaluate(() => {
    const el = document.querySelector(".sidebar");
    if (!el) return false;
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    if (style.opacity === "0") return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.right > 1 && r.left < innerWidth - 1;
  });

const waitSidebar = async (page, shown) => {
  for (let i = 0; i < 25; i++) {
    await settle(page, ".sidebar");
    if ((await sidebarShown(page)) === shown) return true;
    await page.waitForTimeout(100);
  }
  return false;
};

/* makes the sidebar usable, on compact screens that means opening the drawer */
const openSidebar = async (ctx) => {
  if (!(await isCompact(ctx.page)) || (await sidebarShown(ctx.page))) return;
  await press(ctx, ctx.page.locator(".menu-button"));
  if (!(await waitSidebar(ctx.page, true)))
    throw new Error("drawer did not open");
};

const openSection = async (ctx, title) => {
  const header = ctx.page.locator(".nav-header", { hasText: title });
  if ((await header.getAttribute("aria-expanded")) !== "true")
    await press(ctx, header);
};

/* ---------- modals ---------- */

const checkModal = async (ctx, name, content) => {
  const { page } = ctx;
  await page.locator(content).waitFor();
  await settle(page, ".modal-content");
  await page.waitForTimeout(150);
  const viewport = page.viewportSize();

  const data = await page.evaluate(() => {
    const el = document.querySelector(".modal-content");
    const r = el.getBoundingClientRect();
    const close = el.querySelector(".modal-close");
    const c = close.getBoundingClientRect();
    const hit = document.elementFromPoint(
      c.left + c.width / 2,
      c.top + c.height / 2
    );
    return {
      l: r.left,
      t: r.top,
      r: r.right,
      b: r.bottom,
      extraX: el.scrollWidth - el.clientWidth,
      closeHit: !!hit && close.contains(hit),
    };
  });

  ctx.check(
    data.l >= -0.5 &&
      data.t >= -0.5 &&
      data.r <= viewport.width + 0.5 &&
      data.b <= viewport.height + 0.5,
    `${name} modal fits the viewport`,
    JSON.stringify(data)
  );
  ctx.check(
    data.extraX <= 1,
    `${name} modal has no horizontal scroll`,
    `${data.extraX}px`
  );
  ctx.check(data.closeHit, `${name} modal close button is on top`);

  /* a tall modal may scroll, but everything must be reachable */
  const controls = page.locator(
    ".modal-content button:not([disabled]), .modal-content input"
  );
  const unreachable = [];
  for (const control of await controls.all()) {
    await control.scrollIntoViewIfNeeded();
    const ok = await control.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2
      );
      return !!hit && (el === hit || el.contains(hit));
    });
    if (!ok)
      unreachable.push(
        await control.evaluate((el) => el.outerHTML.slice(0, 60))
      );
  }
  ctx.check(
    unreachable.length === 0,
    `${name} modal controls are reachable`,
    unreachable.join(" ")
  );
  await page.evaluate(
    () => (document.querySelector(".modal-content").scrollTop = 0)
  );

  await checkTouchTargets(
    ctx,
    [".modal-content button", ".modal-content input"],
    `${name} modal`
  );
  await checkNoPageOverflow(ctx, `${name} modal`);
  await shot(ctx, `modal-${name}`);
};

const closeModal = async (ctx) => {
  await press(ctx, ctx.page.locator(".modal-close"));
  await ctx.page.locator(".modal-content").waitFor({ state: "detached" });
};

/* ---------- scenarios ---------- */

const solve = async (ctx, play) => {
  for (const pair of await pairs(ctx.page)) {
    for (const i of pair) await play(i);
  }
};

const scenarios = {
  async boards(ctx) {
    for (const difficultyId of Object.keys(DIFFICULTIES)) {
      await loadDifficulty(ctx.page, difficultyId);
      await checkNoPageOverflow(ctx, difficultyId);
      await checkBoard(ctx, difficultyId);
      await checkTouchTargets(
        ctx,
        [".menu-button", ".settings-button", ".play-again-button"],
        `main screen ${difficultyId}`
      );
      await shot(ctx, `board-${difficultyId}`);
    }
  },

  async game(ctx) {
    const { page } = ctx;
    await load(page);
    const all = await pairs(page);
    const [first] = all[0];
    const [other] = all[1];

    await press(ctx, card(page, first));
    ctx.check(
      (await board(page))[first].flipped,
      `${ctx.touch ? "tap" : "click"} flips a card`
    );
    await press(ctx, card(page, other));
    ctx.check((await turns(page)) === 1, "a mismatch counts one turn");
    await page.waitForFunction(
      () => !document.querySelector(".card.flipped"),
      null,
      { timeout: 3000 }
    );
    ctx.check(true, "mismatched cards flip back");

    await solve(ctx, (i) => press(ctx, card(page, i)));
    await page.locator(".game-finished").waitFor();
    const state = await board(page);
    ctx.check(
      state.every((c) => c.matched),
      "full game can be won"
    );
    ctx.check(
      (await turns(page)) === all.length + 1,
      "turn counter is right",
      `${await turns(page)}`
    );
    await checkModal(ctx, "win", ".game-finished");
    await closeModal(ctx);

    await press(ctx, page.locator(".play-again-button"));
    await page.waitForFunction(
      () => !document.querySelector(".card.flipped"),
      null,
      { timeout: 3000 }
    );
    ctx.check((await turns(page)) === 0, "new game resets the turn counter");

    /* statistics survive a reload, then can be reset */
    await load(page);
    await openSidebar(ctx);
    await openSection(ctx, "STATISTICS");
    const total = page.locator(".total-games-value");
    ctx.check(
      (await total.textContent()) === "1",
      "statistics persist after reload",
      await total.textContent()
    );
    await load(page);
    await press(ctx, page.locator(".settings-button"));
    await press(ctx, page.locator(".reset-stats"));
    await press(ctx, page.locator(".reset-stats"));
    const stored = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)),
      STATISTICS_KEY
    );
    ctx.check(stored.easy.games === 0, "statistics can be reset");
  },

  async drawer(ctx) {
    const { page } = ctx;
    await load(page);
    const menu = page.locator(".menu-button");

    if (!(await isCompact(page))) {
      ctx.check(await sidebarShown(page), "sidebar is shown on large screens");
      ctx.check(!(await menu.isVisible()), "no menu button on large screens");
      return;
    }

    ctx.check(!(await sidebarShown(page)), "drawer starts closed");
    if (!ctx.check(await menu.isVisible(), "menu button exists")) return;
    const box = await menu.boundingBox();
    ctx.check(
      box.x < page.viewportSize().width / 2 && box.y < TOUCH * 2,
      "menu button is top left",
      JSON.stringify(box)
    );

    await openSidebar(ctx);
    ctx.check(true, "drawer opens");
    const rect = await page.locator(".sidebar").boundingBox();
    const viewport = page.viewportSize();
    ctx.check(
      rect.x >= -0.5 &&
        rect.x + rect.width <= viewport.width + 0.5 &&
        rect.y >= -0.5 &&
        rect.y + rect.height <= viewport.height + 0.5,
      "drawer fits the viewport",
      JSON.stringify(rect)
    );
    ctx.check(
      await page.locator(".sidebar-backdrop").isVisible(),
      "drawer has a backdrop"
    );
    await checkNoPageOverflow(ctx, "drawer open");

    for (const title of ["DECKS", "STATISTICS"]) await openSection(ctx, title);
    await checkTouchTargets(
      ctx,
      [".nav-header", ".dif-box", "button.deck", ".action-container"],
      "drawer"
    );
    /* the drawer content must scroll to its last element */
    for (const selector of [
      ".difficulty.ultra",
      ".action-container.register",
    ]) {
      const target = page.locator(selector);
      await target.scrollIntoViewIfNeeded();
      const r = await target.boundingBox();
      ctx.check(
        r && r.y >= -0.5 && r.y + r.height <= viewport.height + 0.5,
        `drawer can scroll to ${selector}`,
        JSON.stringify(r)
      );
    }
    await shot(ctx, "drawer");

    /* the part of the backdrop next to the drawer */
    const x = viewport.width - 8;
    const y = viewport.height / 2;
    if (ctx.touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    ctx.check(await waitSidebar(page, false), "backdrop closes the drawer");

    await openSidebar(ctx);
    await page.keyboard.press("Escape");
    ctx.warn(await waitSidebar(page, false), "Escape closes the drawer");

    await load(page);
    await openSidebar(ctx);
    await openSection(ctx, "DIFFICULTY");
    await press(ctx, page.locator(".dif-box.casual"));
    ctx.check(
      await waitSidebar(page, false),
      "selecting a difficulty closes the drawer"
    );
    ctx.check(
      (await page.locator(".card").count()) === 20,
      "selecting a difficulty deals its board"
    );

    await openSidebar(ctx);
    await openSection(ctx, "DECKS");
    await press(ctx, page.locator("button.deck").nth(1));
    ctx.check(
      await waitSidebar(page, false),
      "selecting a deck closes the drawer"
    );
  },

  async modals(ctx) {
    const { page } = ctx;
    await load(page);

    await press(ctx, page.locator(".settings-button"));
    await checkModal(ctx, "settings", ".settings");
    await page.keyboard.press("Escape");
    await page.locator(".modal-content").waitFor({ state: "detached" });
    ctx.check(true, "Escape closes a modal");

    for (const name of ["login", "register"]) {
      await load(page);
      await openSidebar(ctx);
      await press(ctx, page.locator(`.action-container.${name}`));
      await checkModal(ctx, name, `.${name}-modal`);
      await closeModal(ctx);
    }
  },

  async rotation(ctx) {
    const { page } = ctx;
    const { width, height } = page.viewportSize();

    for (const difficultyId of ["easy", "ultra", "titan"]) {
      await page.setViewportSize({ width, height });
      await loadDifficulty(page, difficultyId);
      const all = await pairs(page);
      for (const i of [...all[0], all[1][0]]) await press(ctx, card(page, i));
      const before = await board(page);
      const turnsBefore = await turns(page);

      await page.setViewportSize({ width: height, height: width });
      await page.waitForTimeout(400);
      await settleBoard(page);
      ctx.check(
        JSON.stringify(await board(page)) === JSON.stringify(before) &&
          (await turns(page)) === turnsBefore,
        `rotation keeps the game state (${difficultyId})`
      );
      await checkNoPageOverflow(ctx, `${difficultyId} rotated`);
      await checkBoard(ctx, difficultyId, `${difficultyId} rotated`);

      await page.setViewportSize({ width, height });
      await page.waitForTimeout(400);
      await press(ctx, card(page, all[1][1]));
      ctx.check(
        (await board(page))[all[1][1]].matched,
        `game continues after rotating back (${difficultyId})`
      );
    }
  },

  async keyboard(ctx) {
    const { page } = ctx;
    await load(page);
    const compact = await isCompact(page);

    let reached = false;
    let strayed = "";
    for (let i = 0; i < 60 && !reached; i++) {
      await page.keyboard.press("Tab");
      const focus = await page.evaluate(() => ({
        card: !!document.activeElement?.classList.contains("card"),
        sidebar: !!document.activeElement?.closest(".sidebar"),
        name: document.activeElement?.className,
      }));
      if (focus.sidebar) strayed = focus.name;
      reached = focus.card;
    }
    ctx.check(reached, "Tab reaches the cards");
    if (compact)
      ctx.check(
        !strayed,
        "closed drawer is not focusable",
        `focused ${strayed}`
      );
    if (reached) {
      const outline = await page.evaluate(
        () => getComputedStyle(document.activeElement).outlineStyle
      );
      ctx.check(outline !== "none", "focused card has a visible outline");
    }

    /* arrows follow what is on screen, also when the board is turned */
    const focused = () =>
      page.evaluate(() => {
        const r = document.activeElement.getBoundingClientRect();
        return { x: Math.round(r.left), y: Math.round(r.top) };
      });
    await card(page, 0).focus();
    const start = await focused();
    await page.keyboard.press("ArrowRight");
    const right = await focused();
    await page.keyboard.press("ArrowDown");
    const down = await focused();
    ctx.check(
      right.x > start.x &&
        right.y === start.y &&
        down.x === right.x &&
        down.y > right.y,
      "arrow keys move between cards",
      JSON.stringify({ start, right, down })
    );

    const all = await pairs(page);
    let key = "Enter";
    await solve(ctx, async (i) => {
      await card(page, i).focus();
      await page.keyboard.press(key);
      key = key === "Enter" ? "Space" : "Enter";
    });
    await page.locator(".game-finished").waitFor();
    ctx.check(
      (await turns(page)) === all.length,
      "game can be won with the keyboard"
    );

    /* the biggest board: the arrows bring the focused card into view */
    await loadDifficulty(page, "titan");
    const scroll = await page.evaluate(
      () => document.querySelector(".grid-wrapper").dataset.scroll
    );
    const inView = () =>
      page.evaluate(() => {
        const box = document
          .querySelector(".board-scroll")
          .getBoundingClientRect();
        const r = document.activeElement.getBoundingClientRect();
        return (
          document.activeElement.classList.contains("card") &&
          r.left >= box.left - 1 &&
          r.right <= box.right + 1 &&
          r.top >= box.top - 1 &&
          r.bottom <= box.bottom + 1 &&
          r.bottom <= innerHeight + 1 &&
          r.right <= innerWidth + 1
        );
      });
    await card(page, 0).focus();
    let lost = 0;
    const there = scroll === "x" ? "ArrowRight" : "ArrowDown";
    const back = scroll === "x" ? "ArrowLeft" : "ArrowUp";
    for (const arrow of [...Array(9).fill(there), ...Array(9).fill(back)]) {
      await page.keyboard.press(arrow);
      if (!(await inView())) lost++;
    }
    ctx.check(
      lost === 0,
      `arrow keys keep the focused card in view (titan${
        scroll ? `, scrolls ${scroll}` : ""
      })`,
      `${lost} of 18 steps left it out of view`
    );
    const last = (await page.locator(".card").count()) - 1;
    await card(page, last).focus();
    ctx.check(await inView(), "focus brings the last card into view (titan)");
    await page.keyboard.press("Enter");
    ctx.check(
      (await board(page))[last].flipped,
      "a card of the biggest board turns with the keyboard"
    );
  },

  /* notches and home indicators, emulated through the DevTools protocol */
  async safearea(ctx) {
    const { page } = ctx;
    const insets = INSETS[ctx.device];
    if (!insets) return;
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setSafeAreaInsetsOverride", { insets });
    const { width, height } = page.viewportSize();

    for (const difficultyId of ["ultra", "titan"]) {
      await loadDifficulty(page, difficultyId);
      const boxes = await page.evaluate(() => {
        /* of a board that scrolls only the box it scrolls in has to fit */
        const scrolls =
          !!document.querySelector(".grid-wrapper").dataset.scroll;
        return [
          scrolls ? ".board-scroll" : ".card",
          ".navigation-header",
          ".menu-button",
          ".settings-button",
          ".turn-number",
          ".play-again-button",
          ".spell",
          ".mana-meter",
        ].flatMap((selector) =>
          [...document.querySelectorAll(selector)]
            .filter((el) => el.getClientRects().length)
            .map((el) => {
              const r = el.getBoundingClientRect();
              return { selector, l: r.left, t: r.top, r: r.right, b: r.bottom };
            })
        );
      });
      const outside = boxes.filter(
        (b) =>
          b.l < insets.left - 0.5 ||
          b.t < insets.top - 0.5 ||
          b.r > width - insets.right + 0.5 ||
          b.b > height - insets.bottom + 0.5
      );
      ctx.check(
        outside.length === 0,
        `everything is inside the safe area (${difficultyId})`,
        [...new Set(outside.map((b) => b.selector))].join(" ") +
          (outside[0] ? ` (bottom ${outside.at(-1).b} of ${height})` : "")
      );
      const header = boxes.find((b) => b.selector === ".navigation-header");
      ctx.check(
        header.t - insets.top <= 24,
        `safe area is not applied twice (${difficultyId})`,
        `header ${header.t - insets.top}px below the ${insets.top}px inset`
      );
      await checkBoard(ctx, difficultyId, `${difficultyId} with insets`);
      if (difficultyId === "titan") await shot(ctx, "safearea-titan");
    }
    await shot(ctx, "safearea");
  },

  /* every theme in both modes: readable, and the choice is applied at once */
  async themes(ctx) {
    const { page } = ctx;
    await load(page);

    const themes = await page.evaluate((ids) => {
      const root = document.documentElement;
      const channels = (color) => {
        const probe = document.createElement("i");
        probe.style.color = color;
        document.body.append(probe);
        const rgb = getComputedStyle(probe)
          .color.match(/[\d.]+/g)
          .map(Number);
        probe.remove();
        return rgb;
      };
      const luminance = (color) => {
        const [r, g, b] = channels(color).map((v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const before = { ...root.dataset };

      const out = [];
      for (const mode of ["dark", "light"]) {
        for (const theme of ids) {
          root.dataset.mode = mode;
          root.dataset.theme = theme;
          const style = getComputedStyle(root);
          const text = luminance(style.getPropertyValue("--main-yellow"));
          const ratios = ["--main-bg", "--panel-bg"].map((name) => {
            const back = luminance(style.getPropertyValue(name));
            return (
              (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05)
            );
          });
          out.push({ mode, theme, ratio: Math.min(...ratios) });
        }
      }
      root.dataset.mode = before.mode || "";
      root.dataset.theme = before.theme || "";
      if (!before.mode) delete root.dataset.mode;
      return out;
    }, THEMES);
    ctx.check(themes.length >= 18, "every theme has a dark and a light mode");
    for (const { mode, theme, ratio } of themes) {
      ctx.check(
        ratio >= 4.5,
        `${theme} is readable in ${mode} mode`,
        `contrast ${ratio.toFixed(2)}`
      );
    }

    await press(ctx, page.locator(".settings-button"));
    await press(ctx, page.locator(".mode.light"));
    await press(ctx, page.locator(".theme.neon-cyan"));
    const applied = await page.evaluate(() => ({
      ...document.documentElement.dataset,
      scheme: getComputedStyle(document.documentElement).colorScheme,
      bar: document.querySelector('meta[name="theme-color"]').content,
      background: getComputedStyle(document.body).backgroundColor,
    }));
    ctx.check(
      applied.mode === "light" && applied.theme === "neon-cyan",
      "mode and theme are applied at once",
      JSON.stringify(applied)
    );
    ctx.check(applied.scheme === "light", "light mode tells the browser");
    ctx.check(
      applied.bar.toLowerCase() === "#f4f3fa",
      "browser bar follows the page",
      applied.bar
    );
    await checkModal(ctx, "settings-light", ".settings");
    await shot(ctx, "settings-light");
    await closeModal(ctx);
    await shot(ctx, "light-neon");

    /* no flash of the dark page on the way back in */
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    const early = await page.evaluate(() => ({
      ...document.documentElement.dataset,
    }));
    ctx.check(
      early.mode === "light" && early.theme === "neon-cyan",
      "saved mode and theme are set before the first paint",
      JSON.stringify(early)
    );
  },

  /* the board's animations: never in the way, and every level does its part */
  async effects(ctx) {
    const { page } = ctx;
    await loadDifficulty(page, "casual", { effects: "calm" });

    const state = () =>
      page.evaluate(() => {
        const canvas = document.querySelector(".board-effects");
        const pixels = canvas
          .getContext("2d")
          .getImageData(0, 0, canvas.width, canvas.height).data;
        let drawn = 0;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 40) drawn++;
        return {
          drawn,
          tilted: [...document.querySelectorAll(".card-tilt")].filter(
            (el) => el.style.transform
          ).length,
          events: getComputedStyle(canvas).pointerEvents,
        };
      });
    /* sampled every frame for a while: effects come and go in a blink */
    const peak = (ms = 700) =>
      page.evaluate(
        (ms) =>
          new Promise((resolve) => {
            const canvas = document.querySelector(".board-effects");
            const context = canvas.getContext("2d");
            const most = { drawn: 0, tilted: 0 };
            const until = performance.now() + ms;
            const look = (now) => {
              const pixels = context.getImageData(
                0,
                0,
                canvas.width,
                canvas.height
              ).data;
              let drawn = 0;
              for (let i = 3; i < pixels.length; i += 4)
                if (pixels[i] > 40) drawn++;
              most.drawn = Math.max(most.drawn, drawn);
              most.tilted = Math.max(
                most.tilted,
                [...document.querySelectorAll(".card-tilt")].filter(
                  (el) => el.style.transform
                ).length
              );
              if (now < until) requestAnimationFrame(look);
              else resolve(most);
            };
            requestAnimationFrame(look);
          }),
        ms
      );
    /* a second is plenty, a busy machine may need longer */
    const flat = async () => {
      await page
        .waitForFunction(() =>
          [...document.querySelectorAll(".card-tilt")].every(
            (el) => !el.style.transform
          )
        )
        .catch(() => {});
      await page.waitForTimeout(250);
      return state();
    };
    const choose = async (level) => {
      await press(ctx, page.locator(".settings-button"));
      await press(ctx, page.locator(`.effect.${level}`));
      await closeModal(ctx);
      await page.waitForTimeout(400);
    };

    ctx.check((await state()).events === "none", "effects never take a click");
    await checkNoPageOverflow(ctx, "effects canvas");

    const target = card(page, 7);
    const box = await target.boundingBox();
    const at = [box.x + box.width * 0.7, box.y + box.height * 0.3];
    const gap = [box.x + box.width + 3, box.y + box.height + 3];

    if (ctx.touch) {
      await page.touchscreen.tap(...at);
      await page.waitForTimeout(250);
      ctx.check(
        (await state()).tilted === 0,
        "calm: a tap does not move the cards"
      );
      ctx.check(
        await target.evaluate((el) => el.classList.contains("flipped")),
        "a tap still turns the card"
      );

      /* wild: a tap sends a ring over the board, and the board settles */
      await choose("wild");
      const [ring] = await Promise.all([peak(), page.touchscreen.tap(...gap)]);
      ctx.check(
        ring.drawn > 50,
        "wild: a tap draws a shockwave",
        `${ring.drawn}`
      );
      ctx.check(
        ring.tilted >= 2,
        "wild: a tap pushes the cards",
        `${ring.tilted}`
      );
      ctx.check(
        (await flat()).tilted === 0,
        "wild: the cards settle after a tap"
      );
      await checkNoPageOverflow(ctx, "after a shockwave");
      await shot(ctx, "effects-wild");
      return;
    }

    await page.mouse.move(...at, { steps: 6 });
    await page.waitForTimeout(350);
    const near = await state();
    ctx.check(near.tilted >= 3, "cards near the cursor tilt", `${near.tilted}`);
    ctx.check(near.drawn > 50, "lightning is drawn", `${near.drawn} pixels`);
    await shot(ctx, "effects");

    await page.mouse.click(...at);
    ctx.check(
      await target.evaluate((el) => el.classList.contains("flipped")),
      "a tilted card still turns on click"
    );

    await page.mouse.move(2, 2);
    const away = await flat();
    ctx.check(
      away.tilted === 0 && away.drawn === 0,
      "board is flat and clear once the cursor has left",
      JSON.stringify(away)
    );

    /* card 7 is already face up, its twin completes the pair */
    const twin = (await pairs(page))
      .find((pair) => pair.includes(7))
      .find((i) => i !== 7);
    const [struck] = await Promise.all([
      peak(),
      page.mouse
        .click(...(await centre(card(page, twin))))
        .then(() => page.mouse.move(2, 2)),
    ]);
    ctx.check(struck.drawn > 50, "a matched pair is struck", `${struck.drawn}`);

    /* and all of it can be turned off */
    await choose("off");
    await page.mouse.move(...at, { steps: 6 });
    const off = await peak(400);
    ctx.check(
      off.tilted === 0 && off.drawn === 0,
      "nothing moves with the effects off",
      JSON.stringify(off)
    );
    await page.mouse.move(2, 2);

    /* wild: a click sends a ring over the board */
    await choose("wild");
    const [ring] = await Promise.all([peak(), page.mouse.click(...gap)]);
    ctx.check(
      ring.drawn > 50,
      "wild: a click draws a shockwave",
      `${ring.drawn}`
    );
    ctx.check(
      ring.tilted >= 2,
      "wild: a click pushes the cards",
      `${ring.tilted}`
    );
    await page.mouse.move(2, 2);
    ctx.check(
      (await flat()).tilted === 0,
      "wild: the cards settle after a shockwave"
    );

    /* two cards that do not match are marked, two matches in a row count */
    const rest = (await pairs(page)).filter((pair) => !pair.includes(7));
    await page.mouse.click(...(await centre(card(page, rest[0][0]))));
    await page.mouse.click(...(await centre(card(page, rest[1][0]))));
    ctx.check(
      (await page.locator(".card.wrong").count()) === 2,
      "cards that do not match are marked"
    );
    await page.locator(".card.wrong").first().waitFor({ state: "detached" });
    for (const pair of rest.slice(2, 4)) {
      for (const i of pair)
        await page.mouse.click(...(await centre(card(page, i))));
    }
    ctx.check(
      (await page.locator(".combo").textContent()) === "Combo x2",
      "two matches in a row are a combo"
    );
    await shot(ctx, "effects-wild");

    /* left alone, a card crackles now and then */
    await page.mouse.move(2, 2);
    await flat();
    const idle = await peak(7000);
    ctx.check(idle.drawn > 0, "wild: the idle board crackles", `${idle.drawn}`);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForTimeout(400);
    const [reduced] = await Promise.all([
      peak(500),
      page.mouse.move(...at, { steps: 6 }).then(() => page.mouse.click(...gap)),
    ]);
    ctx.check(
      reduced.tilted === 0 && reduced.drawn === 0,
      "nothing moves when the device asks for less motion",
      JSON.stringify(reduced)
    );
  },

  async persistence(ctx) {
    const { page } = ctx;
    await load(page);
    await press(ctx, page.locator(".settings-button"));
    await press(ctx, page.locator(".theme.purple"));
    await closeModal(ctx);
    await openSidebar(ctx);
    await openSection(ctx, "DIFFICULTY");
    await press(ctx, page.locator(".dif-box.hard"));

    await load(page, 30);
    ctx.check(true, "difficulty persists after reload");
    ctx.check(
      (await page.evaluate(() => document.documentElement.dataset.theme)) ===
        "purple",
      "theme persists after reload"
    );
  },
};

/*
 * More scenarios, one file per feature in e2e/scenarios. A file exports
 * (helpers) => ({ name: async (ctx) => { ... } }).
 */
const helpers = {
  BASE_URL,
  PREFERENCES_KEY,
  STATISTICS_KEY,
  WALLET_KEY,
  fullWallet,
  setWallet,
  FULL_WALLET,
  BIG_BOARDS,
  DIFFICULTIES,
  TOUCH,
  isCompact,
  press,
  settle,
  settleBoard,
  load,
  loadDifficulty,
  shot,
  board,
  pairs,
  turns,
  card,
  centre,
  checkNoPageOverflow,
  checkBoard,
  checkTouchTargets,
  sidebarShown,
  waitSidebar,
  openSidebar,
  openSection,
  checkModal,
  closeModal,
  solve,
};

const more = path.join(__dirname, "scenarios");
for (const file of fs.existsSync(more) ? fs.readdirSync(more).sort() : []) {
  if (file.endsWith(".js")) {
    Object.assign(scenarios, require(path.join(more, file))(helpers));
  }
}

/* ---------- PWA ---------- */

/* not per device: the worker and manifest are the same everywhere */
const pwa = async (browser) => {
  const report = reporter("pwa", "pwa");
  const context = await browser.newContext(devices["Pixel 7"]);
  await ownEverything(context);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  /* everything is self hosted, so the game never depends on another site */
  const outside = [];
  page.on("request", (request) => {
    const url = request.url();
    if (url.startsWith("http") && !url.startsWith(new URL(BASE_URL).origin))
      outside.push(url);
  });

  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  try {
    await load(page);

    const href = await page
      .locator('link[rel="manifest"]')
      .getAttribute("href");
    const response = await page.request.get(new URL(href, BASE_URL).href);
    report.check(response.ok(), "manifest is served", `${response.status()}`);
    const manifest = await response.json();
    report.check(
      ["name", "short_name", "start_url"].every((key) => manifest[key]) &&
        ["standalone", "fullscreen"].includes(manifest.display),
      "manifest has name, start_url and an app display mode",
      JSON.stringify(manifest)
    );
    for (const size of ["192x192", "512x512"])
      report.check(
        manifest.icons.some((icon) => icon.sizes === size),
        `manifest has a ${size} icon`
      );
    const icons = [
      ...manifest.icons.map((icon) => icon.src),
      await page.locator('link[rel="apple-touch-icon"]').getAttribute("href"),
    ];
    for (const src of icons) {
      const icon = await page.request.get(new URL(src, BASE_URL).href);
      report.check(icon.ok(), `icon ${src} is served`, `${icon.status()}`);
    }

    /* wait for the worker to take over and finish caching */
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    report.check(true, "service worker takes control");

    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(
      () => document.querySelectorAll(".card").length === 12
    );
    await page.waitForFunction(() =>
      [...document.images].every((img) => img.complete)
    );
    await settleBoard(page);
    const broken = await page.evaluate(() =>
      [...document.images]
        .filter((img) => !img.naturalWidth)
        .map((img) => img.getAttribute("src"))
    );
    report.check(
      broken.length === 0,
      "offline reload shows every image",
      broken.slice(0, 3).join(" ")
    );
    await solve({ page }, (i) => card(page, i).tap());
    await page.locator(".game-finished").waitFor();
    report.check(true, "game can be played offline");

    /* a deck and board size not seen online */
    await page.evaluate(
      ([key, value]) => localStorage.setItem(key, value),
      [
        PREFERENCES_KEY,
        JSON.stringify({ difficultyId: "ultra", deckId: "ghosts" }),
      ]
    );
    await page.reload();
    await page.waitForFunction(
      () =>
        document.querySelectorAll(".card").length === 42 &&
        [...document.images].every((img) => img.complete && img.naturalWidth)
    );
    report.check(true, "images never shown online are available offline");
    await page.screenshot({ path: path.join(SHOT_DIR, "pwa-offline.png") });

    /* another deck is kept, all of it, once it has been played */
    const deal = async (deckId, difficultyId, count) => {
      await page.evaluate(
        ([key, value]) => localStorage.setItem(key, value),
        [PREFERENCES_KEY, JSON.stringify({ difficultyId, deckId })]
      );
      await page.reload();
      await page.waitForFunction(
        (cards) =>
          document.querySelectorAll(".card").length === cards &&
          [...document.images].every((img) => img.complete && img.naturalWidth),
        count
      );
    };
    await context.setOffline(false);
    await deal("monsters", "easy", 12);
    /* the cards kept of a deck, or of every deck; waitForFunction does not
       wait for a promise, so this asks again and again itself */
    const kept = (deck) =>
      page.evaluate(async (folder) => {
        let count = 0;
        for (const key of await caches.keys()) {
          const cache = await caches.open(key);
          count += (await cache.keys()).filter(({ url }) => {
            const [, top, file] = new URL(url).pathname.split("/");
            return (
              /^[a-z0-9]+\.png$/.test(file ?? "") &&
              (folder ? top === folder : !["icons", "images"].includes(top))
            );
          }).length;
        }
        return count;
      }, deck);
    const keeps = async (deck, wanted, timeout) => {
      const end = Date.now() + timeout;
      let count = await kept(deck);
      while (count < wanted && Date.now() < end) {
        await page.waitForTimeout(250);
        count = await kept(deck);
      }
      return count;
    };
    const monsters = await keeps("monsters", 21, 15000);
    report.check(
      monsters === 21,
      "a deck that is played is kept whole",
      `${monsters} cards`
    );
    await context.setOffline(true);
    await deal("monsters", "ultra", 42);
    report.check(true, "a deck played once is available offline on any board");
    await page.screenshot({
      path: path.join(SHOT_DIR, "pwa-offline-deck.png"),
    });

    /* a big board borrows from every deck: left alone for a while online,
       the page fetches them all */
    await context.setOffline(false);
    await deal("ghosts", "easy", 12);
    const all = await keeps(null, 210, 45000);
    report.check(
      all === 210,
      "every deck is kept after a while online",
      `${all} cards`
    );
    await context.setOffline(true);
    const big = await deal("ghosts", "titan", 90).then(
      () => "",
      () =>
        page.evaluate(
          () =>
            `${document.querySelectorAll(".card").length} cards, without a picture: ${[
              ...document.images,
            ]
              .filter((img) => !(img.complete && img.naturalWidth))
              .map((img) => img.getAttribute("src"))
              .slice(0, 6)
              .join(" ")}`
        )
    );
    report.check(
      big === "",
      "a big board that borrows cards has them all offline",
      big
    );
    await page.screenshot({
      path: path.join(SHOT_DIR, "pwa-offline-titan.png"),
    });
  } catch (error) {
    report.check(false, "offline support works", error.message.split("\n")[0]);
  }
  report.check(
    errors.length === 0,
    "no console errors",
    [...new Set(errors)].slice(0, 3).join(" | ")
  );
  report.check(
    outside.length === 0,
    "no requests to other sites",
    outside.slice(0, 3).join(" ")
  );
  await context.close();
  console.log("pwa: done");
};

/* ---------- runner ---------- */

const runScenario = async (browser, entry, name) => {
  const context = await browser.newContext({
    ...entry.options,
    /* the worker would serve stale files between runs, pwa covers it */
    serviceWorkers: "block",
  });
  await ownEverything(context);
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.setDefaultNavigationTimeout(30000);

  /* everything is self hosted, so the game never depends on another site */
  const outside = [];
  page.on("request", (request) => {
    const url = request.url();
    if (url.startsWith("http") && !url.startsWith(new URL(BASE_URL).origin))
      outside.push(url);
  });

  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error")
      errors.push(`${message.text()} ${message.location().url || ""}`);
  });

  const report = reporter(entry.label, name);
  const ctx = {
    ...report,
    page,
    device: entry.label,
    touch: !!entry.options.hasTouch,
  };

  try {
    await scenarios[name](ctx);
  } catch (error) {
    report.check(false, "scenario completes", error.message.split("\n")[0]);
    await shot(ctx, `error-${name}`).catch(() => {});
  }
  report.check(
    errors.length === 0,
    "no console errors",
    [...new Set(errors)].slice(0, 3).join(" | ")
  );
  await context.close();
};

(async () => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const browser = await chromium.launch();
  const queue = MATRIX.filter((entry) => ONLY.test(entry.label));

  const worker = async () => {
    for (let entry = queue.shift(); entry; entry = queue.shift()) {
      for (const name of Object.keys(scenarios)) {
        if (SCENARIOS.test(name)) await runScenario(browser, entry, name);
      }
      const mine = results.filter((r) => r.device === entry.label);
      const count = (level) => mine.filter((r) => r.level === level).length;
      console.log(
        `${entry.label}: ${count("pass")} passed, ${count("fail")} failed, ${count(
          "warn"
        )} warnings`
      );
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  if (SCENARIOS.test("pwa") && ONLY.test("pwa")) await pwa(browser);
  await browser.close();

  /* group identical problems across devices */
  for (const level of ["fail", "warn"]) {
    const groups = new Map();
    results
      .filter((r) => r.level === level)
      .forEach((r) => {
        const key = `[${r.scenario}] ${r.name}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(r);
      });
    if (!groups.size) continue;
    console.log(`\n${level === "fail" ? "FAILURES" : "WARNINGS"}`);
    for (const [key, list] of [...groups].sort()) {
      console.log(`- ${key}: ${list.length}x`);
      console.log(`    ${list.map((r) => r.device).join(", ")}`);
      if (list[0].detail) console.log(`    e.g. ${list[0].detail}`);
    }
  }

  const count = (level) => results.filter((r) => r.level === level).length;
  console.log(
    `\nTOTAL: ${count("pass")} passed, ${count("fail")} failed, ${count(
      "warn"
    )} warnings. Screenshots: ${SHOT_DIR}`
  );
  fs.writeFileSync(
    path.join(SHOT_DIR, "results.json"),
    JSON.stringify(results, null, 1)
  );
  process.exit(count("fail") || !results.length ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
