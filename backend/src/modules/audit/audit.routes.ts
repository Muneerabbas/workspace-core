import { Router } from "express";

import * as auditController from "./audit.controller";
import { authenticate } from "../../middlewares/auth.middleware";
import { requirePermission } from "../../middlewares/rbac";
import { Permission } from "../../authz/permissions";

/**
 * audit.routes.ts — the audit viewer (read-only). Mounted at
 * /organizations/:orgId/audit-logs. Requires AUDIT_READ, which the matrix
 * grants to OWNER, ADMIN, and REVIEWER (the Reviewer/Approver role has audit
 * access per the spec). There is no write route: audit rows are only ever
 * created by the auditWriter middleware.
 */
const router = Router({ mergeParams: true });

router.get("/", authenticate, requirePermission(Permission.AUDIT_READ), auditController.list);

export default router;
