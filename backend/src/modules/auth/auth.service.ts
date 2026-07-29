import bcrypt from "bcrypt";
import crypto from "node:crypto";

import * as authRepository from "./auth.repository";
import { signAccessToken } from "../../lib/jwt";
import { env } from "../../config/env";
import { ConflictError, NotFoundError, UnauthorizedError } from "../../common/errors";
import type { RegisterInput, LoginInput } from "./auth.validation";
import type { AuthTokens, AuthUserDto, SessionContext } from "./auth.types";

/**
 * auth.service.ts — all authentication business logic and security decisions.
 * Knows nothing about HTTP (no req/res). It orchestrates the repository, bcrypt,
 * JWT, and crypto, and throws typed AppErrors that the controller never has to
 * interpret.
 */

const BCRYPT_ROUNDS = 12;
const REFRESH_TOKEN_BYTES = 48; // 384 bits of entropy

// ---- Internal helpers ------------------------------------------------------

/** Refresh tokens are high-entropy random strings — a fast SHA-256 hash is the
 *  right way to store them (bcrypt is for low-entropy human passwords). */
function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function refreshTokenExpiry(): Date {
  const expires = new Date();
  expires.setDate(expires.getDate() + env.REFRESH_TOKEN_TTL_DAYS);
  return expires;
}

/** Create a fresh session row + the token pair that points at it. */
async function startSession(userId: string, ctx: SessionContext): Promise<AuthTokens> {
  const refreshToken = crypto.randomBytes(REFRESH_TOKEN_BYTES).toString("hex");
  const refreshTokenExpiresAt = refreshTokenExpiry();

  const session = await authRepository.createSession({
    userId,
    refreshTokenHash: hashToken(refreshToken),
    expiresAt: refreshTokenExpiresAt,
    userAgent: ctx.userAgent,
    ipAddress: ctx.ipAddress,
  });

  const accessToken = signAccessToken({ sub: userId, sid: session.id });
  return { accessToken, refreshToken, refreshTokenExpiresAt };
}

// ---- Use cases -------------------------------------------------------------

export async function register(
  input: RegisterInput,
  ctx: SessionContext
): Promise<{ user: AuthUserDto; tokens: AuthTokens }> {
  const existing = await authRepository.findUserByEmail(input.email);
  if (existing) {
    // Same generic message whether or not the email exists would be safer, but
    // registration realistically needs to tell the user the email is taken.
    throw new ConflictError("Email is already registered");
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const user = await authRepository.createUser({
    name: input.name,
    email: input.email,
    passwordHash,
  });

  // Auto-login on successful registration.
  const tokens = await startSession(user.id, ctx);
  return { user: await getCurrentUser(user.id), tokens };
}

export async function login(
  input: LoginInput,
  ctx: SessionContext
): Promise<{ user: AuthUserDto; tokens: AuthTokens }> {
  const user = await authRepository.findUserByEmail(input.email);

  // Deliberately identical error for "no such user" and "wrong password" so we
  // don't leak which emails are registered.
  if (!user) throw new UnauthorizedError("Invalid email or password");

  const passwordMatches = await bcrypt.compare(input.password, user.password);
  if (!passwordMatches) throw new UnauthorizedError("Invalid email or password");

  const tokens = await startSession(user.id, ctx);
  return { user: await getCurrentUser(user.id), tokens };
}

export async function refresh(rawRefreshToken: string | undefined): Promise<AuthTokens> {
  if (!rawRefreshToken) throw new UnauthorizedError("Missing refresh token");

  const session = await authRepository.findActiveSessionByTokenHash(hashToken(rawRefreshToken));
  if (!session) throw new UnauthorizedError("Invalid or expired refresh token");

  // Rotate: the presented token is single-use. A new one is issued and the old
  // hash is overwritten, so a stolen-then-reused old token no longer matches.
  const refreshToken = crypto.randomBytes(REFRESH_TOKEN_BYTES).toString("hex");
  const refreshTokenExpiresAt = refreshTokenExpiry();
  await authRepository.rotateSession(session.id, {
    refreshTokenHash: hashToken(refreshToken),
    expiresAt: refreshTokenExpiresAt,
  });

  const accessToken = signAccessToken({ sub: session.userId, sid: session.id });
  return { accessToken, refreshToken, refreshTokenExpiresAt };
}

export async function logout(params: {
  sessionId: string;
  userId: string;
  everywhere: boolean;
}): Promise<void> {
  if (params.everywhere) {
    await authRepository.revokeAllUserSessions(params.userId);
  } else {
    await authRepository.revokeSessionById(params.sessionId);
  }
}

export async function getCurrentUser(userId: string): Promise<AuthUserDto> {
  const user = await authRepository.findUserWithMemberships(userId);
  if (!user) throw new NotFoundError("User not found");

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isPlatformAdmin: user.isPlatformAdmin,
    memberships: user.memberships.map((m) => ({
      organizationId: m.organizationId,
      organizationName: m.organization.name,
      role: m.role.name,
    })),
  };
}
