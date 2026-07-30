"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/auth-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { Button, Card, Input, Label, Spinner } from "@/components/ui";

/**
 * Onboarding — create an organization. A brand-new user has no memberships, so
 * every org-scoped page would be unusable; this is where they get their first
 * org (and where existing users can add another).
 */
export default function OnboardingPage() {
  const { status, user, refreshUser } = useAuth();
  const router = useRouter();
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
      <Card className="w-full max-w-md">
        <h1 className="mb-1 text-xl font-bold">
          {hasOrgs ? "Create another organization" : "Create your organization"}
        </h1>
        <p className="mb-5 text-sm text-muted">
          You&apos;ll be the <span className="font-medium text-fg">Owner</span>. This is your workspace for
          tickets, pull requests, and everything else.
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
              autoFocus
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
  );
}
