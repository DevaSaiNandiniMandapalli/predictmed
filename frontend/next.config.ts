import type { NextConfig } from "next";

// The dev/prod server proxies the API so the browser stays on one origin,
// which keeps session cookies and CSRF protection simple.
const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The workspace preview opens the dev server through the host address as well as
  // localhost, so allow both origins for Next.js dev resources (HMR).
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.API_ORIGIN ?? "http://127.0.0.1:8000"}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
