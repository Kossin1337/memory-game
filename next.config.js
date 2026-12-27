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
    /* public/ already holds WebP files at display size: serving them as they
       are needs no resize server and gives each card one cacheable URL */
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
    ];
  },
};

module.exports = nextConfig;
