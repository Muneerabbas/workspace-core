import { RoleName } from "@prisma/client";

/**
 * organization.types.ts — shared vocabulary for the org module.
 * Also the single source of the role privilege ORDER, which the authorization
 * logic uses to compare "who outranks whom".
 */

/** Higher number = more privilege. OWNER is unique per org. */
export const ROLE_RANK: Record<RoleName, number> = {
  OWNER: 5,
  ADMIN: 4,
  REVIEWER: 3,
  DEVELOPER: 2,
  VIEWER: 1,
};

/** Roles a caller is allowed to *assign* to others (OWNER is never assignable
 *  through invite/change-role — ownership transfer is a separate flow). */
export const ASSIGNABLE_ROLES = [
  RoleName.ADMIN,
  RoleName.REVIEWER,
  RoleName.DEVELOPER,
  RoleName.VIEWER,
] as const;

/** The acting caller's authorization context, taken from req.membership. */
export interface ActorContext {
  userId: string;
  organizationId: string;
  role: RoleName | null; // null only for a platform super admin
  rank: number; // Infinity for a platform super admin
  isPlatformAdmin: boolean;
}

export interface OrganizationDto {
  id: string;
  name: string;
  slug: string;
  createdAt: Date;
}

export interface MemberDto {
  userId: string;
  name: string;
  email: string;
  role: RoleName;
  joinedAt: Date;
}

export interface InvitationDto {
  id: string;
  email: string;
  role: RoleName;
  token: string; // returned so the invite link can be shown/emailed
  expiresAt: Date;
  status: string;
}

/** An invitation shown to the INVITEE (not the inviter): identifies the org they
 *  were asked to join, without leaking the secret token. */
export interface IncomingInvitationDto {
  id: string;
  organizationId: string;
  organizationName: string;
  role: RoleName;
  invitedByName: string;
  expiresAt: Date;
}
