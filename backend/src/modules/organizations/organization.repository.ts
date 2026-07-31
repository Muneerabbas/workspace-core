import { InvitationStatus, Prisma, RoleName } from "@prisma/client";
import { prisma } from "../../lib/prisma";

/**
 * organization.repository.ts — the only place the org module touches the DB.
 * Pure queries: no authorization, no token generation, no business rules.
 */

// ---- Roles -----------------------------------------------------------------

export function findRoleByName(name: RoleName) {
  return prisma.role.findUnique({ where: { name } });
}

// ---- Organizations ---------------------------------------------------------

/** Create an org and its OWNER membership atomically. */
export function createOrganizationWithOwner(params: {
  name: string;
  slug: string;
  ownerUserId: string;
  ownerRoleId: string;
}) {
  return prisma.organization.create({
    data: {
      name: params.name,
      slug: params.slug,
      memberships: {
        create: { userId: params.ownerUserId, roleId: params.ownerRoleId },
      },
    },
  });
}

// ---- Memberships -----------------------------------------------------------

export function findOrganizationById(id: string) {
  return prisma.organization.findUnique({ where: { id } });
}

/** Lightweight directory of every org (id/name/slug) — powers the "share with
 *  another organization" picker. Ordered by name for a stable dropdown. */
export function listAllOrganizations() {
  return prisma.organization.findMany({
    select: { id: true, name: true, slug: true },
    orderBy: { name: "asc" },
  });
}

export function findMembership(userId: string, organizationId: string) {
  return prisma.membership.findUnique({
    where: { userId_organizationId: { userId, organizationId } },
    include: { role: true },
  });
}

export function listMembers(organizationId: string) {
  return prisma.membership.findMany({
    where: { organizationId },
    include: { user: true, role: true },
    orderBy: { createdAt: "asc" },
  });
}

export function createMembership(userId: string, organizationId: string, roleId: string) {
  return prisma.membership.create({ data: { userId, organizationId, roleId } });
}

export function updateMembershipRole(membershipId: string, roleId: string) {
  return prisma.membership.update({ where: { id: membershipId }, data: { roleId } });
}

export function deleteMembership(membershipId: string) {
  return prisma.membership.delete({ where: { id: membershipId } });
}

// ---- Invitations -----------------------------------------------------------

export function createInvitation(data: {
  organizationId: string;
  email: string;
  roleId: string;
  token: string;
  invitedById: string;
  expiresAt: Date;
}) {
  return prisma.invitation.create({ data, include: { role: true } });
}

export function findPendingInvitation(organizationId: string, email: string) {
  return prisma.invitation.findFirst({
    where: { organizationId, email, status: InvitationStatus.PENDING },
  });
}

export function findInvitationByToken(token: string) {
  return prisma.invitation.findUnique({
    where: { token },
    include: { role: true, organization: true },
  });
}

export function findInvitationById(id: string) {
  return prisma.invitation.findUnique({
    where: { id },
    include: { role: true, organization: true },
  });
}

/** All still-pending invitations addressed to one email, across every org —
 *  this is what powers a member's "invitations waiting for me" list. */
export function findPendingInvitationsByEmail(email: string) {
  return prisma.invitation.findMany({
    where: { email, status: InvitationStatus.PENDING },
    include: { role: true, organization: true, invitedBy: true },
    orderBy: { createdAt: "desc" },
  });
}

/** Accept: create the membership and mark the invite accepted in one transaction. */
export function acceptInvitationTx(params: {
  invitationId: string;
  userId: string;
  organizationId: string;
  roleId: string;
}) {
  return prisma.$transaction([
    prisma.membership.create({
      data: {
        userId: params.userId,
        organizationId: params.organizationId,
        roleId: params.roleId,
      },
    }),
    prisma.invitation.update({
      where: { id: params.invitationId },
      data: { status: InvitationStatus.ACCEPTED, acceptedAt: new Date() },
    }),
  ]);
}

// ---- Users (read-only identity lookups the module needs) -------------------

export function findUserById(id: string) {
  return prisma.user.findUnique({ where: { id } });
}

export function findUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email } });
}

// Re-export for callers that need to narrow Prisma known-request errors.
export const PrismaKnownError = Prisma.PrismaClientKnownRequestError;
