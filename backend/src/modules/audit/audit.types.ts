import type { AuditActionValue, EntityTypeValue } from "./audit.constants";

/**
 * audit.types.ts — shared shapes for the audit module. Types only.
 */

/**
 * What a handler declares. The writer middleware fills in the rest (actor from
 * req.auth, ip, timestamp). `organizationId` may be omitted — the writer
 * defaults it from req.membership; pass `null` explicitly for identity-level
 * events (login) that belong to no org.
 */
export interface AuditEventInput {
  action: AuditActionValue;
  entityType: EntityTypeValue;
  entityId: string;
  organizationId?: string | null;
  actorUserId?: string | null;
  actorEmail?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AuditLogFilters {
  action?: string;
  entityType?: string;
  actorUserId?: string;
  from?: Date;
  to?: Date;
  page: number;
  limit: number;
}

export interface AuditLogDto {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actor: { id: string | null; email: string };
  organizationId: string | null;
  metadata: unknown;
  ipAddress: string | null;
  createdAt: Date;
}

export interface AuditLogListResult {
  items: AuditLogDto[];
  page: number;
  limit: number;
  total: number;
}
