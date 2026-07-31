"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { FeatureFlag, ResolvedFlag } from "@/types/api";

/** Feature-flag keys the UI reacts to. Must match the backend's FlagKey. */
export const FLAG_KEYS = {
  CROSS_ORG_SHARING: "cross_org_sharing",
} as const;

/** All flags resolved to their effective value for the current user in this org. */
export function useResolvedFlags(orgId: string) {
  return useQuery({
    queryKey: ["resolved-flags", orgId],
    queryFn: () =>
      apiFetch<{ flags: ResolvedFlag[] }>(`/organizations/${orgId}/feature-flags/resolved`),
    enabled: !!orgId,
    select: (d) => d.flags,
  });
}

/** Convenience: is one flag ON for the current user? Defaults to false while
 *  loading or if the flag isn't defined — the safe/off state. */
export function useFlag(orgId: string, key: string): boolean {
  const flags = useResolvedFlags(orgId);
  return flags.data?.find((f) => f.key === key)?.enabled ?? false;
}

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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["feature-flags", orgId] });
      qc.invalidateQueries({ queryKey: ["resolved-flags", orgId] });
    },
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["feature-flags", orgId] });
      qc.invalidateQueries({ queryKey: ["resolved-flags", orgId] });
    },
  });
}

export function useDeleteFlag(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (key: string) =>
      apiFetch(`/organizations/${orgId}/feature-flags/${key}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["feature-flags", orgId] });
      qc.invalidateQueries({ queryKey: ["resolved-flags", orgId] });
    },
  });
}
