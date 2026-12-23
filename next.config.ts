import { copyFileSync, readdirSync } from "node:fs";
import type { NextConfig } from "next";

copyFileSync("node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", "public/ax-pdf-5.4.624.worker.min.mjs");

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_AX_MASCOTS: JSON.stringify(readdirSync("public/Avata").filter(file => /^[\p{L}\p{N} _().-]+\.(png|webp|jpe?g)$/iu.test(file)).sort()),
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
  experimental: { agentFeedback: true },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
};

export default nextConfig;
