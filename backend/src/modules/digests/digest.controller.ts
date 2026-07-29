import type { Request, Response } from "express";
import { z } from "zod";

import * as digestService from "./digest.service";
import { env } from "../../config/env";
import { UnauthorizedError } from "../../common/errors";

/**
 * digest.controller.ts — HTTP adapter for the notification bell + an on-demand
 * generate endpoint (handy for demos/tests; real delivery is the cron job).
 * All routes are scoped to the CALLING user (req.auth.userId) — a user only
 * ever sees their own digests.
 */

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

function userId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError();
  return req.auth.userId;
}

// GET /me/digests
export async function list(req: Request, res: Response) {
  const { page, limit } = listQuery.parse(req.query);
  const result = await digestService.listForUser(userId(req), page, limit);
  res.status(200).json({ success: true, data: result });
}

// GET /me/digests/unread-count
export async function unreadCount(req: Request, res: Response) {
  const count = await digestService.unreadCount(userId(req));
  res.status(200).json({ success: true, data: { unread: count } });
}

// GET /me/digests/:id
export async function getOne(req: Request, res: Response) {
  const digest = await digestService.getForUser(userId(req), String(req.params.id));
  res.status(200).json({ success: true, data: { digest } });
}

// POST /me/digests/:id/read
export async function markRead(req: Request, res: Response) {
  await digestService.markRead(userId(req), String(req.params.id));
  res.status(200).json({ success: true, message: "Marked as read" });
}

// POST /me/digests/generate  (on-demand; real delivery is the scheduled job)
export async function generate(req: Request, res: Response) {
  const digests = await digestService.generateForUser(userId(req), env.DIGEST_LOOKBACK_HOURS);
  res.status(201).json({ success: true, data: { digests } });
}
