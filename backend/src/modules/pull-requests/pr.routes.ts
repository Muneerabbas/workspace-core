import { Router } from "express";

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
import { requirePermission } from "../../middlewares/rbac";
import { Permission } from "../../authz/permissions";

/**
 * pr.routes.ts — wiring only. Mounted at /organizations/:orgId/pull-requests
 * with mergeParams so requirePermission can read :orgId. Routes declare the
 * PERMISSION needed; finer authorization lives in the service:
 *   • assign/update/merge → author or OWNER/ADMIN;
 *   • approve/reject       → must be an ASSIGNED reviewer on that PR.
 */
const router = Router({ mergeParams: true });
router.use(authenticate);

// PR CRUD
router.post("/", requirePermission(Permission.PR_CREATE), validateBody(createPrSchema), prController.create);
router.get("/", requirePermission(Permission.PR_READ), prController.list);
router.get("/:prId", requirePermission(Permission.PR_READ), prController.getOne);
router.patch("/:prId", requirePermission(Permission.PR_UPDATE), validateBody(updatePrSchema), prController.update);

// Reviewers
router.post(
  "/:prId/reviewers",
  requirePermission(Permission.PR_UPDATE),
  validateBody(assignReviewersSchema),
  prController.assignReviewers
);
router.delete("/:prId/reviewers/:userId", requirePermission(Permission.PR_UPDATE), prController.removeReviewer);

// Review decisions (service checks the caller is an assigned reviewer)
router.post("/:prId/approve", requirePermission(Permission.PR_REVIEW), validateBody(reviewDecisionSchema), prController.approve);
router.post("/:prId/reject", requirePermission(Permission.PR_REVIEW), validateBody(reviewDecisionSchema), prController.reject);

// Merge
router.post("/:prId/merge", requirePermission(Permission.PR_MERGE), prController.merge);

// Versions & review comments
router.get("/:prId/versions", requirePermission(Permission.PR_READ), prController.listVersions);
router.post("/:prId/comments", requirePermission(Permission.PR_COMMENT), validateBody(addPrCommentSchema), prController.addComment);
router.get("/:prId/comments", requirePermission(Permission.PR_READ), prController.listComments);

export default router;
