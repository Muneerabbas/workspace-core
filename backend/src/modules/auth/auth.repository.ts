import { prisma } from "../../lib/prisma";

/**
 * auth.repository.ts — the ONLY place in the auth module that talks to the
 * database. Pure data access: no hashing, no JWT, no business rules, no
 * req/res. Each function is a thin, named query. Swapping Prisma for another
 * data source would mean rewriting only this file.
 */

// ---- Users -----------------------------------------------------------------

export function findUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email } });
}

export function findUserById(id: string) {
  return prisma.user.findUnique({ where: { id } });
}

export function findUserWithMemberships(id: string) {
  return prisma.user.findUnique({
    where: { id },
    include: {
      memberships: {
        include: { organization: true, role: true },
      },
    },
  });
}

export function createUser(data: { name: string; email: string; passwordHash: string }) {
  return prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      password: data.passwordHash,
    },
  });
}

// ---- Sessions --------------------------------------------------------------

export function createSession(data: {
  userId: string;
  refreshTokenHash: string;
  expiresAt: Date;
  userAgent?: string;
  ipAddress?: string;
}) {
  return prisma.session.create({ data });
}

/** Active = not revoked and not past its natural expiry. Includes the actor's
 *  email so the authenticate middleware can put it on req.auth for audit. */
export function findActiveSessionById(id: string) {
  return prisma.session.findFirst({
    where: { id, revokedAt: null, expiresAt: { gt: new Date() } },
    include: { user: { select: { email: true } } },
  });
}

export function findActiveSessionByTokenHash(refreshTokenHash: string) {
  return prisma.session.findFirst({
    where: { refreshTokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
  });
}

/** Rotate the refresh token: replace the stored hash and extend expiry. */
export function rotateSession(id: string, data: { refreshTokenHash: string; expiresAt: Date }) {
  return prisma.session.update({ where: { id }, data });
}

export function revokeSessionById(id: string) {
  return prisma.session.updateMany({
    where: { id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/** Logout-everywhere: revoke every currently-active session for a user. */
export function revokeAllUserSessions(userId: string) {
  return prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
