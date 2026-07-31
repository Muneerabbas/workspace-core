"use client";

import { useState } from "react";
import { Select } from "@/components/ui";
import { useOrgDirectory } from "@/features/organizations/api";
import { useShareTicket } from "@/features/tickets/sharing-api";
import { ApiError } from "@/lib/api-client";

/**
 * TicketShareControl — the per-ticket "share with another org" dropdown.
 *
 * This is the visible half of the feature-flag story: when `enabled` is false
 * (the cross_org_sharing flag resolves off), the dropdown renders but is
 * disabled, with a tooltip pointing at Feature Flags. Flip the flag on and it
 * becomes interactive — no reload needed.
 */
export function TicketShareControl({
  orgId,
  ticketId,
  enabled,
}: {
  orgId: string;
  ticketId: string;
  enabled: boolean;
}) {
  const directory = useOrgDirectory();
  const share = useShareTicket(orgId);
  const [msg, setMsg] = useState<string | null>(null);

  // Everyone except the owning org itself is a valid target.
  const targets = (directory.data ?? []).filter((o) => o.id !== orgId);

  async function onPick(partnerOrgId: string) {
    if (!partnerOrgId) return;
    setMsg(null);
    try {
      const { share: created } = await share.mutateAsync({ ticketId, partnerOrgId });
      setMsg(`Shared with ${created.partnerOrgName}`);
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : "Could not share");
    }
  }

  return (
    <div className="min-w-[9rem]">
      <Select
        value=""
        disabled={!enabled || share.isPending}
        title={enabled ? "Share this ticket with another organization" : "Enable cross-org sharing in Feature Flags"}
        onChange={(e) => onPick(e.target.value)}
      >
        <option value="">{share.isPending ? "Sharing…" : "Share with…"}</option>
        {targets.map((o) => (
          <option key={o.id} value={o.id}>{o.name}</option>
        ))}
      </Select>
      {msg && <p className="mt-1 text-[11px] text-muted">{msg}</p>}
    </div>
  );
}
