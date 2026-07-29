import { Router } from "express";
import { RoleName } from "@prisma/client";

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
import { requireOrgRole } from "../../middlewares/rbac";

/**
 * ticket.routes.ts — wiring only. Mounted at /organizations/:orgId/tickets with
 * mergeParams so requireOrgRole can read :orgId.
 *
 * Role classes (coarse RBAC gate):
 *   READ   — anyone in the org (incl. VIEWER) can see tickets/comments.
 *   WRITE  — contributors (OWNER, ADMIN, REVIEWER, DEVELOPER) create/edit; a
 *            VIEWER is read-only.
 *   MANAGE — only OWNER/ADMIN may delete a ticket (destructive).
 * Finer rules (e.g. "delete only your own comment", "assignee must be a member")
 * live in the service.
 */
const { OWNER, ADMIN, REVIEWER, DEVELOPER, VIEWER } = RoleName;
const READ = [OWNER, ADMIN, REVIEWER, DEVELOPER, VIEWER];
const WRITE = [OWNER, ADMIN, REVIEWER, DEVELOPER];
const MANAGE = [OWNER, ADMIN];

const router = Router({ mergeParams: true });

// Every ticket route requires a valid session.
router.use(authenticate);

// Tickets
router.post("/", requireOrgRole(...WRITE), validateBody(createTicketSchema), ticketController.create);
router.get("/", requireOrgRole(...READ), ticketController.list);
router.get("/:ticketId", requireOrgRole(...READ), ticketController.getOne);
router.patch("/:ticketId", requireOrgRole(...WRITE), validateBody(updateTicketSchema), ticketController.update);
router.delete("/:ticketId", requireOrgRole(...MANAGE), ticketController.remove);

// State transitions
router.patch(
  "/:ticketId/status",
  requireOrgRole(...WRITE),
  validateBody(changeStatusSchema),
  ticketController.changeStatus
);
router.patch(
  "/:ticketId/assignee",
  requireOrgRole(...WRITE),
  validateBody(assignSchema),
  ticketController.assign
);

// Comments
router.post(
  "/:ticketId/comments",
  requireOrgRole(...WRITE),
  validateBody(addCommentSchema),
  ticketController.addComment
);
router.get("/:ticketId/comments", requireOrgRole(...READ), ticketController.listComments);
router.delete("/:ticketId/comments/:commentId", requireOrgRole(...WRITE), ticketController.deleteComment);

export default router;
