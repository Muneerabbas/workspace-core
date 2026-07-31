import { Router } from "express";

import authRoutes from "../modules/auth/auth.routes";
import organizationRoutes from "../modules/organizations/organization.routes";
import ticketRoutes from "../modules/tickets/ticket.routes";
import sharingRoutes from "../modules/sharing/sharing.routes";
import prRoutes from "../modules/pull-requests/pr.routes";
import auditRoutes from "../modules/audit/audit.routes";
import flagRoutes from "../modules/feature-flags/flag.routes";
import digestRoutes from "../modules/digests/digest.routes";

/**
 * Top-level router: a switchboard that mounts each feature module under its
 * path prefix. It composes routers only — it holds no handlers of its own.
 */
const router = Router();

router.get("/health", (_req, res) => {
  res.json({ success: true, message: "ok" });
});

router.use("/auth", authRoutes);
router.use("/organizations", organizationRoutes);
router.use("/organizations/:orgId/tickets", ticketRoutes);
router.use("/organizations/:orgId/sharing", sharingRoutes);
router.use("/organizations/:orgId/pull-requests", prRoutes);
router.use("/organizations/:orgId/audit-logs", auditRoutes);
router.use("/organizations/:orgId/feature-flags", flagRoutes);
router.use("/me/digests", digestRoutes);

export default router;
