import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Source maps in production make a minified stack trace readable when
  // something only fails on the deployed site. Costs build time, not runtime.
  productionBrowserSourceMaps: true,
  experimental: {
    // Surfaces slow/large server bundles during dev instead of at deploy time.
    optimizePackageImports: ["drizzle-orm"],
  },
  async headers() {
    return [
      {
        // Template CSS and JS never change without a new filename; cache hard.
        source: "/t/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          // Once a browser has seen this, it refuses to talk to the site over
          // plain HTTP at all — closing the window where a login or a payment
          // redirect could be intercepted on a public network.
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          // Nothing here needs a camera, a microphone or a location.
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
          },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default config;
