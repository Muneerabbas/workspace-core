"use client";

import { useState } from "react";
import { useAuth } from "@/providers/auth-context";
import { useMyInvitations, useAcceptInvitation } from "@/features/organizations/api";
import { Button, Card } from "@/components/ui";
import { RoleBadge } from "@/components/ui/badges";
import { ApiError } from "@/lib/api-client";

/**
 * PendingInvitations — the invitee's side of membership. Lists every pending
 * invitation addressed to the signed-in user's email, across all orgs, and lets
 * them accept in-app (no emailed token needed). Accepting mints the membership,
 * then switches the active org to the one just joined.
 *
 * Renders nothing when there are no invitations, so it can sit unconditionally
 * on the onboarding and dashboard pages.
 */
export function PendingInvitations({
  onAccepted,
}: {
  /** Called after a successful accept — e.g. to route into the joined org. */
  onAccepted?: (organizationId: string) => void;
}) {
  const { refreshUser, setActiveOrgId } = useAuth();
  const invitations = useMyInvitations();
  const accept = useAcceptInvitation();
  const [error, setError] = useState<string | null>(null);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  async function onAccept(id: string, organizationId: string) {
    setError(null);
    setAcceptingId(id);
    try {
      await accept.mutateAsync(id);
      await refreshUser(); // repopulate memberships
      setActiveOrgId(organizationId); // land in the org they just joined
      onAccepted?.(organizationId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not accept invitation");
    } finally {
      setAcceptingId(null);
    }
  }

  // Nothing to show: stay invisible rather than render an empty card.
  if (invitations.isLoading || !invitations.data?.length) return null;

  return (
    <Card>
      <div className="mb-1 flex items-center gap-2">
        <h2 className="font-semibold">Invitations</h2>
        <span className="rounded-full bg-accent-wash px-2 py-0.5 text-xs font-medium text-accent-text">
          {invitations.data.length}
        </span>
      </div>
      <p className="mb-4 text-sm text-muted">
        You&apos;ve been invited to join these organizations.
      </p>

      <ul className="space-y-2">
        {invitations.data.map((inv) => (
          <li
            key={inv.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{inv.organizationName}</p>
              <p className="text-xs text-muted">
                Invited by {inv.invitedByName} · <RoleBadge role={inv.role} />
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => onAccept(inv.id, inv.organizationId)}
              disabled={acceptingId !== null}
            >
              {acceptingId === inv.id ? "Accepting…" : "Accept"}
            </Button>
          </li>
        ))}
      </ul>

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Card>
  );
}
