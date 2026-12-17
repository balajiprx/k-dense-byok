import type { NextConfig } from "next";
import { readFileSync } from "fs";
import { resolve } from "path";

function readAppVersion(): string {
  // The server package is the source of truth for the app version (it's what
  // the README badge and release tags track). Reading it here keeps the
  // frontend's update check honest — a stale fallback makes every published
  // GitHub release look "newer" and shows a false "update available" banner.
  try {
    const pkg = readFileSync(resolve(__dirname, "..", "server", "package.json"), "utf-8");
    const version = (JSON.parse(pkg) as { version?: string }).version;
    if (version) return version;
  } catch {
    // fall through to default
  }
  return "0.0.0";
}

const nextConfig: NextConfig = {
  devIndicators: false,
  async headers() {
    return [{ source: "/office/:path*", headers: [
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
    ] }];
  },
  // Next 16.3 otherwise writes AGENTS.md/CLAUDE.md into web/ on every dev start.
  agentRules: false,
  // The repo-root package.json (npm-start wrapper, no lockfile) makes Turbopack
  // infer the monorepo root as its workspace root, which breaks module
  // resolution (e.g. tailwindcss) against web/node_modules.
  turbopack: {
    root: __dirname,
  },
  env: {
    NEXT_PUBLIC_APP_VERSION: readAppVersion(),
  },
};

// A remote dev preview needs a same-origin path to the loopback API.
if (process.env.NEXT_PUBLIC_ADK_API_URL === "/kady-api" && process.env.NITESHIFT_PORT_3000_URL) {
  nextConfig.allowedDevOrigins = [new URL(process.env.NITESHIFT_PORT_3000_URL).hostname];
  nextConfig.rewrites = async () => [
    { source: "/kady-api/:path*", destination: "http://127.0.0.1:8000/:path*" },
  ];
  // Allow long agent streams and the backend's multipart upload limit.
  nextConfig.experimental = { proxyTimeout: 3_600_000, proxyClientMaxBodySize: "1gb" };
}

export default nextConfig;
