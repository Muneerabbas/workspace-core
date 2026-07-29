import type { Request, Response } from "express";

import * as ticketService from "./ticket.service";
import { listTicketsQuerySchema } from "./ticket.validation";
import { ForbiddenError } from "../../common/errors";
import type { ActorContext } from "../organizations/organization.types";
import { record } from "../audit/audit.recorder";
import { AuditAction, EntityType } from "../audit/audit.constants";

/**
 * ticket.controller.ts — HTTP adapter. Reads validated input + the
 * middleware-set `req.membership`, calls the service, shapes the response.
 * No business logic, no DB, no authorization math.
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

// POST /organizations/:orgId/tickets
export async function create(req: Request, res: Response) {
  const ticket = await ticketService.createTicket(actorFrom(req), req.body);
  res.status(201).json({ success: true, data: { ticket } });
}

// GET /organizations/:orgId/tickets
export async function list(req: Request, res: Response) {
  const filters = listTicketsQuerySchema.parse(req.query); // throws ZodError → 422
  const result = await ticketService.listTickets(param(req, "orgId"), filters);
  res.status(200).json({ success: true, data: result });
}

// GET /organizations/:orgId/tickets/:ticketId
export async function getOne(req: Request, res: Response) {
  const ticket = await ticketService.getTicket(param(req, "orgId"), param(req, "ticketId"));
  res.status(200).json({ success: true, data: { ticket } });
}

// PATCH /organizations/:orgId/tickets/:ticketId
export async function update(req: Request, res: Response) {
  const ticket = await ticketService.updateTicket(
    param(req, "orgId"),
    param(req, "ticketId"),
    req.body
  );
  record(req, {
    action: AuditAction.TICKET_UPDATED,
    entityType: EntityType.TICKET,
    entityId: ticket.id,
    metadata: { changes: req.body },
  });
  res.status(200).json({ success: true, data: { ticket } });
}

// DELETE /organizations/:orgId/tickets/:ticketId
export async function remove(req: Request, res: Response) {
  await ticketService.deleteTicket(param(req, "orgId"), param(req, "ticketId"));
  res.status(200).json({ success: true, message: "Ticket deleted" });
}

// PATCH /organizations/:orgId/tickets/:ticketId/status
export async function changeStatus(req: Request, res: Response) {
  const ticket = await ticketService.changeStatus(
    param(req, "orgId"),
    param(req, "ticketId"),
    req.body.status
  );
  record(req, {
    action: AuditAction.TICKET_STATUS_CHANGED,
    entityType: EntityType.TICKET,
    entityId: ticket.id,
    metadata: { status: ticket.status },
  });
  res.status(200).json({ success: true, data: { ticket } });
}

// PATCH /organizations/:orgId/tickets/:ticketId/assignee
export async function assign(req: Request, res: Response) {
  const ticket = await ticketService.assignTicket(
    param(req, "orgId"),
    param(req, "ticketId"),
    req.body.assigneeId
  );
  record(req, {
    action: AuditAction.TICKET_ASSIGNED,
    entityType: EntityType.TICKET,
    entityId: ticket.id,
    metadata: { assigneeId: ticket.assignee?.id ?? null },
  });
  res.status(200).json({ success: true, data: { ticket } });
}

// POST /organizations/:orgId/tickets/:ticketId/comments
export async function addComment(req: Request, res: Response) {
  const comment = await ticketService.addComment(actorFrom(req), param(req, "ticketId"), req.body);
  res.status(201).json({ success: true, data: { comment } });
}

// GET /organizations/:orgId/tickets/:ticketId/comments
export async function listComments(req: Request, res: Response) {
  const comments = await ticketService.listComments(param(req, "orgId"), param(req, "ticketId"));
  res.status(200).json({ success: true, data: { comments } });
}

// DELETE /organizations/:orgId/tickets/:ticketId/comments/:commentId
export async function deleteComment(req: Request, res: Response) {
  await ticketService.deleteComment(actorFrom(req), param(req, "ticketId"), param(req, "commentId"));
  res.status(200).json({ success: true, message: "Comment deleted" });
}
