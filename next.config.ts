import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Ensure native modules are not bundled by webpack
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
