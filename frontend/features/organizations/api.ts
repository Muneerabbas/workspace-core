"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { InvitePreview, OrgDirectoryEntry, RoleName } from "@/types/api";

export interface Member {
  userId: string;
  name: string;
  email: string;
  role: RoleName;
  joinedAt: string;
}

export interface IncomingInvitation {
  id: string;
  organizationId: string;
  organizationName: string;
  role: RoleName;
  invitedByName: string;
  expiresAt: string;
}

export function useMembers(orgId: string) {
  return useQuery({
    queryKey: ["members", orgId],
    queryFn: () => apiFetch<{ members: Member[] }>(`/organizations/${orgId}/members`),
    enabled: !!orgId,
    select: (d) => d.members,
  });
}

/** Directory of all orgs — the share-target picker. */
export function useOrgDirectory() {
  return useQuery({
    queryKey: ["org-directory"],
    queryFn: () =>
      apiFetch<{ organizations: OrgDirectoryEntry[] }>("/organizations/directory"),
    select: (d) => d.organizations,
  });
}

/** Pending invitations addressed to the signed-in user, across every org. */
export function useMyInvitations() {
  return useQuery({
    queryKey: ["my-invitations"],
    queryFn: () =>
      apiFetch<{ invitations: IncomingInvitation[] }>("/organizations/invitations/mine"),
    select: (d) => d.invitations,
  });
}

/** Public preview of an invite link (no auth) — powers the /invite/[token] page. */
export function useInvitePreview(token: string) {
  return useQuery({
    queryKey: ["invite-preview", token],
    queryFn: () =>
      apiFetch<{ invite: InvitePreview }>(`/organizations/invites/${token}`, { auth: false }),
    enabled: !!token,
    retry: false,
    select: (d) => d.invite,
  });
}

/** Accept an invite by its token (used by the invite-link flow after auth). */
export function useAcceptInviteByToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (token: string) =>
      apiFetch<{ organizationId: string; role: RoleName }>(
        `/organizations/invites/${token}/accept`,
        { method: "POST", body: {} }
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-invitations"] });
      qc.invalidateQueries({ queryKey: ["me"] });
    },
  });
}

/** Accept one of those invitations in-app (by id — no token needed). */
export function useAcceptInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) =>
      apiFetch(`/organizations/invitations/${invitationId}/accept`, { method: "POST" }),
    onSuccess: () => {
      // The accept mints a new membership, so refresh both the invite list and
      // the user's org list (drives the org switcher).
      qc.invalidateQueries({ queryKey: ["my-invitations"] });
      qc.invalidateQueries({ queryKey: ["me"] });
    },
  });
}

export function useCreateOrganization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      apiFetch<{ organization: { id: string } }>("/organizations", {
        method: "POST",
        body: { name },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["me"] }),
  });
}

export function useInviteMember(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; role: RoleName }) =>
      apiFetch<{ invitation: { token: string } }>(`/organizations/${orgId}/invitations`, {
        method: "POST",
        body: input,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["members", orgId] }),
  });
}

export function useChangeRole(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { userId: string; role: RoleName }) =>
      apiFetch(`/organizations/${orgId}/members/${input.userId}`, {
        method: "PATCH",
        body: { role: input.role },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["members", orgId] }),
  });
}

export function useRemoveMember(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      apiFetch(`/organizations/${orgId}/members/${userId}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["members", orgId] }),
  });
}
