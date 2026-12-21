import path from "node:path";
import type { NextConfig } from "next";

// Life OS lives in a folder of the Tare repo. Pin the project root here so it
// doesn't pick up Tare's own config (Tailwind, lockfile) from the folder above.
const nextConfig: NextConfig = {
  turbopack: { root: path.resolve(".") },
  outputFileTracingRoot: path.resolve("."),
};

export default nextConfig;
