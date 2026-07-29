import { env } from "../config/env";
import { runDigestJob } from "./digest.job";

/**
 * scheduler.ts — the cron / background-job runner.
 *
 * A lightweight interval scheduler (no external dependency) that fires the
 * digest job every DIGEST_INTERVAL_MINUTES. It is started from server.ts (NOT
 * app.ts), so importing the app in tests never launches background work.
 *
 * In production you'd swap this for a real scheduler — node-cron for cron
 * expressions, or BullMQ / an external cron hitting an endpoint for
 * multi-instance safety (so N app replicas don't each run the job). Because the
 * job body lives in digest.job.ts, that swap touches only this file.
 */
let timer: NodeJS.Timeout | null = null;

export function startDigestScheduler(): void {
  if (!env.DIGEST_ENABLED) {
    console.log("[digest] scheduler disabled (DIGEST_ENABLED=false)");
    return;
  }
  if (timer) return; // already started

  const intervalMs = env.DIGEST_INTERVAL_MINUTES * 60 * 1000;
  timer = setInterval(() => {
    void runDigestJob();
  }, intervalMs);

  console.log(`[digest] scheduler started — every ${env.DIGEST_INTERVAL_MINUTES} min`);
}

export function stopDigestScheduler(): void {
  if (timer) clearInterval(timer);
  timer = null;
}
