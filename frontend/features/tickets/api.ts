"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { Comment, Paginated, Ticket, TicketPriority, TicketStatus } from "@/types/api";

export interface TicketFilters {
  status?: TicketStatus;
  priority?: TicketPriority;
}

export function useTickets(orgId: string, filters: TicketFilters) {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.priority) params.set("priority", filters.priority);
  const qs = params.toString();

  return useQuery({
    queryKey: ["tickets", orgId, filters],
    queryFn: () =>
      apiFetch<Paginated<Ticket>>(`/organizations/${orgId}/tickets${qs ? `?${qs}` : ""}`),
    enabled: !!orgId,
  });
}

export function useCreateTicket(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      title: string;
      description?: string;
      priority?: TicketPriority;
      labels?: string[];
    }) => apiFetch<{ ticket: Ticket }>(`/organizations/${orgId}/tickets`, { method: "POST", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tickets", orgId] }),
  });
}

export function useChangeTicketStatus(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { ticketId: string; status: TicketStatus }) =>
      apiFetch(`/organizations/${orgId}/tickets/${input.ticketId}/status`, {
        method: "PATCH",
        body: { status: input.status },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tickets", orgId] }),
  });
}

export function useDeleteTicket(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ticketId: string) =>
      apiFetch(`/organizations/${orgId}/tickets/${ticketId}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tickets", orgId] }),
  });
}

export function useTicketComments(orgId: string, ticketId: string | null) {
  return useQuery({
    queryKey: ["ticket-comments", orgId, ticketId],
    queryFn: () =>
      apiFetch<{ comments: Comment[] }>(`/organizations/${orgId}/tickets/${ticketId}/comments`),
    enabled: !!orgId && !!ticketId,
    select: (d) => d.comments,
  });
}

export function useAddComment(orgId: string, ticketId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      apiFetch(`/organizations/${orgId}/tickets/${ticketId}/comments`, {
        method: "POST",
        body: { body },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ticket-comments", orgId, ticketId] });
      qc.invalidateQueries({ queryKey: ["tickets", orgId] });
    },
  });
}
