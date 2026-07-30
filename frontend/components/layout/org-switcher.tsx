"use client";

import { useAuth } from "@/providers/auth-context";
import { Select } from "@/components/ui";

/** Switch the active organization context (the "org switcher" from the spec). */
export function OrgSwitcher() {
  const { user, activeOrgId, setActiveOrgId } = useAuth();
  if (!user || user.memberships.length === 0) return null;

  return (
    <Select
      value={activeOrgId ?? ""}
      onChange={(e) => setActiveOrgId(e.target.value)}
      className="w-full"
    >
      {user.memberships.map((m) => (
        <option key={m.organizationId} value={m.organizationId}>
          {m.organizationName} · {m.role}
        </option>
      ))}
    </Select>
  );
}
