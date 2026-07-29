import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import type { AuditLogFilters } from "./audit.types";

/**
 * audit.repository.ts — data access for the audit trail. Writes are INSERT-only
 * (createMany); there is intentionally no update or delete function, mirroring
 * the append-only guarantee that is also enforced at the DB permission level.
 */

export function createLogs(rows: Prisma.AuditLogCreateManyInput[]) {
  return prisma.auditLog.createMany({ data: rows });
}

export async function listLogs(organizationId: string, filters: AuditLogFilters) {
  const where: Prisma.AuditLogWhereInput = {
    organizationId,
    action: filters.action,
    entityType: filters.entityType,
    actorUserId: filters.actorUserId,
    createdAt:
      filters.from || filters.to
        ? { gte: filters.from, lte: filters.to }
        : undefined,
  };

  const [items, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return { items, total };
}
