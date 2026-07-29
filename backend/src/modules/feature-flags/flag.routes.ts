import { Router } from "express";

import * as flagController from "./flag.controller";
import { createFlagSchema, updateFlagSchema, setOverrideSchema } from "./flag.validation";
import { validateBody } from "../../middlewares/validate";
import { authenticate } from "../../middlewares/auth.middleware";
import { requirePermission } from "../../middlewares/rbac";
import { Permission } from "../../authz/permissions";

/**
 * flag.routes.ts — wiring only. Mounted at /organizations/:orgId/feature-flags
 * with mergeParams so requirePermission can read :orgId.
 *
 * FLAG_MANAGE (OWNER/ADMIN) — define, enable/disable, override, delete.
 * FLAG_READ  (everyone)     — read definitions and RESOLVE flags for oneself.
 *
 * NOTE ordering: the literal "/resolved" route is declared before the "/:key"
 * routes so it isn't swallowed by the :key param.
 */
const router = Router({ mergeParams: true });
router.use(authenticate);

// Create + list (definitions)
router.post("/", requirePermission(Permission.FLAG_MANAGE), validateBody(createFlagSchema), flagController.create);
router.get("/", requirePermission(Permission.FLAG_READ), flagController.list);

// Evaluation for the calling user (literal path — must precede "/:key")
router.get("/resolved", requirePermission(Permission.FLAG_READ), flagController.resolved);

// Single flag
router.get("/:key", requirePermission(Permission.FLAG_READ), flagController.getOne);
router.get("/:key/evaluate", requirePermission(Permission.FLAG_READ), flagController.evaluate);
router.patch("/:key", requirePermission(Permission.FLAG_MANAGE), validateBody(updateFlagSchema), flagController.update);
router.delete("/:key", requirePermission(Permission.FLAG_MANAGE), flagController.remove);

// Enable / Disable at ORG scope
router.post("/:key/enable", requirePermission(Permission.FLAG_MANAGE), flagController.enable);
router.post("/:key/disable", requirePermission(Permission.FLAG_MANAGE), flagController.disable);

// Enable / Disable at USER scope (override)
router.put(
  "/:key/users/:userId",
  requirePermission(Permission.FLAG_MANAGE),
  validateBody(setOverrideSchema),
  flagController.setUserOverride
);
router.delete("/:key/users/:userId", requirePermission(Permission.FLAG_MANAGE), flagController.clearUserOverride);

export default router;
