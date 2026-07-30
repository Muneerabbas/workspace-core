"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { FeatureFlag } from "@/types/api";

export function useFeatureFlags(orgId: string) {
  return useQuery({
    queryKey: ["feature-flags", orgId],
    queryFn: () => apiFetch<{ flags: FeatureFlag[] }>(`/organizations/${orgId}/feature-flags`),
    enabled: !!orgId,
    select: (d) => d.flags,
  });
}

export function useCreateFlag(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { key: string; description?: string; enabled?: boolean }) =>
      apiFetch(`/organizations/${orgId}/feature-flags`, { method: "POST", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["feature-flags", orgId] }),
  });
}

export function useToggleFlag(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { key: string; enabled: boolean }) =>
      apiFetch(`/organizations/${orgId}/feature-flags/${input.key}/${input.enabled ? "enable" : "disable"}`, {
        method: "POST",
        body: {},
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["feature-flags", orgId] }),
  });
}

export function useDeleteFlag(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (key: string) =>
      apiFetch(`/organizations/${orgId}/feature-flags/${key}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["feature-flags", orgId] }),
  });
}
