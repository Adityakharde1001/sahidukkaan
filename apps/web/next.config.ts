import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Keep output-file tracing inside this repository. Without this, Next.js
  // selects an unrelated parent package-lock and attempts to traverse it.
  outputFileTracingRoot: path.resolve(process.cwd(), "../.."),
};

export default nextConfig;
