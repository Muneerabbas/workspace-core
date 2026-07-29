import type { Request, Response } from "express";

import * as prService from "./pr.service";
import { listPrQuerySchema } from "./pr.validation";
import { ForbiddenError } from "../../common/errors";
import type { ActorContext } from "../organizations/organization.types";
import { record } from "../audit/audit.recorder";
import { AuditAction, EntityType } from "../audit/audit.constants";

/**
 * pr.controller.ts — HTTP adapter only. Reads validated input + req.membership,
 * calls the service, shapes the response. No workflow logic lives here.
 */

function param(req: Request, name: string): string {
  return String(req.params[name]);
}

function actorFrom(req: Request): ActorContext {
  if (!req.membership) throw new ForbiddenError("Missing organization context");
  return {
    userId: req.membership.userId,
    organizationId: req.membership.organizationId,
    role: req.membership.role,
    rank: req.membership.rank,
    isPlatformAdmin: req.membership.isPlatformAdmin,
  };
}

// POST /organizations/:orgId/pull-requests
export async function create(req: Request, res: Response) {
  const pullRequest = await prService.createPullRequest(actorFrom(req), req.body);
  res.status(201).json({ success: true, data: { pullRequest } });
}

// GET /organizations/:orgId/pull-requests
export async function list(req: Request, res: Response) {
  const filters = listPrQuerySchema.parse(req.query);
  const result = await prService.listPullRequests(param(req, "orgId"), filters);
  res.status(200).json({ success: true, data: result });
}

// GET /organizations/:orgId/pull-requests/:prId
export async function getOne(req: Request, res: Response) {
  const pullRequest = await prService.getPullRequest(param(req, "orgId"), param(req, "prId"));
  res.status(200).json({ success: true, data: { pullRequest } });
}

// PATCH /organizations/:orgId/pull-requests/:prId
export async function update(req: Request, res: Response) {
  const pullRequest = await prService.updatePullRequest(actorFrom(req), param(req, "prId"), req.body);
  res.status(200).json({ success: true, data: { pullRequest } });
}

// POST /organizations/:orgId/pull-requests/:prId/reviewers
export async function assignReviewers(req: Request, res: Response) {
  const pullRequest = await prService.assignReviewers(actorFrom(req), param(req, "prId"), req.body);
  res.status(200).json({ success: true, data: { pullRequest } });
}

// DELETE /organizations/:orgId/pull-requests/:prId/reviewers/:userId
export async function removeReviewer(req: Request, res: Response) {
  const pullRequest = await prService.removeReviewer(
    actorFrom(req),
    param(req, "prId"),
    param(req, "userId")
  );
  res.status(200).json({ success: true, data: { pullRequest } });
}

// POST /organizations/:orgId/pull-requests/:prId/approve
export async function approve(req: Request, res: Response) {
  const pullRequest = await prService.approve(actorFrom(req), param(req, "prId"), req.body);
  record(req, {
    action: AuditAction.PR_REVIEWED,
    entityType: EntityType.PULL_REQUEST,
    entityId: pullRequest.id,
    metadata: { decision: "approved", status: pullRequest.status, approvals: pullRequest.approvals },
  });
  res.status(200).json({ success: true, data: { pullRequest } });
}

// POST /organizations/:orgId/pull-requests/:prId/reject
export async function reject(req: Request, res: Response) {
  const pullRequest = await prService.reject(actorFrom(req), param(req, "prId"), req.body);
  record(req, {
    action: AuditAction.PR_REVIEWED,
    entityType: EntityType.PULL_REQUEST,
    entityId: pullRequest.id,
    metadata: { decision: "rejected", status: pullRequest.status },
  });
  res.status(200).json({ success: true, data: { pullRequest } });
}

// POST /organizations/:orgId/pull-requests/:prId/merge
export async function merge(req: Request, res: Response) {
  const pullRequest = await prService.merge(actorFrom(req), param(req, "prId"));
  record(req, {
    action: AuditAction.PR_MERGED,
    entityType: EntityType.PULL_REQUEST,
    entityId: pullRequest.id,
    metadata: {
      approvals: pullRequest.approvals,
      requiredApprovals: pullRequest.requiredApprovals,
      version: pullRequest.currentVersion,
    },
  });
  res.status(200).json({ success: true, data: { pullRequest } });
}

// GET /organizations/:orgId/pull-requests/:prId/versions
export async function listVersions(req: Request, res: Response) {
  const versions = await prService.listVersions(param(req, "orgId"), param(req, "prId"));
  res.status(200).json({ success: true, data: { versions } });
}

// POST /organizations/:orgId/pull-requests/:prId/comments
export async function addComment(req: Request, res: Response) {
  const comment = await prService.addComment(actorFrom(req), param(req, "prId"), req.body);
  res.status(201).json({ success: true, data: { comment } });
}

// GET /organizations/:orgId/pull-requests/:prId/comments
export async function listComments(req: Request, res: Response) {
  const comments = await prService.listComments(param(req, "orgId"), param(req, "prId"));
  res.status(200).json({ success: true, data: { comments } });
}
