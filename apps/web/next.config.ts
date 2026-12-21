import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Keep output-file tracing inside this repository.
  outputFileTracingRoot: path.resolve(__dirname, "../../"),
  experimental: {
    cpus: 1,
  },
};

export default nextConfig;

