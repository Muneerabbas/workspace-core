import { Router } from "express";
import { RoleName } from "@prisma/client";

import * as prController from "./pr.controller";
import {
  createPrSchema,
  updatePrSchema,
  assignReviewersSchema,
  reviewDecisionSchema,
  addPrCommentSchema,
} from "./pr.validation";
import { validateBody } from "../../middlewares/validate";
import { authenticate } from "../../middlewares/auth.middleware";
import { requireOrgRole } from "../../middlewares/rbac";

/**
 * pr.routes.ts — wiring only. Mounted at /organizations/:orgId/pull-requests
 * with mergeParams so requireOrgRole can read :orgId.
 *
 * Coarse RBAC gate:
 *   READ  — any member (incl. VIEWER) can view PRs, versions, comments.
 *   WRITE — contributors (OWNER, ADMIN, REVIEWER, DEVELOPER) create/act.
 * Finer authorization lives in the service:
 *   • assign/update/merge → author or OWNER/ADMIN;
 *   • approve/reject       → must be an ASSIGNED reviewer on that PR.
 */
const { OWNER, ADMIN, REVIEWER, DEVELOPER, VIEWER } = RoleName;
const READ = [OWNER, ADMIN, REVIEWER, DEVELOPER, VIEWER];
const WRITE = [OWNER, ADMIN, REVIEWER, DEVELOPER];

const router = Router({ mergeParams: true });
router.use(authenticate);

// PR CRUD
router.post("/", requireOrgRole(...WRITE), validateBody(createPrSchema), prController.create);
router.get("/", requireOrgRole(...READ), prController.list);
router.get("/:prId", requireOrgRole(...READ), prController.getOne);
router.patch("/:prId", requireOrgRole(...WRITE), validateBody(updatePrSchema), prController.update);

// Reviewers
router.post(
  "/:prId/reviewers",
  requireOrgRole(...WRITE),
  validateBody(assignReviewersSchema),
  prController.assignReviewers
);
router.delete("/:prId/reviewers/:userId", requireOrgRole(...WRITE), prController.removeReviewer);

// Review decisions (service checks the caller is an assigned reviewer)
router.post("/:prId/approve", requireOrgRole(...WRITE), validateBody(reviewDecisionSchema), prController.approve);
router.post("/:prId/reject", requireOrgRole(...WRITE), validateBody(reviewDecisionSchema), prController.reject);

// Merge
router.post("/:prId/merge", requireOrgRole(...WRITE), prController.merge);

// Versions & review comments
router.get("/:prId/versions", requireOrgRole(...READ), prController.listVersions);
router.post("/:prId/comments", requireOrgRole(...WRITE), validateBody(addPrCommentSchema), prController.addComment);
router.get("/:prId/comments", requireOrgRole(...READ), prController.listComments);

export default router;
