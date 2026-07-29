import * as auditRepository from "./audit.repository";
import type { AuditLogFilters, AuditLogListResult } from "./audit.types";

/**
 * audit.service.ts — read side of the audit trail (the viewer). The write side
 * is the auditWriter middleware; there is intentionally no "write" here to keep
 * the append-only path in exactly one place.
 */
export async function listLogs(
  organizationId: string,
  filters: AuditLogFilters
): Promise<AuditLogListResult> {
  const { items, total } = await auditRepository.listLogs(organizationId, filters);
  return {
    items: items.map((row) => ({
      id: row.id,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      actor: { id: row.actorUserId, email: row.actorEmail },
      organizationId: row.organizationId,
      metadata: row.metadata,
      ipAddress: row.ipAddress,
      createdAt: row.createdAt,
    })),
    page: filters.page,
    limit: filters.limit,
    total,
  };
}
