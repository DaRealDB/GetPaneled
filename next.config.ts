import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Manuscript uploads go through server actions; default limit is 1 MB.
  experimental: { serverActions: { bodySizeLimit: "26mb" } },
  poweredByHeader: false,
  // The desktop app ships a self-contained server (see desktop/build-server.mjs).
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // The desktop build runs in a staging folder inside this repo; without this, tracing picks the outer folder as root.
  outputFileTracingRoot: process.env.NEXT_OUTPUT === "standalone" ? process.cwd() : undefined,
  // No next/image in the app. Keeping sharp (Apache-2.0, bundles LGPL-3.0 libvips) out of the desktop installer.
  images: { unoptimized: true },
  outputFileTracingExcludes: { "*": ["node_modules/sharp/**", "node_modules/@img/**"] },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Microphone is used by the Presentation Studio and spoken answers; nothing else.
          { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
