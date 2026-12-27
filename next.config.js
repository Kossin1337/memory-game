/* new on every build, names the service worker cache */
const buildId =
  process.env.VERCEL_GIT_COMMIT_SHA || Date.now().toString(36);

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    appDir: true,
  },
  generateBuildId: () => buildId,
  env: {
    NEXT_PUBLIC_BUILD_ID: buildId,
  },
  images: {
    /* public/ already holds the cards at display size: serving them as they
       are needs no resize server and gives each card one cacheable URL */
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
      {
        /* the board is drawn by the script: without this the card back
           (CARD_BACK in src/game/config.ts) is only asked for after it ran */
        source: "/",
        headers: [
          {
            key: "Link",
            value: "</images/cover.png>; rel=preload; as=image",
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
