import "express";
import type { RoleName } from "@prisma/client";

/**
 * Request context attached by our middleware.
 *   `auth`       — set by `authenticate` (valid, non-revoked session).
 *   `membership` — set by `requireOrgRole` (the caller's standing in the target
 *                  org). `role` is null / rank is Infinity for a Platform Super
 *                  Admin acting on an org they are not a member of.
 */
declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        sessionId: string;
        activeOrganizationId: string | null;
      };
      membership?: {
        organizationId: string;
        userId: string;
        role: RoleName | null;
        rank: number;
        membershipId: string | null;
        isPlatformAdmin: boolean;
      };
    }
  }
}

export {};
