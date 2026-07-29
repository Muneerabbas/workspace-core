import { Router } from "express";

import * as digestController from "./digest.controller";
import { authenticate } from "../../middlewares/auth.middleware";

/**
 * digest.routes.ts — the notification bell. Mounted at /me/digests. These are
 * USER-scoped (not org-scoped), so they need only `authenticate`; every query
 * filters by the caller's own userId. No org RBAC applies — a user owns their
 * own digests.
 *
 * "/unread-count" is declared before "/:id" so it isn't captured by the param.
 */
const router = Router();
router.use(authenticate);

router.get("/", digestController.list);
router.get("/unread-count", digestController.unreadCount);
router.post("/generate", digestController.generate);
router.get("/:id", digestController.getOne);
router.post("/:id/read", digestController.markRead);

export default router;
