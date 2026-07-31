"use client";

import { Card } from "@/components/ui";
import { TicketStatusBadge, PriorityBadge } from "@/components/ui/badges";
import { useSharedWithMe } from "@/features/tickets/sharing-api";

/**
 * SharedWithMe — the partner-side inbox: tickets other organizations have shared
 * into this one, read-only. Renders nothing when the inbox is empty so it can
 * sit unconditionally on the tickets page.
 */
export function SharedWithMe({ orgId }: { orgId: string }) {
  const shared = useSharedWithMe(orgId);

  if (shared.isLoading || !shared.data?.length) return null;

  return (
    <Card>
      <div className="mb-1 flex items-center gap-2">
        <h2 className="font-semibold">Shared with your organization</h2>
        <span className="rounded-full bg-accent-wash px-2 py-0.5 text-xs font-medium text-accent-text">
          {shared.data.length}
        </span>
      </div>
      <p className="mb-4 text-sm text-muted">Read-only tickets other organizations shared with you.</p>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="py-2">Title</th>
              <th className="py-2">From</th>
              <th className="py-2">Priority</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {shared.data.map((s) => (
              <tr key={s.shareId} className="border-t border-line">
                <td className="py-2 font-medium">{s.ticket.title}</td>
                <td className="py-2 text-muted">{s.ownerOrgName}</td>
                <td className="py-2"><PriorityBadge priority={s.ticket.priority} /></td>
                <td className="py-2"><TicketStatusBadge status={s.ticket.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
