"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/providers/auth-context";
import { OrgSwitcher } from "./org-switcher";
import { NotificationBell } from "./notification-bell";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: "🏠" },
  { href: "/tickets", label: "Tickets", icon: "🎫" },
  { href: "/pull-requests", label: "Pull Requests", icon: "🔀" },
  { href: "/audit-logs", label: "Audit Logs", icon: "📜" },
  { href: "/feature-flags", label: "Feature Flags", icon: "🚩" },
];

/** Responsive app shell: fixed sidebar on desktop, slide-over drawer on mobile. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const nav = (
    <nav className="flex flex-1 flex-col gap-1">
      {NAV.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            )}
          >
            <span>{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const sidebarInner = (
    <div className="flex h-full flex-col gap-4 p-4">
      <div className="px-2 text-lg font-bold text-zinc-900 dark:text-zinc-50">Org Workspace</div>
      <OrgSwitcher />
      <Link
        href="/onboarding"
        onClick={() => setMobileOpen(false)}
        className="px-2 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
      >
        + New organization
      </Link>
      {nav}
      <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
        <p className="truncate px-2 text-xs text-zinc-500">{user?.email}</p>
        <Button variant="ghost" size="sm" className="mt-1 w-full justify-start" onClick={logout}>
          Log out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-full flex-1 bg-zinc-50 dark:bg-zinc-950">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-zinc-200 bg-white md:block dark:border-zinc-800 dark:bg-zinc-900">
        {sidebarInner}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-64 border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            {sidebarInner}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
          <button
            className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 md:hidden dark:text-zinc-300 dark:hover:bg-zinc-800"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            ☰
          </button>
          <div className="hidden text-sm text-zinc-500 md:block">
            Welcome back, {user?.name}
          </div>
          <NotificationBell />
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
