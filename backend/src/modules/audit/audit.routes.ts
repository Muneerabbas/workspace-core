import { Router } from "express";
import { RoleName } from "@prisma/client";

import * as auditController from "./audit.controller";
import { authenticate } from "../../middlewares/auth.middleware";
import { requireOrgRole } from "../../middlewares/rbac";

/**
 * audit.routes.ts — the audit viewer (read-only). Mounted at
 * /organizations/:orgId/audit-logs. Gated to OWNER/ADMIN and REVIEWER — the
 * Reviewer/Approver role has access to the unified audit trail per the spec.
 * There is no write route: audit rows are only ever created by the auditWriter
 * middleware.
 */
const { OWNER, ADMIN, REVIEWER } = RoleName;

const router = Router({ mergeParams: true });

router.get("/", authenticate, requireOrgRole(OWNER, ADMIN, REVIEWER), auditController.list);

export default router;
