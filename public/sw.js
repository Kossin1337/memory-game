/*
 * Offline support. The page registers this file as /sw.js?v=<build id>, so each
 * deploy installs a new worker with its own cache and drops the previous one.
 * Pages come from the network first: an online player never gets a stale app.
 */
const PREFIX = "memory-game-";
const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const CACHE = PREFIX + VERSION;
const NETWORK_TIMEOUT_MS = 4000;

/* tests/pwa.test.ts checks that every card image is listed here */
const ASSETS = [
  "/manifest.webmanifest",
  "/favicon.ico",
  "/icons/icon-192.png",
  ...[300, 400, 500, 600, 700].map((weight) => `/fonts/kanit-${weight}.woff2`),
  "/images/cover.webp",
  ...["shroom", "weed", "ciggaretes", "zippo", "cygar", "white"].map(
    (name) => `/images/${name}-1.webp`
  ),
  ...Array.from({ length: 21 }, (_, i) => `/ghosts/ghost${i + 1}.webp`),
  ...[
    "cyclops", "grump", "triclops", "drip", "spike", "fluff", "wedge",
    "stalks", "yeti", "slime", "bat", "octo", "golem", "flame", "cactus",
    "egg", "spider", "puffer", "snowball", "imp", "mop",
  ].map((name) => `/monsters/${name}.webp`),
  ...[
    "heart", "bolt", "star", "cocktail", "cactus", "moon", "diamond", "crown",
    "skull", "cherries", "anchor", "eye", "key", "note", "cat", "cloud",
    "rocket", "planet", "flame", "pizza", "icecream",
  ].map((name) => `/neon/${name}.webp`),
  ...[
    "ufocow", "brainjar", "eyewalker", "toaster", "banana", "donut", "tv",
    "angler", "hotdog", "cupcake", "avocado", "lavalamp", "dice", "snail",
    "chili", "tooth", "clock", "burger", "bomb", "cheeseghost", "sushi",
  ].map((name) => `/freaks/${name}.webp`),
  ...[
    "spiral", "rings", "tunnel", "sunburst", "checker", "chevrons", "waves",
    "halftone", "honeycomb", "diamonds", "pinwheel", "lava", "drips", "eye",
    "mushroom", "smiley", "daisy", "lips", "pyramid", "sunset", "lightning",
  ].map((name) => `/trippy/${name}.webp`),
];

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
  await cache.addAll([...new Set([...ASSETS, ...build])]);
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
  if (event.data?.type !== "cache") return;

  const urls = event.data.urls.filter((url) =>
    url.startsWith(`${self.location.origin}/_next/static/`)
  );
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        urls.map(async (url) => {
          if (!(await cache.match(url))) await cache.add(url).catch(() => {});
        })
      )
    )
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
  } else if (ASSETS.includes(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});
