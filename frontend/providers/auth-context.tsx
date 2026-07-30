"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiFetch } from "@/lib/api-client";
import { setAccessToken, setRefreshHandler } from "@/lib/token-store";
import type { AuthUser } from "@/types/api";

type AuthStatus = "loading" | "authenticated" | "guest";

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  activeOrgId: string | null;
  setActiveOrgId: (id: string) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const ORG_KEY = "activeOrgId";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [activeOrgId, setActiveOrgIdState] = useState<string | null>(null);

  const setActiveOrgId = useCallback((id: string) => {
    setActiveOrgIdState(id);
    if (typeof window !== "undefined") localStorage.setItem(ORG_KEY, id);
  }, []);

  /** Pick a sensible active org: the stored one if still valid, else the first. */
  const resolveActiveOrg = useCallback((u: AuthUser) => {
    const stored = typeof window !== "undefined" ? localStorage.getItem(ORG_KEY) : null;
    const valid = u.memberships.find((m) => m.organizationId === stored);
    const next = valid?.organizationId ?? u.memberships[0]?.organizationId ?? null;
    setActiveOrgIdState(next);
    if (next && typeof window !== "undefined") localStorage.setItem(ORG_KEY, next);
  }, []);

  const loadUser = useCallback(async () => {
    const data = await apiFetch<{ user: AuthUser }>("/auth/me");
    setUser(data.user);
    resolveActiveOrg(data.user);
  }, [resolveActiveOrg]);

  // Register the refresh handler used by the api-client on 401s.
  useEffect(() => {
    setRefreshHandler(async () => {
      try {
        const data = await apiFetch<{ accessToken: string }>("/auth/refresh", {
          method: "POST",
          auth: false,
        });
        setAccessToken(data.accessToken);
        return data.accessToken;
      } catch {
        return null;
      }
    });
    return () => setRefreshHandler(null);
  }, []);

  // On mount, try to restore the session from the refresh cookie.
  useEffect(() => {
    (async () => {
      try {
        const data = await apiFetch<{ accessToken: string }>("/auth/refresh", {
          method: "POST",
          auth: false,
        });
        setAccessToken(data.accessToken);
        await loadUser();
        setStatus("authenticated");
      } catch {
        setStatus("guest");
      }
    })();
  }, [loadUser]);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await apiFetch<{ user: AuthUser; accessToken: string }>("/auth/login", {
        method: "POST",
        body: { email, password },
        auth: false,
      });
      setAccessToken(data.accessToken);
      setUser(data.user);
      resolveActiveOrg(data.user);
      setStatus("authenticated");
    },
    [resolveActiveOrg]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const data = await apiFetch<{ user: AuthUser; accessToken: string }>("/auth/register", {
        method: "POST",
        body: { name, email, password },
        auth: false,
      });
      setAccessToken(data.accessToken);
      setUser(data.user);
      resolveActiveOrg(data.user);
      setStatus("authenticated");
    },
    [resolveActiveOrg]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST", body: {} });
    } finally {
      setAccessToken(null);
      setUser(null);
      setStatus("guest");
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      activeOrgId,
      setActiveOrgId,
      login,
      register,
      logout,
      refreshUser: loadUser,
    }),
    [user, status, activeOrgId, setActiveOrgId, login, register, logout, loadUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

/** Convenience: the active org id, guaranteed non-null inside protected pages. */
export function useActiveOrg(): string {
  const { activeOrgId } = useAuth();
  return activeOrgId ?? "";
}
