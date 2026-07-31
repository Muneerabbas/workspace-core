"use client";

import { useState } from "react";
import { useAuth, useActiveOrg } from "@/providers/auth-context";
import { useMembers, useInviteMember, useChangeRole, useRemoveMember } from "@/features/organizations/api";
import { Button, Card, Input, Label, Modal, Select, Spinner, EmptyState } from "@/components/ui";
import { RoleBadge } from "@/components/ui/badges";
import { PendingInvitations } from "@/components/pending-invitations";
import { ApiError } from "@/lib/api-client";
import type { RoleName } from "@/types/api";

const ASSIGNABLE: RoleName[] = ["ADMIN", "REVIEWER", "DEVELOPER", "VIEWER"];

export default function DashboardPage() {
  const { user } = useAuth();
  const orgId = useActiveOrg();
  const members = useMembers(orgId);
  const invite = useInviteMember(orgId);
  const changeRole = useChangeRole(orgId);
  const removeMember = useRemoveMember(orgId);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<RoleName>("DEVELOPER");
  const [error, setError] = useState<string | null>(null);
  const [inviteToken, setInviteToken] = useState<string | null>(null);

  const activeOrg = user?.memberships.find((m) => m.organizationId === orgId);

  async function submitInvite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await invite.mutateAsync({ email, role });
      setInviteToken(res.invitation.token);
      setEmail("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Invite failed");
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{activeOrg?.organizationName ?? "Dashboard"}</h1>
        <p className="text-sm text-muted">
          Your role here: <RoleBadge role={activeOrg?.role ?? "VIEWER"} />
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs text-muted">Members</p>
          <p className="text-2xl font-semibold tracking-tight">{members.data?.length ?? "—"}</p>
        </Card>
        <Card>
          <p className="text-xs text-muted">Your organizations</p>
          <p className="text-2xl font-semibold tracking-tight">{user?.memberships.length ?? 0}</p>
        </Card>
        <Card>
          <p className="text-xs text-muted">Platform admin</p>
          <p className="text-2xl font-semibold tracking-tight">{user?.isPlatformAdmin ? "Yes" : "No"}</p>
        </Card>
      </div>

      <PendingInvitations />

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">Members</h2>
          <Button size="sm" onClick={() => { setInviteOpen(true); setInviteToken(null); }}>
            Invite member
          </Button>
        </div>

        {members.isLoading ? (
          <div className="flex justify-center py-8"><Spinner /></div>
        ) : members.data?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="py-2">Name</th>
                  <th className="py-2">Email</th>
                  <th className="py-2">Role</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {members.data.map((m) => (
                  <tr key={m.userId} className="border-t border-line">
                    <td className="py-2 font-medium">{m.name}</td>
                    <td className="py-2 text-muted">{m.email}</td>
                    <td className="py-2">
                      {m.role === "OWNER" ? (
                        <RoleBadge role={m.role} />
                      ) : (
                        <Select
                          value={m.role}
                          onChange={(e) =>
                            changeRole.mutate({ userId: m.userId, role: e.target.value as RoleName })
                          }
                        >
                          {ASSIGNABLE.map((r) => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </Select>
                      )}
                    </td>
                    <td className="py-2 text-right">
                      {m.role !== "OWNER" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => removeMember.mutate(m.userId)}
                        >
                          Remove
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No members yet" />
        )}
      </Card>

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite a member">
        {inviteToken ? (
          <div className="space-y-3">
            <p className="text-sm text-muted">
              Invite created. Share this link — they can sign up (or sign in) and join through it:
            </p>
            <code className="block break-all rounded-lg border border-line bg-surface-2 p-2.5 font-mono text-xs text-fg">
              {typeof window !== "undefined" ? `${window.location.origin}/invite/${inviteToken}` : `/invite/${inviteToken}`}
            </code>
            <Button
              variant="secondary"
              className="w-full"
              onClick={() =>
                navigator.clipboard?.writeText(`${window.location.origin}/invite/${inviteToken}`)
              }
            >
              Copy link
            </Button>
            <Button onClick={() => setInviteOpen(false)} className="w-full">Done</Button>
          </div>
        ) : (
          <form onSubmit={submitInvite} className="space-y-3">
            <div>
              <Label>Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <p className="mt-1 text-xs text-muted">
                No account needed — you&apos;ll get a link they can use to sign up (or sign in) and join.
              </p>
            </div>
            <div>
              <Label>Role</Label>
              <Select value={role} onChange={(e) => setRole(e.target.value as RoleName)} className="w-full">
                {ASSIGNABLE.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </Select>
            </div>
            {error && <p className="text-sm text-danger">{error}</p>}
            <Button type="submit" className="w-full" disabled={invite.isPending}>
              {invite.isPending ? "Inviting…" : "Send invite"}
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
