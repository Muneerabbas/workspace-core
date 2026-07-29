import { Router } from "express";

import * as organizationController from "./organization.controller";
import {
  createOrganizationSchema,
  inviteMemberSchema,
  changeRoleSchema,
} from "./organization.validation";
import { validateBody } from "../../middlewares/validate";
import { authenticate } from "../../middlewares/auth.middleware";
import { requirePermission } from "../../middlewares/rbac";
import { Permission } from "../../authz/permissions";

/**
 * organization.routes.ts — wiring only. Each route composes:
 *   authenticate      → who are you (valid session)
 *   requirePermission → does your ROLE hold this permission (RBAC matrix gate)
 *   validateBody      → is the payload well-formed
 *   controller        → thin HTTP handler → service (fine-grained authz + logic)
 */
const router = Router();

// Any authenticated user can create an org (they become OWNER) — no org context.
router.post("/", authenticate, validateBody(createOrganizationSchema), organizationController.createOrganization);

// Accept an invite: token-based, not gated by an org permission (not a member yet).
router.post("/invites/:token/accept", authenticate, organizationController.acceptInvite);

router.get(
  "/:orgId/members",
  authenticate,
  requirePermission(Permission.ORG_READ),
  organizationController.listMembers
);

router.post(
  "/:orgId/invitations",
  authenticate,
  requirePermission(Permission.ORG_MANAGE_MEMBERS),
  validateBody(inviteMemberSchema),
  organizationController.inviteMember
);

router.patch(
  "/:orgId/members/:userId",
  authenticate,
  requirePermission(Permission.ORG_MANAGE_MEMBERS),
  validateBody(changeRoleSchema),
  organizationController.changeRole
);

router.delete(
  "/:orgId/members/:userId",
  authenticate,
  requirePermission(Permission.ORG_MANAGE_MEMBERS),
  organizationController.removeMember
);

export default router;
