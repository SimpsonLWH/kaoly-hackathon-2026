import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ship the prebuilt JSON index with every server function that reads it.
  outputFileTracingIncludes: {
    "/**": ["./data/index/**/*"],
  },
};

export default nextConfig;
