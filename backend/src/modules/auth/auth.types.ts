import type { AccessTokenPayload } from "../../lib/jwt";

/**
 * auth.types.ts — the shared vocabulary of the auth module.
 * Pure type declarations only: no logic, no runtime code, no imports of
 * express/prisma clients. Request-input shapes (RegisterInput, LoginInput)
 * are inferred from the Zod schemas in auth.validation.ts to keep a single
 * source of truth for validation + types.
 */

export type { AccessTokenPayload };

/** Everything a successful auth flow issues. The raw refresh token is returned
 *  to the controller ONCE, to be placed in an httpOnly cookie — never stored. */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

/** Non-sensitive contextual info captured with each session. */
export interface SessionContext {
  userAgent?: string;
  ipAddress?: string;
}

/** The safe, client-facing view of a user (never includes the password hash). */
export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  isPlatformAdmin: boolean;
  memberships: Array<{
    organizationId: string;
    organizationName: string;
    role: string;
  }>;
}
