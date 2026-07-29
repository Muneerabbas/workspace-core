import type { Request, Response } from "express";

import * as organizationService from "./organization.service";
import { UnauthorizedError, ForbiddenError } from "../../common/errors";
import type { ActorContext } from "./organization.types";

/**
 * organization.controller.ts — HTTP adapter only. Reads validated input and the
 * middleware-populated contexts (`req.auth`, `req.membership`), calls the
 * service, shapes the response. No business logic, no DB, no authorization math.
 */

/** Read a route param as a string (Express 5 types params as string | string[]). */
function param(req: Request, name: string): string {
  return String(req.params[name]);
}

/** Narrow req.membership (set by requireOrgRole) into the service's ActorContext. */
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

// POST /organizations
export async function createOrganization(req: Request, res: Response) {
  if (!req.auth) throw new UnauthorizedError();
  const organization = await organizationService.createOrganization(req.body, req.auth.userId);
  res.status(201).json({ success: true, data: { organization } });
}

// POST /organizations/:orgId/invitations
export async function inviteMember(req: Request, res: Response) {
  const invitation = await organizationService.inviteMember(actorFrom(req), req.body);
  res.status(201).json({ success: true, data: { invitation } });
}

// POST /organizations/invites/:token/accept
export async function acceptInvite(req: Request, res: Response) {
  if (!req.auth) throw new UnauthorizedError();
  const result = await organizationService.acceptInvite(param(req, "token"), req.auth.userId);
  res.status(200).json({ success: true, data: result });
}

// GET /organizations/:orgId/members
export async function listMembers(req: Request, res: Response) {
  const members = await organizationService.listMembers(param(req, "orgId"));
  res.status(200).json({ success: true, data: { members } });
}

// DELETE /organizations/:orgId/members/:userId
export async function removeMember(req: Request, res: Response) {
  await organizationService.removeMember(actorFrom(req), param(req, "userId"));
  res.status(200).json({ success: true, message: "Member removed" });
}

// PATCH /organizations/:orgId/members/:userId
export async function changeRole(req: Request, res: Response) {
  const member = await organizationService.changeMemberRole(
    actorFrom(req),
    param(req, "userId"),
    req.body
  );
  res.status(200).json({ success: true, data: { member } });
}
