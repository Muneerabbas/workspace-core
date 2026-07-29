import { Router } from "express";

import * as ticketController from "./ticket.controller";
import {
  createTicketSchema,
  updateTicketSchema,
  changeStatusSchema,
  assignSchema,
  addCommentSchema,
} from "./ticket.validation";
import { validateBody } from "../../middlewares/validate";
import { authenticate } from "../../middlewares/auth.middleware";
import { requirePermission } from "../../middlewares/rbac";
import { Permission } from "../../authz/permissions";

/**
 * ticket.routes.ts — wiring only. Mounted at /organizations/:orgId/tickets with
 * mergeParams so requirePermission can read :orgId. Each route declares the
 * PERMISSION it needs; the role→permission mapping lives in the RBAC matrix.
 * Finer rules ("delete only your own comment", "assignee must be a member")
 * live in the service.
 */
const router = Router({ mergeParams: true });
router.use(authenticate);

// Tickets
router.post("/", requirePermission(Permission.TICKET_CREATE), validateBody(createTicketSchema), ticketController.create);
router.get("/", requirePermission(Permission.TICKET_READ), ticketController.list);
router.get("/:ticketId", requirePermission(Permission.TICKET_READ), ticketController.getOne);
router.patch("/:ticketId", requirePermission(Permission.TICKET_UPDATE), validateBody(updateTicketSchema), ticketController.update);
router.delete("/:ticketId", requirePermission(Permission.TICKET_DELETE), ticketController.remove);

// State transitions
router.patch(
  "/:ticketId/status",
  requirePermission(Permission.TICKET_UPDATE),
  validateBody(changeStatusSchema),
  ticketController.changeStatus
);
router.patch(
  "/:ticketId/assignee",
  requirePermission(Permission.TICKET_UPDATE),
  validateBody(assignSchema),
  ticketController.assign
);

// Comments
router.post(
  "/:ticketId/comments",
  requirePermission(Permission.TICKET_COMMENT),
  validateBody(addCommentSchema),
  ticketController.addComment
);
router.get("/:ticketId/comments", requirePermission(Permission.TICKET_READ), ticketController.listComments);
router.delete("/:ticketId/comments/:commentId", requirePermission(Permission.TICKET_COMMENT), ticketController.deleteComment);

export default router;
