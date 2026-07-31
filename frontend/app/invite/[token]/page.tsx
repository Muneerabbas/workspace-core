"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/providers/auth-context";
import { useInvitePreview, useAcceptInviteByToken } from "@/features/organizations/api";
import { Button, Card, Input, Label, Spinner } from "@/components/ui";
import { RoleBadge } from "@/components/ui/badges";
import { Logo } from "@/components/ui/icons";
import { ApiError } from "@/lib/api-client";

/**
 * /invite/[token] — the invite-link landing page (public).
 *
 * A person who receives an invite link may not have an account yet. This page
 * previews the invite (org + role), then:
 *   • guest → register (email locked to the invite) or sign in, and the org is
 *     joined automatically on the way in;
 *   • signed in as the invited email → one-click Accept;
 *   • signed in as someone else → prompt to switch accounts.
 */
export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const { status, user, register, login, logout, refreshUser, setActiveOrgId } = useAuth();
  const preview = useInvitePreview(token);
  const acceptByToken = useAcceptInviteByToken();

  const [mode, setMode] = useState<"register" | "signin">("register");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const invite = preview.data;

  /** Join the org, refresh identity, and land in the new org's dashboard. */
  async function acceptAndEnter() {
    const res = await acceptByToken.mutateAsync(token);
    await refreshUser();
    setActiveOrgId(res.organizationId);
    router.replace("/dashboard");
  }

  async function onAccept() {
    setError(null);
    setBusy(true);
    try {
      await acceptAndEnter();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not accept the invitation");
      setBusy(false);
    }
  }

  async function onGuestSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!invite) return;
    setError(null);
    setBusy(true);
    try {
      if (mode === "register") {
        await register(name, invite.email, password); // email is fixed by the invite
      } else {
        await login(invite.email, password);
      }
      await acceptAndEnter();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Something went wrong";
      // A guest trying to register with an email that already exists → nudge to sign in.
      if (mode === "register" && err instanceof ApiError && err.status === 409) {
        setMode("signin");
        setError("You already have an account with this email — sign in to accept.");
      } else {
        setError(msg);
      }
      setBusy(false);
    }
  }

  // ---- Framing ----
  const shell = (children: React.ReactNode) => (
    <div className="flex min-h-full flex-1 items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo className="h-11 w-11" />
        </div>
        <Card>{children}</Card>
      </div>
    </div>
  );

  if (status === "loading" || preview.isLoading) {
    return shell(
      <div className="flex justify-center py-6">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }

  if (preview.isError || !invite) {
    return shell(
      <div className="space-y-3 text-center">
        <h1 className="text-lg font-semibold">Invitation not found</h1>
        <p className="text-sm text-muted">This invite link is invalid or has already been used.</p>
        <Button className="w-full" onClick={() => router.replace("/login")}>Go to sign in</Button>
      </div>
    );
  }

  if (invite.expired || invite.status !== "PENDING") {
    return shell(
      <div className="space-y-3 text-center">
        <h1 className="text-lg font-semibold">This invitation is no longer valid</h1>
        <p className="text-sm text-muted">
          {invite.expired ? "The invitation has expired." : `The invitation was already ${invite.status.toLowerCase()}.`}
        </p>
        <Button className="w-full" onClick={() => router.replace("/login")}>Go to sign in</Button>
      </div>
    );
  }

  // Valid, pending invite.
  const header = (
    <div className="mb-4 text-center">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">You&apos;re invited to join</p>
      <h1 className="mt-1 text-xl font-semibold">{invite.organizationName}</h1>
      <p className="mt-1 text-sm text-muted">
        as <RoleBadge role={invite.role} /> · for <span className="text-fg">{invite.email}</span>
      </p>
    </div>
  );

  // Signed in already.
  if (status === "authenticated") {
    const matches = user?.email === invite.email;
    return shell(
      <>
        {header}
        {matches ? (
          <>
            <Button className="w-full" onClick={onAccept} disabled={busy}>
              {busy ? "Joining…" : "Accept invitation"}
            </Button>
            {error && <p className="mt-3 text-sm text-danger">{error}</p>}
          </>
        ) : (
          <div className="space-y-3">
            <p className="rounded-md bg-warning-wash px-3 py-2 text-[13px] text-warning">
              You&apos;re signed in as <span className="font-medium">{user?.email}</span>, but this invite is for{" "}
              <span className="font-medium">{invite.email}</span>.
            </p>
            <Button
              variant="secondary"
              className="w-full"
              onClick={async () => { await logout(); }}
            >
              Sign out to switch accounts
            </Button>
          </div>
        )}
      </>
    );
  }

  // Guest: register or sign in (email is fixed to the invite).
  return shell(
    <>
      {header}
      <form onSubmit={onGuestSubmit} className="space-y-3">
        {mode === "register" && (
          <div>
            <Label>Your name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jordan Lee" required autoFocus />
          </div>
        )}
        <div>
          <Label>Email</Label>
          <Input type="email" value={invite.email} disabled readOnly />
        </div>
        <div>
          <Label>Password</Label>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
            minLength={mode === "register" ? 8 : undefined}
            required
          />
        </div>
        {error && <p className="rounded-md bg-danger-wash px-3 py-2 text-[13px] text-danger">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy
            ? "Joining…"
            : mode === "register"
            ? `Create account & join`
            : `Sign in & join`}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        {mode === "register" ? "Already have an account?" : "Need an account?"}{" "}
        <button
          type="button"
          className="font-medium text-accent-text hover:underline"
          onClick={() => { setMode(mode === "register" ? "signin" : "register"); setError(null); }}
        >
          {mode === "register" ? "Sign in" : "Register"}
        </button>
      </p>
    </>
  );
}
