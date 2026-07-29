import type { RequestHandler } from "express";

import { verifyAccessToken } from "../lib/jwt";
import { UnauthorizedError } from "../common/errors";
import * as authRepository from "../modules/auth/auth.repository";

/**
 * Verifies the Bearer access token AND that its session is still active, then
 * attaches `req.auth`. Checking the session on every request is what makes
 * logout / logout-everywhere / revocation take effect immediately instead of
 * waiting for the short-lived JWT to expire.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw new UnauthorizedError("Missing access token");
    }

    const token = header.slice("Bearer ".length);

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new UnauthorizedError("Invalid or expired access token");
    }

    const session = await authRepository.findActiveSessionById(payload.sid);
    if (!session) {
      throw new UnauthorizedError("Session has been revoked");
    }

    req.auth = {
      userId: payload.sub,
      sessionId: payload.sid,
      activeOrganizationId: session.activeOrganizationId,
      email: session.user.email,
    };

    next();
  } catch (err) {
    next(err);
  }
};
