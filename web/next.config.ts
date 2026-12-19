import path from "node:path";
import type { NextConfig } from "next";

// The raw exports live in <repo>/data, one level above this app. Trace from the repo root
// so server functions that read raw CSVs (Tom, billing, parts, dispatch) ship with them.
const RAW = [
  "../data/SCHEMA.json",
  "../data/commerce/**/*",
  "../data/documents/**/*",
  "../data/interventions/**/*",
  "../data/parc/**/*",
  "../data/stock/**/*",
  "../data/rh/**/*",
  "../data/finance/**/*",
  "../data/contrats/**/*",
  "../data/crm/**/*",
];

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname, ".."),
  outputFileTracingIncludes: {
    "/**": ["./data/index/**/*"],
    "/api/**": RAW,
    "/case/**": RAW,
    "/billing": RAW,
    "/present": RAW,
  },
  // The Kaoly UI (ui/, built into public/ by `npm run build:web` there) answers every address no page or API route
  // claims: / is its welcome, /home, /inbox, /team and /job/<id> are its screens. The old plain page lives at /debug.
  async rewrites() {
    return { beforeFiles: [], afterFiles: [], fallback: [{ source: "/:path((?!api/|assets/).*)", destination: "/index.html" }] };
  },
};

export default nextConfig;
