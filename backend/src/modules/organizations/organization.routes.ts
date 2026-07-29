import { Router } from "express";
import { RoleName } from "@prisma/client";

import * as organizationController from "./organization.controller";
import {
  createOrganizationSchema,
  inviteMemberSchema,
  changeRoleSchema,
} from "./organization.validation";
import { validateBody } from "../../middlewares/validate";
import { authenticate } from "../../middlewares/auth.middleware";
import { requireOrgRole } from "../../middlewares/rbac";

/**
 * organization.routes.ts — wiring only. Each route composes:
 *   authenticate  → who are you (valid session)
 *   requireOrgRole→ may your ROLE CLASS touch this endpoint (coarse RBAC gate)
 *   validateBody  → is the payload well-formed
 *   controller    → thin HTTP handler → service (fine-grained authz + logic)
 *
 * `const { OWNER, ADMIN, REVIEWER, DEVELOPER, VIEWER } = RoleName` keeps the
 * gate declarations readable.
 */
const { OWNER, ADMIN, REVIEWER, DEVELOPER, VIEWER } = RoleName;

const router = Router();

// Any authenticated user can create an org (they become OWNER).
router.post("/", authenticate, validateBody(createOrganizationSchema), organizationController.createOrganization);

// Accept an invite: token-based, not gated by an org role (you aren't a member yet).
router.post("/invites/:token/accept", authenticate, organizationController.acceptInvite);

// Any member may view the roster.
router.get(
  "/:orgId/members",
  authenticate,
  requireOrgRole(OWNER, ADMIN, REVIEWER, DEVELOPER, VIEWER),
  organizationController.listMembers
);

// Only OWNER/ADMIN manage membership.
router.post(
  "/:orgId/invitations",
  authenticate,
  requireOrgRole(OWNER, ADMIN),
  validateBody(inviteMemberSchema),
  organizationController.inviteMember
);

router.patch(
  "/:orgId/members/:userId",
  authenticate,
  requireOrgRole(OWNER, ADMIN),
  validateBody(changeRoleSchema),
  organizationController.changeRole
);

router.delete(
  "/:orgId/members/:userId",
  authenticate,
  requireOrgRole(OWNER, ADMIN),
  organizationController.removeMember
);

export default router;
