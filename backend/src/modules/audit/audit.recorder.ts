import type { Request } from "express";
import type { AuditEventInput } from "./audit.types";

/**
 * audit.recorder.ts — the one line handlers call to DECLARE an audit event.
 * It only queues the intent on the request; the actual (append-only) write is
 * done centrally by the auditWriter middleware once the response succeeds.
 *
 * Deliberately has no DB/prisma import, so controllers stay free of data-layer
 * dependencies.
 */
export function record(req: Request, event: AuditEventInput): void {
  (req.auditEvents ??= []).push(event);
}
