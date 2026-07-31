import type { NextConfig } from "next";

/**
 * The backend origin the `/api/*` proxy forwards to. Overridable via
 * BACKEND_ORIGIN; defaults to the deployed Render API.
 */
const BACKEND_ORIGIN =
  process.env.BACKEND_ORIGIN ?? "https://workspace-core-wzrj.onrender.com";

const nextConfig: NextConfig = {
  /**
   * Proxy the API through this app's own origin so the refresh cookie is
   * first-party. The frontend (Vercel) and backend (Render) live on different
   * registrable domains, which makes the auth cookie a third-party cookie that
   * Safari — and Chrome with third-party cookies blocked — refuse to send on a
   * fresh page load, logging the user out on every reload. Routing `/api/*`
   * through Vercel makes those requests same-origin, so the cookie always flows.
   */
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_ORIGIN}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
