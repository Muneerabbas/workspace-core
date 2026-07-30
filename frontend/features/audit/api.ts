"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { AuditLog, Paginated } from "@/types/api";

export interface AuditFilters {
  action?: string;
  entityType?: string;
  page?: number;
}

export function useAuditLogs(orgId: string, filters: AuditFilters) {
  const params = new URLSearchParams();
  if (filters.action) params.set("action", filters.action);
  if (filters.entityType) params.set("entityType", filters.entityType);
  if (filters.page) params.set("page", String(filters.page));
  const qs = params.toString();

  return useQuery({
    queryKey: ["audit-logs", orgId, filters],
    queryFn: () =>
      apiFetch<Paginated<AuditLog>>(`/organizations/${orgId}/audit-logs${qs ? `?${qs}` : ""}`),
    enabled: !!orgId,
  });
}
