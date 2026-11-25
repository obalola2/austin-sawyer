import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // /demo was the private-walkthrough page; / replaced it. Permanent (308),
  // and Next passes the query string through, so UTMs and fbclid survive.
  async redirects() {
    return [
      { source: "/demo", destination: "/", permanent: true },
      { source: "/demo/thank-you", destination: "/thank-you", permanent: true },
    ];
  },
  // /demo/confirmed is an alias of /confirmed: same page, served in place.
  async rewrites() {
    return [{ source: "/demo/confirmed", destination: "/confirmed" }];
  },
  // The factsheet (offered on /confirmed when FACTSHEET_PUBLIC is on) is never indexed.
  async headers() {
    return [
      {
        source: "/factsheet.pdf",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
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
