import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // cacheComponents/partialPrefetching are disabled: they hang requests on Cloudflare Workers
  // (opennextjs/opennextjs-cloudflare#1450, #1464)
  experimental: {
    // "Assess this place" sends its photos with the form (up to 30 photos of ~300 KB after the phone
    // shrinks them). Next.js allows only 1 MB per server action by default.
    serverActions: { bodySizeLimit: "40mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev());
