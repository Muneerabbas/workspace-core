import type { Request, Response } from "express";

import * as flagService from "./flag.service";
import { record } from "../audit/audit.recorder";
import { AuditAction, EntityType } from "../audit/audit.constants";

/**
 * flag.controller.ts — HTTP adapter for feature flags. Mutations are audited
 * with the FEATURE_FLAG_UPDATED action (activating the 7th tracked event).
 */

function param(req: Request, name: string): string {
  return String(req.params[name]);
}

function auditFlag(req: Request, key: string, change: Record<string, unknown>) {
  record(req, {
    action: AuditAction.FEATURE_FLAG_UPDATED,
    entityType: EntityType.FEATURE_FLAG,
    entityId: key,
    metadata: change,
  });
}

// POST /organizations/:orgId/feature-flags
export async function create(req: Request, res: Response) {
  const flag = await flagService.createFlag(param(req, "orgId"), req.body);
  auditFlag(req, flag.key, { event: "created", enabled: flag.enabled });
  res.status(201).json({ success: true, data: { flag } });
}

// GET /organizations/:orgId/feature-flags
export async function list(req: Request, res: Response) {
  const flags = await flagService.listFlags(param(req, "orgId"));
  res.status(200).json({ success: true, data: { flags } });
}

// GET /organizations/:orgId/feature-flags/resolved  (calling user's effective flags)
export async function resolved(req: Request, res: Response) {
  const flags = await flagService.resolveForUser(param(req, "orgId"), req.membership!.userId);
  res.status(200).json({ success: true, data: { flags } });
}

// GET /organizations/:orgId/feature-flags/:key
export async function getOne(req: Request, res: Response) {
  const flag = await flagService.getFlag(param(req, "orgId"), param(req, "key"));
  res.status(200).json({ success: true, data: { flag } });
}

// GET /organizations/:orgId/feature-flags/:key/evaluate  (for the calling user)
export async function evaluate(req: Request, res: Response) {
  const flag = await flagService.evaluateForUser(
    param(req, "orgId"),
    req.membership!.userId,
    param(req, "key")
  );
  res.status(200).json({ success: true, data: { flag } });
}

// PATCH /organizations/:orgId/feature-flags/:key
export async function update(req: Request, res: Response) {
  const flag = await flagService.updateFlag(param(req, "orgId"), param(req, "key"), req.body);
  auditFlag(req, flag.key, { event: "updated", changes: req.body });
  res.status(200).json({ success: true, data: { flag } });
}

// POST /organizations/:orgId/feature-flags/:key/enable   (org scope)
export async function enable(req: Request, res: Response) {
  const flag = await flagService.setOrgEnabled(param(req, "orgId"), param(req, "key"), true);
  auditFlag(req, flag.key, { event: "enabled", scope: "organization" });
  res.status(200).json({ success: true, data: { flag } });
}

// POST /organizations/:orgId/feature-flags/:key/disable  (org scope)
export async function disable(req: Request, res: Response) {
  const flag = await flagService.setOrgEnabled(param(req, "orgId"), param(req, "key"), false);
  auditFlag(req, flag.key, { event: "disabled", scope: "organization" });
  res.status(200).json({ success: true, data: { flag } });
}

// PUT /organizations/:orgId/feature-flags/:key/users/:userId   (user scope)
export async function setUserOverride(req: Request, res: Response) {
  const override = await flagService.setUserOverride(
    param(req, "orgId"),
    param(req, "key"),
    param(req, "userId"),
    req.body.enabled
  );
  auditFlag(req, param(req, "key"), {
    event: "user_override_set",
    scope: "user",
    targetUserId: override.userId,
    enabled: override.enabled,
  });
  res.status(200).json({ success: true, data: { override } });
}

// DELETE /organizations/:orgId/feature-flags/:key/users/:userId
export async function clearUserOverride(req: Request, res: Response) {
  await flagService.clearUserOverride(param(req, "orgId"), param(req, "key"), param(req, "userId"));
  auditFlag(req, param(req, "key"), {
    event: "user_override_cleared",
    scope: "user",
    targetUserId: param(req, "userId"),
  });
  res.status(200).json({ success: true, message: "Override cleared" });
}

// DELETE /organizations/:orgId/feature-flags/:key
export async function remove(req: Request, res: Response) {
  await flagService.deleteFlag(param(req, "orgId"), param(req, "key"));
  auditFlag(req, param(req, "key"), { event: "deleted" });
  res.status(200).json({ success: true, message: "Feature flag deleted" });
}
