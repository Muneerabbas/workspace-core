"use client";

import { useState } from "react";
import { useActiveOrg } from "@/providers/auth-context";
import { useAuditLogs, type AuditFilters } from "@/features/audit/api";
import { Button, Card, Input, Select, Spinner, EmptyState, Badge } from "@/components/ui";
import { formatDate } from "@/lib/utils";

const ENTITY_TYPES = ["Ticket", "PullRequest", "Organization", "Membership", "FeatureFlag", "User"];

export default function AuditLogsPage() {
  const orgId = useActiveOrg();
  const [filters, setFilters] = useState<AuditFilters>({ page: 1 });
  const logs = useAuditLogs(orgId, filters);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <h1 className="text-2xl font-bold">Audit Logs</h1>

      <div className="flex flex-wrap gap-2">
        <Input
          placeholder="Filter by action…"
          className="max-w-xs"
          value={filters.action ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value || undefined, page: 1 }))}
        />
        <Select
          value={filters.entityType ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, entityType: e.target.value || undefined, page: 1 }))}
        >
          <option value="">All entities</option>
          {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
      </div>

      <Card>
        {logs.isLoading ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : logs.data?.items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-zinc-500">
                  <th className="py-2">Time</th>
                  <th className="py-2">Actor</th>
                  <th className="py-2">Action</th>
                  <th className="py-2">Entity</th>
                </tr>
              </thead>
              <tbody>
                {logs.data.items.map((log) => (
                  <tr key={log.id} className="border-t border-zinc-100 align-top dark:border-zinc-800">
                    <td className="whitespace-nowrap py-2 text-zinc-500">{formatDate(log.createdAt)}</td>
                    <td className="py-2 text-zinc-500">{log.actor.email}</td>
                    <td className="py-2"><Badge color="indigo">{log.action}</Badge></td>
                    <td className="py-2">
                      <span className="text-zinc-700 dark:text-zinc-300">{log.entityType}</span>
                      <span className="ml-1 text-xs text-zinc-400">{log.entityId.slice(0, 8)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No audit entries" hint="Actions across the workspace will appear here." />
        )}
      </Card>

      {logs.data && logs.data.total > logs.data.limit && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-zinc-500">
            Page {logs.data.page} · {logs.data.total} entries
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={(filters.page ?? 1) <= 1}
              onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) - 1 }))}
            >
              Prev
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={logs.data.page * logs.data.limit >= logs.data.total}
              onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) + 1 }))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
