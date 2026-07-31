import type { Request, Response } from "express";

import * as sharingService from "./sharing.service";
import { ForbiddenError } from "../../common/errors";
import type { ActorContext } from "../organizations/organization.types";
import { record } from "../audit/audit.recorder";
import { AuditAction, EntityType } from "../audit/audit.constants";

/**
 * sharing.controller.ts — HTTP adapter for cross-org ticket sharing. Reads the
 * middleware-populated `req.membership`, calls the service, shapes the response.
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

// POST /organizations/:orgId/sharing/tickets/:ticketId
export async function shareTicket(req: Request, res: Response) {
  const ticketId = param(req, "ticketId");
  const share = await sharingService.shareTicket(actorFrom(req), ticketId, req.body);
  record(req, {
    action: AuditAction.TICKET_SHARED,
    entityType: EntityType.TICKET,
    entityId: ticketId,
    metadata: { shareId: share.id, partnerOrgId: share.partnerOrgId },
  });
  res.status(201).json({ success: true, data: { share } });
}

// DELETE /organizations/:orgId/sharing/shares/:shareId
export async function revokeShare(req: Request, res: Response) {
  const shareId = param(req, "shareId");
  await sharingService.revokeShare(actorFrom(req), shareId);
  record(req, {
    action: AuditAction.SHARE_REVOKED,
    entityType: EntityType.SHARED_RESOURCE,
    entityId: shareId,
  });
  res.status(200).json({ success: true, message: "Share revoked" });
}

// GET /organizations/:orgId/sharing/tickets/:ticketId
export async function listTicketShares(req: Request, res: Response) {
  const shares = await sharingService.listTicketShares(
    param(req, "orgId"),
    param(req, "ticketId")
  );
  res.status(200).json({ success: true, data: { shares } });
}

// GET /organizations/:orgId/sharing/shared-with-me
export async function listSharedWithMe(req: Request, res: Response) {
  const tickets = await sharingService.listSharedWithOrg(param(req, "orgId"));
  res.status(200).json({ success: true, data: { tickets } });
}
