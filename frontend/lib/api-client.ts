import { API_URL } from "./config";
import { getAccessToken, runRefresh } from "./token-store";

/**
 * api-client.ts — the single fetch wrapper every React Query hook goes through.
 *
 *  • attaches the Bearer access token,
 *  • sends cookies (credentials: "include") so the refresh cookie flows,
 *  • unwraps the backend's { success, data } envelope,
 *  • on a 401, transparently refreshes the access token ONCE and retries.
 */

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

export interface ApiOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** set false to skip the refresh-on-401 dance (e.g. the refresh call itself) */
  auth?: boolean;
}

async function doFetch(path: string, options: ApiOptions, token: string | null): Promise<Response> {
  const headers = new Headers(options.headers);
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  return fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    body,
    credentials: "include",
  });
}

export async function apiFetch<T = unknown>(path: string, options: ApiOptions = {}): Promise<T> {
  let response = await doFetch(path, options, getAccessToken());

  if (response.status === 401 && options.auth !== false) {
    const refreshed = await runRefresh();
    if (refreshed) response = await doFetch(path, options, refreshed);
  }

  const text = await response.text();
  const json = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new ApiError(json?.message ?? `Request failed (${response.status})`, response.status);
  }
  return json?.data as T;
}
