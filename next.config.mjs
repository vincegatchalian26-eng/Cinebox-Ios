import path from "node:path";
import { fileURLToPath } from "node:url";

// Pin the project root to this folder, so a lockfile in a parent folder (for example in your home
// folder) doesn't make Next.js guess a different workspace root.
const root = path.dirname(fileURLToPath(import.meta.url));

const pagesExport = process.env.CF_PAGES_EXPORT === "1";

/** @type {import("next").NextConfig} */
const nextConfig = {
  allowedDevOrigins: ["127.0.0.1", "*.vercel.run", "*.p6.mlaiworld.com"],
  turbopack: { root },
  outputFileTracingRoot: root,
  images: { unoptimized: true },
  ...(pagesExport
    ? {
        output: "export",
        trailingSlash: true,
        pageExtensions: ["tsx"],
      }
    : {}),
};

export default nextConfig;
