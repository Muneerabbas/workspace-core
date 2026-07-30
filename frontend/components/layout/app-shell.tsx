"use client";

import { useState, type ComponentType, type SVGProps } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/providers/auth-context";
import { OrgSwitcher } from "./org-switcher";
import { NotificationBell } from "./notification-bell";
import { cn } from "@/lib/utils";
import {
  DashboardIcon,
  TicketIcon,
  PullRequestIcon,
  AuditIcon,
  FlagIcon,
  MenuIcon,
  CloseIcon,
  PlusIcon,
  LogoutIcon,
  Logo,
} from "@/components/ui/icons";

type NavItem = { href: string; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> };

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: DashboardIcon },
  { href: "/tickets", label: "Tickets", icon: TicketIcon },
  { href: "/pull-requests", label: "Pull Requests", icon: PullRequestIcon },
  { href: "/audit-logs", label: "Audit Logs", icon: AuditIcon },
  { href: "/feature-flags", label: "Feature Flags", icon: FlagIcon },
];

/** Responsive app shell: fixed sidebar on desktop, slide-over drawer on mobile. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const current = NAV.find((n) => pathname.startsWith(n.href));

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5">
      {NAV.map((item) => {
        const active = pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative flex items-center gap-3 rounded-[var(--radius)] px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-surface-2 text-fg"
                : "text-muted hover:bg-surface-2/60 hover:text-fg"
            )}
          >
            <span
              className={cn(
                "absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-accent transition-opacity",
                active ? "opacity-100" : "opacity-0"
              )}
            />
            <Icon
              className={cn(
                "h-[1.15rem] w-[1.15rem] shrink-0 transition-colors",
                active ? "text-accent-text" : "text-subtle group-hover:text-muted"
              )}
            />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const sidebarInner = (
    <div className="flex h-full flex-col gap-5 p-4">
      <div className="flex items-center gap-2.5 px-1 pt-1">
        <Logo className="h-7 w-7" />
        <span className="text-[15px] font-semibold tracking-tight text-fg">Workspace</span>
      </div>

      <div className="space-y-2">
        <p className="eyebrow px-1">Organization</p>
        <OrgSwitcher />
        <Link
          href="/onboarding"
          onClick={() => setMobileOpen(false)}
          className="inline-flex items-center gap-1 px-1 text-[13px] font-medium text-accent-text hover:underline"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          New organization
        </Link>
      </div>

      <div className="space-y-2">
        <p className="eyebrow px-1">Menu</p>
        {nav}
      </div>

      <div className="mt-auto border-t border-line pt-3">
        <div className="flex items-center gap-2.5 px-1 py-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-wash text-xs font-semibold text-accent-text">
            {(user?.name ?? user?.email ?? "?").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-fg">{user?.name}</p>
            <p className="truncate text-xs text-subtle">{user?.email}</p>
          </div>
          <button
            onClick={logout}
            aria-label="Log out"
            className="rounded-md p-1.5 text-subtle transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <LogoutIcon className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-full flex-1 bg-paper">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-line bg-surface md:block">
        {sidebarInner}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 animate-fade-in bg-black/45 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-64 animate-pop-in border-r border-line bg-surface">
            {sidebarInner}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-paper/85 px-4 py-3 backdrop-blur md:px-6">
          <div className="flex items-center gap-3">
            <button
              className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-2 md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <MenuIcon className="h-5 w-5" />
            </button>
            <h1 className="text-[15px] font-semibold tracking-tight text-fg">
              {current?.label ?? "Workspace"}
            </h1>
          </div>
          <NotificationBell />
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
