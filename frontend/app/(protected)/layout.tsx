"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/auth-context";
import { AppShell } from "@/components/layout/app-shell";
import { Spinner } from "@/components/ui";

/** Auth guard for every page under (protected): bounce guests to /login. */
export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuth();
  const router = useRouter();

  const noOrg = status === "authenticated" && (user?.memberships.length ?? 0) === 0;

  useEffect(() => {
    if (status === "guest") router.replace("/login");
    // A user with no organization can't use any org-scoped page — send them to
    // onboarding so requests never go out with an empty org id.
    else if (noOrg) router.replace("/onboarding");
  }, [status, noOrg, router]);

  if (status !== "authenticated" || noOrg) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}
