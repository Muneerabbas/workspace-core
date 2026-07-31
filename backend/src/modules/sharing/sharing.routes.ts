import { Router } from "express";

import * as sharingController from "./sharing.controller";
import { shareTicketSchema } from "./sharing.validation";
import { validateBody } from "../../middlewares/validate";
import { authenticate } from "../../middlewares/auth.middleware";
import { requirePermission } from "../../middlewares/rbac";
import { Permission } from "../../authz/permissions";

/**
 * sharing.routes.ts — wiring only. Mounted at /organizations/:orgId/sharing with
 * mergeParams so requirePermission can read :orgId. The feature-flag gate lives
 * in the service (a coarse permission gate alone can't express "flag on").
 *
 *   share / revoke  → TICKET_UPDATE (you manage tickets in the owner org)
 *   read            → TICKET_READ
 */
const router = Router({ mergeParams: true });
router.use(authenticate);

// Tickets shared INTO this org (read-only inbox). Literal path — no param clash.
router.get("/shared-with-me", requirePermission(Permission.TICKET_READ), sharingController.listSharedWithMe);

// Share a ticket with another org / list a ticket's current shares.
router.post(
  "/tickets/:ticketId",
  requirePermission(Permission.TICKET_UPDATE),
  validateBody(shareTicketSchema),
  sharingController.shareTicket
);
router.get("/tickets/:ticketId", requirePermission(Permission.TICKET_READ), sharingController.listTicketShares);

// Revoke a share the owner org created.
router.delete("/shares/:shareId", requirePermission(Permission.TICKET_UPDATE), sharingController.revokeShare);

export default router;
