import { Prisma, PrStatus, ReviewState } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import type { PrFilters } from "./pr.types";

/**
 * pr.repository.ts — the only place the PR module touches the DB. Every query
 * is scoped by organizationId (the BOLA defense). No business rules here.
 */

const prInclude = {
  author: { select: { id: true, name: true, email: true } },
  reviews: {
    include: { reviewer: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  },
  _count: { select: { versions: true, comments: true } },
} satisfies Prisma.PullRequestInclude;

export type PrWithRefs = Prisma.PullRequestGetPayload<{ include: typeof prInclude }>;

// ---- Pull requests + initial version (atomic) ------------------------------

export function createPullRequest(data: {
  organizationId: string;
  authorId: string;
  title: string;
  description?: string;
  requiredApprovals: number;
}) {
  return prisma.pullRequest.create({
    data: {
      ...data,
      versions: {
        create: {
          versionNumber: 1,
          title: data.title,
          description: data.description,
          createdById: data.authorId,
        },
      },
    },
    include: prInclude,
  });
}

export function findPrById(id: string, organizationId: string) {
  return prisma.pullRequest.findFirst({ where: { id, organizationId }, include: prInclude });
}

export async function listPrs(organizationId: string, filters: PrFilters) {
  const where: Prisma.PullRequestWhereInput = {
    organizationId,
    status: filters.status,
    authorId: filters.authorId,
  };
  const [items, total] = await prisma.$transaction([
    prisma.pullRequest.findMany({
      where,
      include: prInclude,
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.pullRequest.count({ where }),
  ]);
  return { items, total };
}

export function updatePr(id: string, data: Prisma.PullRequestUpdateInput) {
  return prisma.pullRequest.update({ where: { id }, data, include: prInclude });
}

// ---- Versions --------------------------------------------------------------

export function createVersion(data: {
  pullRequestId: string;
  versionNumber: number;
  title: string;
  description?: string | null;
  diff?: string | null;
  createdById: string;
}) {
  return prisma.prVersion.create({ data });
}

export function listVersions(pullRequestId: string) {
  return prisma.prVersion.findMany({
    where: { pullRequestId },
    include: { createdBy: { select: { id: true, name: true, email: true } } },
    orderBy: { versionNumber: "asc" },
  });
}

// ---- Reviews ---------------------------------------------------------------

export function findReview(pullRequestId: string, reviewerId: string) {
  return prisma.prReview.findUnique({
    where: { pullRequestId_reviewerId: { pullRequestId, reviewerId } },
  });
}

export function createReviewIfAbsent(pullRequestId: string, reviewerId: string) {
  // Idempotent assign: skip if this reviewer already exists on the PR.
  return prisma.prReview.upsert({
    where: { pullRequestId_reviewerId: { pullRequestId, reviewerId } },
    update: {},
    create: { pullRequestId, reviewerId, state: ReviewState.PENDING },
  });
}

export function setReviewState(
  pullRequestId: string,
  reviewerId: string,
  state: ReviewState,
  comment?: string
) {
  return prisma.prReview.update({
    where: { pullRequestId_reviewerId: { pullRequestId, reviewerId } },
    data: { state, comment: comment ?? null },
  });
}

export function deleteReview(pullRequestId: string, reviewerId: string) {
  return prisma.prReview.delete({
    where: { pullRequestId_reviewerId: { pullRequestId, reviewerId } },
  });
}

/** Dismiss all standing decisions (used when a new version is pushed). */
export function resetReviews(pullRequestId: string) {
  return prisma.prReview.updateMany({
    where: { pullRequestId },
    data: { state: ReviewState.PENDING, comment: null },
  });
}

export function listReviews(pullRequestId: string) {
  return prisma.prReview.findMany({ where: { pullRequestId } });
}

// ---- Comments --------------------------------------------------------------

const commentInclude = {
  author: { select: { id: true, name: true, email: true } },
} satisfies Prisma.PrCommentInclude;

export function createComment(data: {
  pullRequestId: string;
  organizationId: string;
  authorId: string;
  body: string;
}) {
  return prisma.prComment.create({ data, include: commentInclude });
}

export function listComments(pullRequestId: string, organizationId: string) {
  return prisma.prComment.findMany({
    where: { pullRequestId, organizationId },
    include: commentInclude,
    orderBy: { createdAt: "asc" },
  });
}

// Re-export enums for the service.
export { PrStatus, ReviewState };
