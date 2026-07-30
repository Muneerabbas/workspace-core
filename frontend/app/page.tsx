"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/auth-context";
import { Spinner } from "@/components/ui";

/** Entry point: route to the dashboard or the login screen once auth resolves. */
export default function Home() {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") router.replace("/dashboard");
    else if (status === "guest") router.replace("/login");
  }, [status, router]);

  return (
    <div className="flex flex-1 items-center justify-center">
      <Spinner className="h-8 w-8" />
    </div>
  );
}
