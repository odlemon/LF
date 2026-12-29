import type { NextConfig } from "next";
import path from "path";

const configuredApiOrigin = (() => {
  try {
    const origin = new URL(process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080");
    if (origin.protocol !== "http:") return null;
    if (!["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)) return null;
    return origin.origin;
  } catch {
    return null;
  }
})();

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "media-src 'self' blob:",
      ["connect-src 'self' http://localhost:* https:", configuredApiOrigin]
        .filter(Boolean)
        .join(" "),
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  // NEXT_DIST_DIR lets a production build run beside a live `next dev` without sharing .next (R29).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Never ship browser source maps in production (keeps casual reverse-engineering harder).
  productionBrowserSourceMaps: false,
  turbopack: {
    root: path.resolve("."),
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/videos/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
