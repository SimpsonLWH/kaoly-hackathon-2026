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
};

export default nextConfig;
