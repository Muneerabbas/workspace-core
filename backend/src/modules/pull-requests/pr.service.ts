import { PrStatus, ReviewState } from "@prisma/client";

import * as prRepository from "./pr.repository";
import type { PrWithRefs } from "./pr.repository";
import * as orgRepository from "../organizations/organization.repository";
import { ROLE_RANK } from "../organizations/organization.types";
import type { ActorContext } from "../organizations/organization.types";
import { RoleName } from "@prisma/client";
import {
  NotFoundError,
  BadRequestError,
  ForbiddenError,
  ConflictError,
} from "../../common/errors";
import type {
  PullRequestDto,
  PrCommentDto,
  PrVersionDto,
  PrFilters,
  PrListResult,
} from "./pr.types";
import type {
  CreatePrInput,
  UpdatePrInput,
  AssignReviewersInput,
  ReviewDecisionInput,
  AddPrCommentInput,
} from "./pr.validation";

/**
 * pr.service.ts — the pull-request workflow engine. Holds the state machine,
 * the approval rule, versioning, and all authorization decisions the RBAC gate
 * can't make (author-vs-moderator, is-the-caller-a-reviewer). No HTTP here.
 */

// ---- Mappers ---------------------------------------------------------------

function toPrDto(pr: PrWithRefs): PullRequestDto {
  const approvals = pr.reviews.filter((r) => r.state === ReviewState.APPROVED).length;
  return {
    id: pr.id,
    title: pr.title,
    description: pr.description,
    status: pr.status,
    requiredApprovals: pr.requiredApprovals,
    approvals,
    currentVersion: pr.currentVersion,
    author: pr.author,
    reviewers: pr.reviews.map((r) => ({
      userId: r.reviewerId,
      name: r.reviewer.name,
      email: r.reviewer.email,
      state: r.state,
      comment: r.comment,
    })),
    versionCount: pr._count.versions,
    commentCount: pr._count.comments,
    mergedAt: pr.mergedAt,
    createdAt: pr.createdAt,
    updatedAt: pr.updatedAt,
  };
}

// ---- Guards ----------------------------------------------------------------

async function getPrOrThrow(prId: string, organizationId: string) {
  const pr = await prRepository.findPrById(prId, organizationId);
  if (!pr) throw new NotFoundError("Pull request not found");
  return pr;
}

function canModerate(actor: ActorContext): boolean {
  return actor.rank >= ROLE_RANK.ADMIN; // OWNER, ADMIN, or platform admin
}

/** Author of the PR, or a moderator (OWNER/ADMIN), may manage it. */
function assertAuthorOrModerator(actor: ActorContext, pr: PrWithRefs) {
  if (pr.authorId !== actor.userId && !canModerate(actor)) {
    throw new ForbiddenError("Only the author or an admin can do this");
  }
}

async function assertReviewerEligible(userId: string, organizationId: string, authorId: string) {
  if (userId === authorId) throw new BadRequestError("The author cannot review their own PR");
  const membership = await orgRepository.findMembership(userId, organizationId);
  if (!membership) throw new BadRequestError("Reviewer must be a member of this organization");
  if (membership.role.name === RoleName.VIEWER) {
    throw new BadRequestError("A VIEWER cannot be assigned as a reviewer");
  }
}

/**
 * THE APPROVAL RULE. Given the current reviews, decide the PR's status:
 *   • any REJECTED review  → REJECTED (a single reviewer can block);
 *   • else approvals ≥ requiredApprovals → APPROVED;
 *   • else → IN_REVIEW.
 * Never touches DRAFT (no reviewers yet) or MERGED (terminal).
 */
async function recomputeStatus(prId: string, current: PrStatus, requiredApprovals: number) {
  if (current === PrStatus.DRAFT || current === PrStatus.MERGED) return current;

  const reviews = await prRepository.listReviews(prId);
  const approved = reviews.filter((r) => r.state === ReviewState.APPROVED).length;
  const rejected = reviews.filter((r) => r.state === ReviewState.REJECTED).length;

  const next =
    rejected > 0
      ? PrStatus.REJECTED
      : approved >= requiredApprovals
        ? PrStatus.APPROVED
        : PrStatus.IN_REVIEW;

  if (next !== current) await prRepository.updatePr(prId, { status: next });
  return next;
}

/** A minimal line-level diff (no external deps) for the version history. */
function computeDiff(prev: { title: string; description: string | null }, next: {
  title: string;
  description: string | null;
}): string {
  const lines: string[] = [];
  if (prev.title !== next.title) {
    lines.push(`- title: ${prev.title}`, `+ title: ${next.title}`);
  }
  const prevBody = (prev.description ?? "").split("\n");
  const nextBody = (next.description ?? "").split("\n");
  const prevSet = new Set(prevBody);
  const nextSet = new Set(nextBody);
  for (const l of prevBody) if (!nextSet.has(l) && l !== "") lines.push(`- ${l}`);
  for (const l of nextBody) if (!prevSet.has(l) && l !== "") lines.push(`+ ${l}`);
  return lines.join("\n");
}

// ---- Use cases -------------------------------------------------------------

// Create PR → status DRAFT, initial version v1.
export async function createPullRequest(
  actor: ActorContext,
  input: CreatePrInput
): Promise<PullRequestDto> {
  const pr = await prRepository.createPullRequest({
    organizationId: actor.organizationId,
    authorId: actor.userId,
    title: input.title,
    description: input.description,
    requiredApprovals: input.requiredApprovals,
  });
  return toPrDto(pr);
}

export async function listPullRequests(
  organizationId: string,
  filters: PrFilters
): Promise<PrListResult> {
  const { items, total } = await prRepository.listPrs(organizationId, filters);
  return { items: items.map(toPrDto), page: filters.page, limit: filters.limit, total };
}

export async function getPullRequest(
  organizationId: string,
  prId: string
): Promise<PullRequestDto> {
  return toPrDto(await getPrOrThrow(prId, organizationId));
}

// Assign reviewers → moves DRAFT into IN_REVIEW.
export async function assignReviewers(
  actor: ActorContext,
  prId: string,
  input: AssignReviewersInput
): Promise<PullRequestDto> {
  const pr = await getPrOrThrow(prId, actor.organizationId);
  assertAuthorOrModerator(actor, pr);
  if (pr.status === PrStatus.MERGED) throw new BadRequestError("A merged PR cannot be changed");

  for (const reviewerId of input.reviewerIds) {
    await assertReviewerEligible(reviewerId, actor.organizationId, pr.authorId);
  }
  for (const reviewerId of input.reviewerIds) {
    await prRepository.createReviewIfAbsent(prId, reviewerId);
  }

  if (pr.status === PrStatus.DRAFT) {
    await prRepository.updatePr(prId, { status: PrStatus.IN_REVIEW });
  }
  await recomputeStatus(prId, PrStatus.IN_REVIEW, pr.requiredApprovals);
  return toPrDto(await getPrOrThrow(prId, actor.organizationId));
}

export async function removeReviewer(
  actor: ActorContext,
  prId: string,
  reviewerId: string
): Promise<PullRequestDto> {
  const pr = await getPrOrThrow(prId, actor.organizationId);
  assertAuthorOrModerator(actor, pr);
  const review = await prRepository.findReview(prId, reviewerId);
  if (!review) throw new NotFoundError("That user is not a reviewer on this PR");

  await prRepository.deleteReview(prId, reviewerId);
  await recomputeStatus(prId, pr.status, pr.requiredApprovals);
  return toPrDto(await getPrOrThrow(prId, actor.organizationId));
}

// Approve → the calling reviewer sets APPROVED, then the rule recomputes.
export async function approve(
  actor: ActorContext,
  prId: string,
  input: ReviewDecisionInput
): Promise<PullRequestDto> {
  return castVote(actor, prId, ReviewState.APPROVED, input.comment);
}

// Reject → the calling reviewer sets REJECTED (blocks the PR).
export async function reject(
  actor: ActorContext,
  prId: string,
  input: ReviewDecisionInput
): Promise<PullRequestDto> {
  return castVote(actor, prId, ReviewState.REJECTED, input.comment);
}

async function castVote(
  actor: ActorContext,
  prId: string,
  state: ReviewState,
  comment?: string
): Promise<PullRequestDto> {
  const pr = await getPrOrThrow(prId, actor.organizationId);

  if (pr.status === PrStatus.DRAFT) throw new BadRequestError("This PR is not in review yet");
  if (pr.status === PrStatus.MERGED) throw new BadRequestError("This PR is already merged");

  // Authorization is RESOURCE-level: you must be an assigned reviewer.
  const review = await prRepository.findReview(prId, actor.userId);
  if (!review) throw new ForbiddenError("You are not a reviewer on this pull request");

  await prRepository.setReviewState(prId, actor.userId, state, comment);
  await recomputeStatus(prId, pr.status, pr.requiredApprovals);
  return toPrDto(await getPrOrThrow(prId, actor.organizationId));
}

// Merge → only when the approval rule has been satisfied (status APPROVED).
export async function merge(actor: ActorContext, prId: string): Promise<PullRequestDto> {
  const pr = await getPrOrThrow(prId, actor.organizationId);
  assertAuthorOrModerator(actor, pr);

  if (pr.status === PrStatus.MERGED) throw new ConflictError("Pull request is already merged");
  if (pr.status !== PrStatus.APPROVED) {
    throw new BadRequestError(
      `Cannot merge: PR must be APPROVED (needs ${pr.requiredApprovals} approval(s)); it is ${pr.status}`
    );
  }

  await prRepository.updatePr(prId, { status: PrStatus.MERGED, mergedAt: new Date() });
  return toPrDto(await getPrOrThrow(prId, actor.organizationId));
}

// Update → editing after review has started creates a new version and DISMISSES
// existing approvals (reviews reset to PENDING, status back to IN_REVIEW).
export async function updatePullRequest(
  actor: ActorContext,
  prId: string,
  input: UpdatePrInput
): Promise<PullRequestDto> {
  const pr = await getPrOrThrow(prId, actor.organizationId);
  assertAuthorOrModerator(actor, pr);
  if (pr.status === PrStatus.MERGED) throw new BadRequestError("A merged PR cannot be edited");

  const nextTitle = input.title ?? pr.title;
  const nextDescription =
    input.description === undefined ? pr.description : input.description;
  const requiredApprovals = input.requiredApprovals ?? pr.requiredApprovals;

  const reviewStarted = pr.status !== PrStatus.DRAFT;

  if (reviewStarted && (input.title !== undefined || input.description !== undefined)) {
    // New version snapshot + diff, then dismiss approvals.
    const nextVersion = pr.currentVersion + 1;
    await prRepository.createVersion({
      pullRequestId: prId,
      versionNumber: nextVersion,
      title: nextTitle,
      description: nextDescription,
      diff: computeDiff(pr, { title: nextTitle, description: nextDescription }),
      createdById: actor.userId,
    });
    await prRepository.resetReviews(prId);
    await prRepository.updatePr(prId, {
      title: nextTitle,
      description: nextDescription,
      requiredApprovals,
      currentVersion: nextVersion,
      status: PrStatus.IN_REVIEW,
    });
  } else {
    // DRAFT edit (or metadata-only change): update in place, no new version.
    await prRepository.updatePr(prId, {
      title: nextTitle,
      description: nextDescription,
      requiredApprovals,
    });
    await recomputeStatus(prId, pr.status, requiredApprovals);
  }

  return toPrDto(await getPrOrThrow(prId, actor.organizationId));
}

// ---- Versions & comments ---------------------------------------------------

export async function listVersions(
  organizationId: string,
  prId: string
): Promise<PrVersionDto[]> {
  await getPrOrThrow(prId, organizationId);
  const versions = await prRepository.listVersions(prId);
  return versions.map((v) => ({
    versionNumber: v.versionNumber,
    title: v.title,
    description: v.description,
    diff: v.diff,
    createdBy: v.createdBy,
    createdAt: v.createdAt,
  }));
}

export async function addComment(
  actor: ActorContext,
  prId: string,
  input: AddPrCommentInput
): Promise<PrCommentDto> {
  await getPrOrThrow(prId, actor.organizationId);
  const c = await prRepository.createComment({
    pullRequestId: prId,
    organizationId: actor.organizationId,
    authorId: actor.userId,
    body: input.body,
  });
  return { id: c.id, body: c.body, author: c.author, createdAt: c.createdAt };
}

export async function listComments(
  organizationId: string,
  prId: string
): Promise<PrCommentDto[]> {
  await getPrOrThrow(prId, organizationId);
  const comments = await prRepository.listComments(prId, organizationId);
  return comments.map((c) => ({
    id: c.id,
    body: c.body,
    author: c.author,
    createdAt: c.createdAt,
  }));
}
