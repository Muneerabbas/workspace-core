import type { RequestHandler } from "express";
import type { Prisma } from "@prisma/client";

import * as auditRepository from "../modules/audit/audit.repository";

/**
 * auditWriter — the single place audit rows are persisted.
 *
 * Registered once, globally. It initializes the per-request event buffer and,
 * when the response FINISHES successfully (status < 400), enriches every queued
 * event with the actor (from req.auth), client IP, and timestamp, then writes
 * them append-only in one batch.
 *
 * Design points:
 *  • Only successful responses are logged — a request that 4xx/5xx'd didn't
 *    change state, so it produces no audit row (login stays a success-only event).
 *  • Writing happens AFTER the response is sent, so audit never adds latency to
 *    the user's request, and a failed audit write can never turn a successful
 *    action into an error. The trade-off (non-transactional) is discussed in the
 *    module notes.
 *  • organizationId defaults from req.membership so tenant-scoped handlers don't
 *    have to repeat it; identity-level events pass organizationId: null.
 */
export const auditWriter: RequestHandler = (req, res, next) => {
  req.auditEvents = [];

  res.on("finish", () => {
    if (res.statusCode >= 400) return;
    const events = req.auditEvents ?? [];
    if (events.length === 0) return;

    const rows: Prisma.AuditLogCreateManyInput[] = events.map((e) => ({
      organizationId:
        e.organizationId !== undefined ? e.organizationId : req.membership?.organizationId ?? null,
      actorUserId: e.actorUserId !== undefined ? e.actorUserId : req.auth?.userId ?? null,
      actorEmail: e.actorEmail ?? req.auth?.email ?? "system",
      action: e.action,
      entityType: e.entityType,
      entityId: e.entityId,
      metadata: (e.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      ipAddress: req.ip ?? null,
    }));

    // Fire-and-forget: audit failures are logged, never surfaced to the user.
    auditRepository.createLogs(rows).catch((err) => {
      console.error("Failed to write audit log:", err);
    });
  });

  next();
};
