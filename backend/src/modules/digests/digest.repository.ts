import { PrStatus, ReviewState, TicketStatus, TicketPriority, Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";

/**
 * digest.repository.ts — data access for the digest module. Every gather query
 * is scoped by BOTH organizationId AND the user, so a digest can only ever
 * contain the user's own data within their own org (the isolation rule the spec
 * calls out: "AI summaries must never leak cross-org data").
 */

const HIGH_PRIORITIES: TicketPriority[] = [TicketPriority.HIGH, TicketPriority.URGENT];

// ---- Gather (per user, per org) --------------------------------------------

export function assignedOpenTickets(organizationId: string, userId: string) {
  return prisma.ticket.findMany({
    where: { organizationId, assigneeId: userId, status: { not: TicketStatus.DONE } },
    select: { id: true, title: true, priority: true, updatedAt: true },
  });
}

export function authoredOpenPrCount(organizationId: string, userId: string) {
  return prisma.pullRequest.count({
    where: { organizationId, authorId: userId, status: { not: PrStatus.MERGED } },
  });
}

export function pendingReviewPrs(organizationId: string, userId: string) {
  return prisma.prReview.findMany({
    where: {
      reviewerId: userId,
      state: ReviewState.PENDING,
      pullRequest: { organizationId, status: PrStatus.IN_REVIEW },
    },
    select: { pullRequest: { select: { id: true, title: true, updatedAt: true } } },
  });
}

export async function newCommentCount(organizationId: string, userId: string, since: Date) {
  const [ticketComments, prComments] = await prisma.$transaction([
    prisma.comment.count({
      where: {
        organizationId,
        createdAt: { gte: since },
        authorId: { not: userId },
        ticket: { OR: [{ authorId: userId }, { assigneeId: userId }] },
      },
    }),
    prisma.prComment.count({
      where: {
        organizationId,
        createdAt: { gte: since },
        authorId: { not: userId },
        pullRequest: {
          OR: [{ authorId: userId }, { reviews: { some: { reviewerId: userId } } }],
        },
      },
    }),
  ]);
  return ticketComments + prComments;
}

export function isHighPriority(priority: TicketPriority): boolean {
  return HIGH_PRIORITIES.includes(priority);
}

// ---- Recipients ------------------------------------------------------------

/** Every (user, org) pair the job should produce a digest for. */
export function listActiveMemberships() {
  return prisma.membership.findMany({
    select: {
      userId: true,
      organizationId: true,
      organization: { select: { name: true } },
    },
  });
}

export function membershipsForUser(userId: string) {
  return prisma.membership.findMany({
    where: { userId },
    select: { organizationId: true, organization: { select: { name: true } } },
  });
}

// ---- Store + read (the bell) -----------------------------------------------

export function createDigest(data: {
  userId: string;
  organizationId: string;
  summary: string;
  stats: Prisma.InputJsonValue;
  periodStart: Date;
  periodEnd: Date;
}) {
  return prisma.digest.create({ data });
}

export function listDigestsForUser(userId: string, take: number, skip: number) {
  return prisma.$transaction([
    prisma.digest.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take,
      skip,
    }),
    prisma.digest.count({ where: { userId } }),
  ]);
}

export function findDigestForUser(id: string, userId: string) {
  return prisma.digest.findFirst({ where: { id, userId } });
}

export function markRead(id: string, userId: string) {
  return prisma.digest.updateMany({
    where: { id, userId, readAt: null },
    data: { readAt: new Date() },
  });
}

export function countUnread(userId: string) {
  return prisma.digest.count({ where: { userId, readAt: null } });
}
