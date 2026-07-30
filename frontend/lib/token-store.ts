/**
 * token-store.ts — holds the ACCESS token in memory (never localStorage, so an
 * XSS payload can't read it from storage). The long-lived refresh token lives
 * in an httpOnly cookie the browser sends automatically.
 *
 * The AuthProvider registers a refresh handler here; the api-client calls it on
 * a 401. A single in-flight refresh is shared so parallel 401s don't stampede.
 */
let accessToken: string | null = null;
let refreshHandler: (() => Promise<string | null>) | null = null;
let inFlight: Promise<string | null> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setRefreshHandler(fn: (() => Promise<string | null>) | null): void {
  refreshHandler = fn;
}

export function runRefresh(): Promise<string | null> {
  if (!refreshHandler) return Promise.resolve(null);
  if (!inFlight) {
    inFlight = refreshHandler().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}
