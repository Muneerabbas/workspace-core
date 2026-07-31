"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/auth-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { Button, Card, Input, Label, Spinner } from "@/components/ui";
import { PendingInvitations } from "@/components/pending-invitations";
import { useMyInvitations } from "@/features/organizations/api";

/**
 * Member home — where a user with no active workspace lands. Being a member of
 * an org is OPTIONAL: this page leads with any invitations to accept, and offers
 * creating your own org as a clearly-secondary choice. Nobody is forced to
 * create an org just to have an account.
 */
export default function OnboardingPage() {
  const { status, user, refreshUser } = useAuth();
  const router = useRouter();
  const invitations = useMyInvitations();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (status === "guest") router.replace("/login");
  }, [status, router]);

  if (status !== "authenticated") {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  const hasOrgs = (user?.memberships.length ?? 0) > 0;
  const hasInvites = (invitations.data?.length ?? 0) > 0;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/organizations", { method: "POST", body: { name } });
      await refreshUser(); // repopulate memberships + set active org
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create organization");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        {!hasOrgs && (
          <div className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight">
              Welcome{user?.name ? `, ${user.name}` : ""}
            </h1>
            <p className="mt-1 text-sm text-muted">
              Accept an invitation to join a team — or create your own organization.
            </p>
          </div>
        )}

        <PendingInvitations onAccepted={() => router.replace("/dashboard")} />

        {!hasOrgs && !invitations.isLoading && !hasInvites && (
          <Card>
            <p className="text-center text-sm text-muted">
              No pending invitations yet. When someone invites you, it&apos;ll show up here.
            </p>
          </Card>
        )}

        <Card>
          <h2 className="mb-1 text-lg font-semibold">
            {hasOrgs ? "Create another organization" : "Start your own organization"}
          </h2>
          <p className="mb-4 text-sm text-muted">
            {hasOrgs
              ? "You'll be the Owner of this new workspace."
              : "Optional — you'll be the Owner. You can also just wait to be invited."}
          </p>
          <form onSubmit={onSubmit} className="space-y-3">
            <div>
              <Label>Organization name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Acme Inc"
                minLength={2}
                required
              />
            </div>
            {error && (
              <p className="rounded-md bg-danger-wash px-3 py-2 text-[13px] text-danger">{error}</p>
            )}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Creating…" : "Create organization"}
            </Button>
          </form>
          {hasOrgs && (
            <p className="mt-4 text-center text-sm text-muted">
              <Link href="/dashboard" className="font-medium text-accent-text hover:underline">
                Back to dashboard
              </Link>
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
