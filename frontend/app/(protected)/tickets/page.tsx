"use client";

import { useState } from "react";
import { useActiveOrg } from "@/providers/auth-context";
import {
  useTickets,
  useCreateTicket,
  useChangeTicketStatus,
  useDeleteTicket,
  type TicketFilters,
} from "@/features/tickets/api";
import { Button, Card, Input, Label, Modal, Select, Spinner, Textarea, EmptyState } from "@/components/ui";
import { PriorityBadge } from "@/components/ui/badges";
import { ApiError } from "@/lib/api-client";
import { useFlag, FLAG_KEYS } from "@/features/feature-flags/api";
import { TicketShareControl } from "@/components/ticket-share-control";
import { SharedWithMe } from "@/components/shared-with-me";
import type { TicketPriority, TicketStatus } from "@/types/api";

const STATUSES: TicketStatus[] = ["TODO", "IN_PROGRESS", "REVIEW", "DONE"];
const PRIORITIES: TicketPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];

export default function TicketsPage() {
  const orgId = useActiveOrg();
  const [filters, setFilters] = useState<TicketFilters>({});
  const tickets = useTickets(orgId, filters);
  const createTicket = useCreateTicket(orgId);
  const changeStatus = useChangeTicketStatus(orgId);
  const deleteTicket = useDeleteTicket(orgId);
  const sharingEnabled = useFlag(orgId, FLAG_KEYS.CROSS_ORG_SHARING);

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TicketPriority>("MEDIUM");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createTicket.mutateAsync({ title, description: description || undefined, priority });
      setOpen(false);
      setTitle("");
      setDescription("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Create failed");
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Tickets</h1>
        <Button onClick={() => setOpen(true)}>New ticket</Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Select
          value={filters.status ?? ""}
          onChange={(e) =>
            setFilters((f) => ({ ...f, status: (e.target.value || undefined) as TicketStatus | undefined }))
          }
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
        <Select
          value={filters.priority ?? ""}
          onChange={(e) =>
            setFilters((f) => ({ ...f, priority: (e.target.value || undefined) as TicketPriority | undefined }))
          }
        >
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
        </Select>
      </div>

      <SharedWithMe orgId={orgId} />

      {!sharingEnabled && (
        <p className="text-xs text-muted">
          Cross-org sharing is off. An owner or admin can enable it on the{" "}
          <span className="font-medium text-fg">Feature Flags</span> page to activate the Share dropdowns.
        </p>
      )}

      <Card>
        {tickets.isLoading ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : tickets.data?.items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="py-2">Title</th>
                  <th className="py-2">Priority</th>
                  <th className="py-2">Assignee</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Share</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tickets.data.items.map((t) => (
                  <tr key={t.id} className="border-t border-line">
                    <td className="py-2">
                      <p className="font-medium">{t.title}</p>
                      {t.labels.length > 0 && (
                        <p className="text-xs text-subtle">{t.labels.join(", ")}</p>
                      )}
                    </td>
                    <td className="py-2"><PriorityBadge priority={t.priority} /></td>
                    <td className="py-2 text-muted">{t.assignee?.name ?? "Unassigned"}</td>
                    <td className="py-2">
                      <Select
                        value={t.status}
                        onChange={(e) =>
                          changeStatus.mutate({ ticketId: t.id, status: e.target.value as TicketStatus })
                        }
                      >
                        {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </Select>
                    </td>
                    <td className="py-2">
                      <TicketShareControl orgId={orgId} ticketId={t.id} enabled={sharingEnabled} />
                    </td>
                    <td className="py-2 text-right">
                      <Button size="sm" variant="ghost" onClick={() => deleteTicket.mutate(t.id)}>
                        Delete
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No tickets" hint="Create your first ticket to get started." />
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="New ticket">
        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div>
            <Label>Priority</Label>
            <Select value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)} className="w-full">
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button type="submit" className="w-full" disabled={createTicket.isPending}>
            {createTicket.isPending ? "Creating…" : "Create ticket"}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
