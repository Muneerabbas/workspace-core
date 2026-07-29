import type { DigestData, DigestSummary } from "./digest.types";

/**
 * digest.summarizer.ts — the MOCK "AI".
 *
 * No external LLM. This is deterministic, template + heuristic natural-language
 * generation: it turns the structured DigestData into human-readable sentences,
 * choosing phrasing based on thresholds (priority, staleness, idle age) and
 * pluralizing correctly. It is intentionally isolated behind this one function
 * so that swapping in a real LLM later means changing ONLY this file — the
 * gather → summarize → deliver pipeline around it stays the same.
 */

function plural(n: number, singular: string, pluralForm = `${singular}s`): string {
  return `${n} ${n === 1 ? singular : pluralForm}`;
}

export function summarize(data: DigestData): DigestSummary {
  const lines: string[] = [];
  const { assignedTickets: t, authoredPrs: pr, reviewQueue: rq } = data;

  // Tickets assigned to the user.
  if (t.total > 0) {
    let sentence = `You have ${plural(t.total, "open ticket")} assigned to you`;
    const clauses: string[] = [];
    if (t.highPriority > 0) clauses.push(`${t.highPriority} high-priority`);
    if (t.stale > 0) clauses.push(`${plural(t.stale, "has", "have")} gone stale`);
    if (clauses.length) sentence += ` — ${clauses.join(", and ")}`;
    sentence += ".";
    if (t.examples.length) {
      sentence += ` For example: ${t.examples.map((e) => `“${e}”`).join(", ")}.`;
    }
    lines.push(sentence);
  }

  // PRs awaiting the user's review (the marquee example from the spec).
  if (rq.total > 0) {
    let sentence = `${plural(rq.total, "pull request")} ${rq.total === 1 ? "is" : "are"} waiting on your review`;
    if (rq.oldestIdleDays !== null && rq.oldestIdleDays > 0) {
      sentence += `; the oldest has been idle ${plural(rq.oldestIdleDays, "day")}`;
    }
    sentence += ".";
    lines.push(sentence);
  }

  // PRs the user authored.
  if (pr.total > 0) {
    lines.push(`${plural(pr.total, "of your pull requests is", "of your pull requests are")} still open.`);
  }

  // Comment activity.
  if (data.newComments > 0) {
    lines.push(
      `There ${data.newComments === 1 ? "was" : "were"} ${plural(data.newComments, "new comment")} on your items in the last ${data.periodHours} hours.`
    );
  }

  const body =
    lines.length > 0
      ? lines.join(" ")
      : "You're all caught up — nothing needs your attention right now. 🎉";

  const summary = `Daily digest for ${data.organizationName}. ${body}`;

  return {
    summary,
    stats: {
      assignedTickets: t.total,
      highPriorityTickets: t.highPriority,
      staleTickets: t.stale,
      authoredOpenPrs: pr.total,
      reviewsWaiting: rq.total,
      oldestReviewIdleDays: rq.oldestIdleDays,
      newComments: data.newComments,
    },
  };
}
