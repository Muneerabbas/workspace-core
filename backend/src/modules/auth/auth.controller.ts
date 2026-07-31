import type { Request, Response } from "express";

import * as authService from "./auth.service";
import { env } from "../../config/env";
import { UnauthorizedError } from "../../common/errors";
import type { AuthTokens } from "./auth.types";
import { record } from "../audit/audit.recorder";
import { AuditAction, EntityType } from "../audit/audit.constants";

/**
 * auth.controller.ts — the HTTP adapter. Its only job is to translate between
 * HTTP and the service: read validated input off the request, call the service,
 * manage the refresh cookie, and shape the JSON response. NO business logic and
 * NO database access live here. (Async errors bubble to the central error
 * handler automatically under Express 5.)
 */

const REFRESH_COOKIE = "refreshToken";

function sessionContext(req: Request) {
  return { userAgent: req.headers["user-agent"], ipAddress: req.ip };
}

/** The refresh token lives in an httpOnly cookie so browser JS can never read
 *  it (XSS-resistant). The access token goes in the JSON body for the client to
 *  hold in memory. */
function setRefreshCookie(res: Response, tokens: AuthTokens) {
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    // Cross-site (frontend on a different origin than the API) needs None+Secure;
    // Lax is kept for local same-origin dev where Secure isn't available.
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    domain: env.COOKIE_DOMAIN,
    expires: tokens.refreshTokenExpiresAt,
    path: "/",
  });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    // Cross-site (frontend on a different origin than the API) needs None+Secure;
    // Lax is kept for local same-origin dev where Secure isn't available.
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    domain: env.COOKIE_DOMAIN,
    path: "/",
  });
}

// POST /auth/register
export async function register(req: Request, res: Response) {
  const { user, tokens } = await authService.register(req.body, sessionContext(req));
  setRefreshCookie(res, tokens);
  record(req, {
    action: AuditAction.USER_LOGIN,
    entityType: EntityType.USER,
    entityId: user.id,
    actorUserId: user.id,
    actorEmail: user.email,
    organizationId: null, // identity-level event
    metadata: { method: "register" },
  });
  res.status(201).json({ success: true, data: { user, accessToken: tokens.accessToken } });
}

// POST /auth/login
export async function login(req: Request, res: Response) {
  const { user, tokens } = await authService.login(req.body, sessionContext(req));
  setRefreshCookie(res, tokens);
  record(req, {
    action: AuditAction.USER_LOGIN,
    entityType: EntityType.USER,
    entityId: user.id,
    actorUserId: user.id,
    actorEmail: user.email,
    organizationId: null, // identity-level event
    metadata: { method: "password" },
  });
  res.status(200).json({ success: true, data: { user, accessToken: tokens.accessToken } });
}

// POST /auth/refresh
export async function refresh(req: Request, res: Response) {
  const presented = req.cookies?.[REFRESH_COOKIE] ?? req.body?.refreshToken;
  const tokens = await authService.refresh(presented);
  setRefreshCookie(res, tokens);
  res.status(200).json({ success: true, data: { accessToken: tokens.accessToken } });
}

// POST /auth/logout  (protected)
export async function logout(req: Request, res: Response) {
  if (!req.auth) throw new UnauthorizedError();
  const everywhere = req.body?.everywhere === true;

  await authService.logout({
    sessionId: req.auth.sessionId,
    userId: req.auth.userId,
    everywhere,
  });

  clearRefreshCookie(res);
  res.status(200).json({
    success: true,
    message: everywhere ? "Logged out from all sessions" : "Logged out",
  });
}

// GET /auth/me  (protected)
export async function me(req: Request, res: Response) {
  if (!req.auth) throw new UnauthorizedError();
  const user = await authService.getCurrentUser(req.auth.userId);
  res.status(200).json({ success: true, data: { user } });
}
