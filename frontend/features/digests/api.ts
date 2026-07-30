"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { Digest, Paginated } from "@/types/api";

export function useDigests() {
  return useQuery({
    queryKey: ["digests"],
    queryFn: () => apiFetch<Paginated<Digest>>("/me/digests"),
  });
}

export function useUnreadDigestCount() {
  return useQuery({
    queryKey: ["digests", "unread"],
    queryFn: () => apiFetch<{ unread: number }>("/me/digests/unread-count"),
    select: (d) => d.unread,
    refetchInterval: 60_000,
  });
}

export function useMarkDigestRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/me/digests/${id}/read`, { method: "POST", body: {} }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["digests"] }),
  });
}

export function useGenerateDigest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<{ digests: Digest[] }>("/me/digests/generate", { method: "POST", body: {} }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["digests"] }),
  });
}
