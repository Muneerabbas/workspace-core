/** Base URL of the Express backend. Overridable via NEXT_PUBLIC_API_URL.
 *  Defaults to the deployed Render backend so every build talks to it out of
 *  the box; point NEXT_PUBLIC_API_URL at a localhost API for local dev. */
export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "https://workspace-core-wzrj.onrender.com/api";
