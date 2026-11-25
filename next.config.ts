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
  // The factsheet is served by app/api/factsheet (only while FACTSHEET_PUBLIC
  // is on) from /private, which is not traced into a function by default.
  outputFileTracingIncludes: {
    "/api/factsheet": ["./private/factsheet.pdf"],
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
