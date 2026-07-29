import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";

/**
 * Claims carried by the short-lived access token.
 *   sub = user id, sid = session id.
 * The session id lets the authenticate middleware confirm the session is still
 * active on every request, so logout / revocation takes effect immediately.
 */
export interface AccessTokenPayload {
  sub: string;
  sid: string;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const options: SignOptions = { expiresIn: env.ACCESS_TOKEN_TTL as SignOptions["expiresIn"] };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as unknown as AccessTokenPayload;
}
