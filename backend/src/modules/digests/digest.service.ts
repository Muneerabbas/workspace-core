import type { Prisma } from "@prisma/client";

import * as digestRepository from "./digest.repository";
import { summarize } from "./digest.summarizer";
import { NotFoundError } from "../../common/errors";
import type { DigestData, DigestDto } from "./digest.types";

/**
 * digest.service.ts — the digest pipeline: GATHER (scoped facts) → SUMMARIZE
 * (mock AI) → STORE (as an in-app notification). Also the read side for the
 * bell. Knows nothing about HTTP or scheduling — the cron job just calls it.
 */

const STALE_DAYS = 3;

function daysAgo(date: Date): number {
  return Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
}

/** Gather → summarize → store ONE digest for a (user, org). Returns null if the
 *  window produced literally nothing worth notifying about is still stored (we
 *  always store, so the bell shows an "all caught up" note). */
async function generateForUserOrg(
  userId: string,
  organizationId: string,
  organizationName: string,
  lookbackHours: number
): Promise<DigestDto> {
  const periodEnd = new Date();
  const periodStart = new Date(periodEnd.getTime() - lookbackHours * 60 * 60 * 1000);

  const [tickets, authoredOpenPrs, reviewRows, newComments] = await Promise.all([
    digestRepository.assignedOpenTickets(organizationId, userId),
    digestRepository.authoredOpenPrCount(organizationId, userId),
    digestRepository.pendingReviewPrs(organizationId, userId),
    digestRepository.newCommentCount(organizationId, userId, periodStart),
  ]);

  const oldestIdleDays =
    reviewRows.length > 0
      ? Math.max(...reviewRows.map((r) => daysAgo(r.pullRequest.updatedAt)))
      : null;

  const data: DigestData = {
    organizationName,
    periodHours: lookbackHours,
    assignedTickets: {
      total: tickets.length,
      highPriority: tickets.filter((t) => digestRepository.isHighPriority(t.priority)).length,
      stale: tickets.filter((t) => daysAgo(t.updatedAt) >= STALE_DAYS).length,
      examples: tickets.slice(0, 3).map((t) => t.title),
    },
    authoredPrs: { total: authoredOpenPrs },
    reviewQueue: { total: reviewRows.length, oldestIdleDays },
    newComments,
  };

  const { summary, stats } = summarize(data);

  const digest = await digestRepository.createDigest({
    userId,
    organizationId,
    summary,
    stats: stats as Prisma.InputJsonValue,
    periodStart,
    periodEnd,
  });

  return toDto(digest);
}

// ---- Entry points used by the cron job + the on-demand endpoint ------------

/** Generate digests for one user across every org they belong to. */
export async function generateForUser(
  userId: string,
  lookbackHours: number
): Promise<DigestDto[]> {
  const memberships = await digestRepository.membershipsForUser(userId);
  const digests: DigestDto[] = [];
  for (const m of memberships) {
    digests.push(
      await generateForUserOrg(userId, m.organizationId, m.organization.name, lookbackHours)
    );
  }
  return digests;
}

/** Generate digests for every (user, org). Called by the scheduled job. One
 *  failure never aborts the rest. Returns how many were produced. */
export async function generateAll(lookbackHours: number): Promise<number> {
  const memberships = await digestRepository.listActiveMemberships();
  let count = 0;
  for (const m of memberships) {
    try {
      await generateForUserOrg(m.userId, m.organizationId, m.organization.name, lookbackHours);
      count += 1;
    } catch (err) {
      console.error(`Digest failed for user ${m.userId} / org ${m.organizationId}:`, err);
    }
  }
  return count;
}

// ---- Read side (the notification bell) -------------------------------------

function toDto(d: {
  id: string;
  organizationId: string;
  summary: string;
  stats: unknown;
  periodStart: Date;
  periodEnd: Date;
  readAt: Date | null;
  createdAt: Date;
}): DigestDto {
  return {
    id: d.id,
    organizationId: d.organizationId,
    summary: d.summary,
    stats: d.stats,
    periodStart: d.periodStart,
    periodEnd: d.periodEnd,
    read: d.readAt !== null,
    createdAt: d.createdAt,
  };
}

export async function listForUser(userId: string, page: number, limit: number) {
  const [items, total] = await digestRepository.listDigestsForUser(
    userId,
    limit,
    (page - 1) * limit
  );
  return { items: items.map(toDto), page, limit, total };
}

export async function getForUser(userId: string, id: string): Promise<DigestDto> {
  const digest = await digestRepository.findDigestForUser(id, userId);
  if (!digest) throw new NotFoundError("Digest not found");
  return toDto(digest);
}

export async function markRead(userId: string, id: string): Promise<void> {
  const digest = await digestRepository.findDigestForUser(id, userId);
  if (!digest) throw new NotFoundError("Digest not found");
  await digestRepository.markRead(id, userId);
}

export function unreadCount(userId: string): Promise<number> {
  return digestRepository.countUnread(userId);
}
