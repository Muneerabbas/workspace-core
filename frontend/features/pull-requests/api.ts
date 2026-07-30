"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { Paginated, PullRequest } from "@/types/api";

export function usePullRequests(orgId: string) {
  return useQuery({
    queryKey: ["pull-requests", orgId],
    queryFn: () => apiFetch<Paginated<PullRequest>>(`/organizations/${orgId}/pull-requests`),
    enabled: !!orgId,
  });
}

export function useCreatePr(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { title: string; description?: string; requiredApprovals?: number }) =>
      apiFetch<{ pullRequest: PullRequest }>(`/organizations/${orgId}/pull-requests`, {
        method: "POST",
        body: input,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pull-requests", orgId] }),
  });
}

export function useAssignReviewers(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { prId: string; reviewerIds: string[] }) =>
      apiFetch(`/organizations/${orgId}/pull-requests/${input.prId}/reviewers`, {
        method: "POST",
        body: { reviewerIds: input.reviewerIds },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pull-requests", orgId] }),
  });
}

function useReviewAction(orgId: string, action: "approve" | "reject" | "merge") {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (prId: string) =>
      apiFetch(`/organizations/${orgId}/pull-requests/${prId}/${action}`, {
        method: "POST",
        body: {},
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pull-requests", orgId] }),
  });
}

export const useApprovePr = (orgId: string) => useReviewAction(orgId, "approve");
export const useRejectPr = (orgId: string) => useReviewAction(orgId, "reject");
export const useMergePr = (orgId: string) => useReviewAction(orgId, "merge");
