import type { Request, Response } from "express";

import * as auditService from "./audit.service";
import { listAuditQuerySchema } from "./audit.validation";

/**
 * audit.controller.ts — read-only HTTP adapter for the audit viewer.
 */

// GET /organizations/:orgId/audit-logs
export async function list(req: Request, res: Response) {
  const filters = listAuditQuerySchema.parse(req.query);
  const result = await auditService.listLogs(String(req.params.orgId), filters);
  res.status(200).json({ success: true, data: result });
}
