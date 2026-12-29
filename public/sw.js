/*
 * Offline support. The page registers this file as /sw.js?v=<build id>, so each
 * deploy installs a new worker with its own cache and drops the previous one.
 * Pages come from the network first: an online player never gets a stale app.
 */
const PREFIX = "memory-game-";
const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const CACHE = PREFIX + VERSION;
const NETWORK_TIMEOUT_MS = 4000;

const files = (directory, extension, names) =>
  names.map((name) => `/${directory}/${name}.${extension}`);

/* tests/pwa.test.ts checks these lists against src/game/config.ts */
const DECKS = {
  ghosts: files("ghosts", "png", [
    "pirate", "dj", "chef", "wizard", "cowboy", "diver", "punk", "king",
    "ninja", "detective", "surfer", "rocker", "boxer", "juggler", "dogwalk",
    "bath", "jar", "trenchcoat", "spaghetti", "umbrella", "candle",
  ]),
  monsters: files("monsters", "png", [
    "cyclops", "grump", "triclops", "drip", "spike", "fluff", "wedge",
    "stalks", "yeti", "slime", "bat", "octo", "golem", "flame", "cactus",
    "egg", "spider", "puffer", "snowball", "imp", "mop",
  ]),
  neon: files("neon", "png", [
    "heart", "bolt", "star", "cocktail", "cactus", "moon", "diamond", "crown",
    "skull", "cherries", "anchor", "eye", "key", "note", "cat", "cloud",
    "rocket", "planet", "flame", "pizza", "icecream",
  ]),
  trippy: files("trippy", "png", [
    "spiral", "rings", "tunnel", "sunburst", "checker", "chevrons", "waves",
    "halftone", "honeycomb", "diamonds", "pinwheel", "lava", "drips", "eye",
    "mushroom", "smiley", "daisy", "lips", "pyramid", "sunset", "lightning",
  ]),
  freaks: files("freaks", "png", [
    "ufocow", "brainjar", "eyewalker", "toaster", "banana", "donut", "tv",
    "angler", "hotdog", "cupcake", "avocado", "lavalamp", "dice", "snail",
    "chili", "tooth", "clock", "burger", "bomb", "cheeseghost", "sushi",
  ]),
  vices: files("vices", "png", [
    "cigarette", "cigar", "pipe", "lighter", "matches", "mushroom", "leaf",
    "cocktail", "beer", "wine", "whisky", "coffee", "energy", "pill", "dice",
    "cards", "chip", "slots", "roulette", "lollipop", "heart",
  ]),
  pixel: files("pixel", "png", [
    "chest", "frog", "candle", "slime", "potion", "sword", "bat", "key",
    "shield", "bomb", "torch", "robot", "hut", "cactus", "snail", "lantern",
    "crystal", "boot", "fish", "plant", "coin",
  ]),
  origami: files("origami", "png", [
    "crane", "fox", "sailboat", "frog", "butterfly", "elephant", "whale",
    "rabbit", "swan", "koi", "penguin", "cat", "plane", "dino", "pinwheel",
    "lotus", "owl", "heart", "helmet", "turtle", "snail",
  ]),
  glass: files("glass", "png", [
    "rooster", "butterfly", "lemon", "swan", "tulip", "goldfish", "sun",
    "feather", "sailboat", "lighthouse", "hummingbird", "mountain", "apple",
    "cherries", "whale", "fox", "owl", "rose", "dragonfly", "parrot", "snail",
  ]),
  arcana: files("arcana", "png", [
    "moth", "sun", "hand", "key", "crescent", "serpent", "bottle", "crown",
    "spider", "hourglass", "snail", "dagger", "comet", "bell", "heart",
    "crow", "mask", "lantern", "chalice", "owl", "scales",
  ]),
};
/* the deck of a first game: defaultPreferences in src/game/preferences.ts */
const FIRST_DECK = "ghosts";
/* the first cards of a deck are its pictures in the deck list and the shop:
   DECK_PREVIEW in src/game/shop.ts */
const PREVIEW = 3;
const CARD_BACK = "/images/cover.png";

/*
 * Fetched when the worker installs: the app, the card back, the first deck
 * and the pictures of every deck in the deck list and the shop. The other
 * decks are a few megabytes nobody has to wait for: they are kept the first
 * time they are played, or all of them when the page asks (keepAll).
 */
const SHELL = [
  "/manifest.webmanifest",
  "/favicon.ico",
  "/icons/icon-192.png",
  ...[300, 400, 500, 600, 700].map((weight) => `/fonts/kanit-${weight}.woff2`),
  CARD_BACK,
  ...DECKS[FIRST_DECK],
  ...Object.values(DECKS).flatMap((deck) => deck.slice(0, PREVIEW)),
];

const deckOf = (pathname) =>
  Object.keys(DECKS).find((id) => DECKS[id].includes(pathname));

/* a deck's first cards are also its pictures in the deck list and the shop:
   only another card means that somebody plays with the deck */
const played = (pathname) => {
  const deck = deckOf(pathname);
  return deck && DECKS[deck].indexOf(pathname) >= PREVIEW ? deck : undefined;
};

const save = async (request, response) => {
  if (response.ok) {
    const cache = await caches.open(CACHE);
    /* a full disk must not fail a request the network did answer */
    await cache.put(request, response.clone()).catch(() => {});
  }
  return response;
};

/* the responses differ only in headers we don't care about */
const fromCache = async (request) => {
  const cache = await caches.open(CACHE);
  return cache.match(request, { ignoreVary: true });
};

/* one download per file, however many ask for it at the same time */
const downloads = new Map();
const download = (path) => {
  if (!downloads.has(path)) {
    downloads.set(
      path,
      fetch(path)
        .then((response) => save(path, response))
        .finally(() => downloads.delete(path))
    );
  }
  return downloads.get(path).then((response) => response.clone());
};

/* every card of a deck, so that any board of it can be dealt offline */
const keeping = new Map();
const keepDeck = (deck) => {
  if (!keeping.has(deck)) {
    const kept = Promise.all(
      DECKS[deck].map(async (path) => {
        if (!(await fromCache(path))) await download(path);
      })
    ).catch(() => {
      /* offline or a weak signal: the next card of this deck tries again */
      keeping.delete(deck);
    });
    keeping.set(deck, kept);
  }
  return keeping.get(deck);
};

/*
 * Every deck, one after the other. A big board borrows cards from all of
 * them, so without this it has blank cards offline. The page asks for it when
 * it has been open for a while, see src/app/ServiceWorker.tsx.
 */
const keepAll = async () => {
  for (const deck of Object.keys(DECKS)) await keepDeck(deck);
};

/* decks the player has opened stay playable offline after an update */
const playedBefore = async () => {
  const decks = new Set();
  for (const key of await caches.keys()) {
    if (!key.startsWith(PREFIX) || key === CACHE) continue;
    const previous = await caches.open(key);
    for (const { url } of await previous.keys()) {
      const deck = played(new URL(url).pathname);
      if (deck) decks.add(deck);
    }
  }
  return [...decks];
};

const precache = async () => {
  const cache = await caches.open(CACHE);
  const page = await fetch("/", { cache: "reload" });
  if (!page.ok) throw new Error(`Page answered ${page.status}`);

  const html = await page.clone().text();
  /* polyfills are only for browsers too old to run a service worker */
  const build = (html.match(/\/_next\/static\/[^"'\\\s)]+/g) || []).filter(
    (url) => !url.includes("/polyfills-")
  );

  await cache.put("/", page);
  await cache.addAll([...new Set([...SHELL, ...build])]);
  await Promise.all((await playedBefore()).map(keepDeck));
};

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(PREFIX) && key !== CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

/* files the page loaded before this worker was in control */
self.addEventListener("message", (event) => {
  if (event.data?.type === "decks") event.waitUntil(keepAll());
  if (event.data?.type !== "cache") return;

  const paths = event.data.urls
    .filter((url) => url.startsWith(`${self.location.origin}/`))
    .map((url) => new URL(url).pathname);
  const build = paths.filter((path) => path.startsWith("/_next/static/"));
  const decks = [...new Set(paths.map(played).filter(Boolean))];
  event.waitUntil(
    Promise.all([
      caches.open(CACHE).then((cache) =>
        Promise.all(
          build.map(async (path) => {
            if (!(await cache.match(path))) await cache.add(path).catch(() => {});
          })
        )
      ),
      ...decks.map(keepDeck),
    ])
  );
});

const networkFirstPage = async (event) => {
  const isApp = new URL(event.request.url).pathname === "/";
  const network = fetch(event.request).then((response) =>
    isApp ? save("/", response) : response
  );
  event.waitUntil(network.catch(() => {}));

  /* a weak signal should not keep the player waiting for ever */
  const timeout = new Promise((resolve) =>
    setTimeout(resolve, NETWORK_TIMEOUT_MS)
  );
  const quick = await Promise.race([network, timeout]).catch(() => undefined);
  return quick || (await fromCache("/")) || network;
};

/* file names carry a content hash, a cached copy is never wrong */
const cacheFirst = async (request) =>
  (await fromCache(request)) || save(request, await fetch(request));

/* cards only change with a build, and each build has its own cache */
const card = async (path) => (await fromCache(path)) || download(path);

const staleWhileRevalidate = async (event) => {
  const cached = await fromCache(event.request);
  const network = fetch(event.request).then((response) =>
    save(event.request, response)
  );
  event.waitUntil(network.catch(() => {}));
  return cached || network;
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(event));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
  } else if (url.pathname === CARD_BACK || deckOf(url.pathname)) {
    const deck = played(url.pathname);
    if (deck) event.waitUntil(keepDeck(deck));
    event.respondWith(card(url.pathname));
  } else if (SHELL.includes(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});
