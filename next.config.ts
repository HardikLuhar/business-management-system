import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["better-sqlite3"],
  outputFileTracingExcludes: {
    "/*": [
      "./dev.db",
      "./dev.db-*",
      "./*.db",
      "./.env*",
      "./uploads/**/*",
      "./public/uploads/**/*",
      "./oauth-site/**/*",
      "./electron/**/*",
      "./scripts/**/*",
      "./dist-electron/**/*",
      "./release/**/*",
    ],
  },
};

export default nextConfig;
