/**
 * digest.types.ts — shared shapes for the digest module. Types only.
 */

/** The raw, structured facts gathered for one user in one org. This is the
 *  INPUT to the (mock) summarization engine. */
export interface DigestData {
  organizationName: string;
  periodHours: number;
  assignedTickets: {
    total: number;
    highPriority: number;
    stale: number; // not updated in a while
    examples: string[]; // a few ticket titles
  };
  authoredPrs: {
    total: number; // open (non-merged) PRs the user authored
  };
  reviewQueue: {
    total: number; // PRs awaiting this user's review
    oldestIdleDays: number | null; // idle age of the oldest one
  };
  newComments: number; // new comments on the user's items in the window
}

/** OUTPUT of the summarization engine. */
export interface DigestSummary {
  summary: string;
  stats: Record<string, unknown>;
}

export interface DigestDto {
  id: string;
  organizationId: string;
  summary: string;
  stats: unknown;
  periodStart: Date;
  periodEnd: Date;
  read: boolean;
  createdAt: Date;
}
