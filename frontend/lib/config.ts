/** Base URL of the Express backend. Overridable via NEXT_PUBLIC_API_URL.
 *  Defaults to the same-origin `/api` path, which next.config.ts proxies to the
 *  deployed backend. Keeping the API same-origin makes the auth cookie
 *  first-party so sessions survive a reload. For local dev against a local API,
 *  set NEXT_PUBLIC_API_URL=http://localhost:5000/api. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api";
