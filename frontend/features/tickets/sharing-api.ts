"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { SharedTicket, TicketShare } from "@/types/api";

/**
 * sharing-api.ts — cross-org ticket sharing hooks. The owner org shares tickets
 * out; the partner org sees them read-only via useSharedWithMe.
 */

/** Tickets other orgs have shared INTO this org (read-only inbox). */
export function useSharedWithMe(orgId: string) {
  return useQuery({
    queryKey: ["shared-with-me", orgId],
    queryFn: () =>
      apiFetch<{ tickets: SharedTicket[] }>(`/organizations/${orgId}/sharing/shared-with-me`),
    enabled: !!orgId,
    select: (d) => d.tickets,
  });
}

/** Orgs a specific ticket is currently shared with (owner side). */
export function useTicketShares(orgId: string, ticketId: string | null) {
  return useQuery({
    queryKey: ["ticket-shares", orgId, ticketId],
    queryFn: () =>
      apiFetch<{ shares: TicketShare[] }>(
        `/organizations/${orgId}/sharing/tickets/${ticketId}`
      ),
    enabled: !!orgId && !!ticketId,
    select: (d) => d.shares,
  });
}

export function useShareTicket(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { ticketId: string; partnerOrgId: string }) =>
      apiFetch<{ share: TicketShare }>(
        `/organizations/${orgId}/sharing/tickets/${input.ticketId}`,
        { method: "POST", body: { partnerOrgId: input.partnerOrgId } }
      ),
    onSuccess: (_d, v) =>
      qc.invalidateQueries({ queryKey: ["ticket-shares", orgId, v.ticketId] }),
  });
}

export function useRevokeShare(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { shareId: string; ticketId: string }) =>
      apiFetch(`/organizations/${orgId}/sharing/shares/${input.shareId}`, { method: "DELETE" }),
    onSuccess: (_d, v) =>
      qc.invalidateQueries({ queryKey: ["ticket-shares", orgId, v.ticketId] }),
  });
}
