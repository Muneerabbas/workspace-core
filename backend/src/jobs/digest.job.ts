import * as digestService from "../modules/digests/digest.service";
import { env } from "../config/env";

/**
 * digest.job.ts — the background job body. Decoupled from HOW it's triggered
 * (scheduler, a manual admin call, a queue worker), so the trigger can change
 * without touching this. A simple in-process guard prevents overlapping runs.
 */
let running = false;

export async function runDigestJob(): Promise<void> {
  if (running) {
    console.log("[digest] previous run still in progress — skipping");
    return;
  }
  running = true;
  const startedAt = Date.now();
  try {
    const count = await digestService.generateAll(env.DIGEST_LOOKBACK_HOURS);
    console.log(`[digest] generated ${count} digest(s) in ${Date.now() - startedAt}ms`);
  } catch (err) {
    console.error("[digest] job failed:", err);
  } finally {
    running = false;
  }
}
