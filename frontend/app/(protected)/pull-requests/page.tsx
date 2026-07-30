"use client";

import { useState } from "react";
import { useActiveOrg } from "@/providers/auth-context";
import {
  usePullRequests,
  useCreatePr,
  useApprovePr,
  useRejectPr,
  useMergePr,
} from "@/features/pull-requests/api";
import { Button, Card, Input, Label, Modal, Spinner, Textarea, EmptyState } from "@/components/ui";
import { PrStatusBadge, ReviewStateBadge } from "@/components/ui/badges";
import { ApiError } from "@/lib/api-client";

export default function PullRequestsPage() {
  const orgId = useActiveOrg();
  const prs = usePullRequests(orgId);
  const createPr = useCreatePr(orgId);
  const approve = useApprovePr(orgId);
  const reject = useRejectPr(orgId);
  const merge = useMergePr(orgId);

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [requiredApprovals, setRequiredApprovals] = useState(1);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    try {
      await createPr.mutateAsync({ title, description: description || undefined, requiredApprovals });
      setOpen(false);
      setTitle("");
      setDescription("");
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Create failed");
    }
  }

  function runAction(fn: { mutateAsync: (id: string) => Promise<unknown> }, id: string) {
    setActionError(null);
    fn.mutateAsync(id).catch((err) =>
      setActionError(err instanceof ApiError ? err.message : "Action failed")
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Pull Requests</h1>
        <Button onClick={() => setOpen(true)}>New PR</Button>
      </div>

      {actionError && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-950/40">
          {actionError}
        </p>
      )}

      {prs.isLoading ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : prs.data?.items.length ? (
        <div className="space-y-3">
          {prs.data.items.map((pr) => (
            <Card key={pr.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{pr.title}</h3>
                    <PrStatusBadge status={pr.status} />
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    by {pr.author.name} · v{pr.currentVersion} ·{" "}
                    <span className="font-medium">
                      {pr.approvals}/{pr.requiredApprovals} approvals
                    </span>
                  </p>
                  {pr.reviewers.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {pr.reviewers.map((r) => (
                        <span key={r.userId} className="inline-flex items-center gap-1 text-xs text-zinc-500">
                          {r.name} <ReviewStateBadge state={r.state} />
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={approve.isPending}
                    onClick={() => runAction(approve, pr.id)}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={reject.isPending}
                    onClick={() => runAction(reject, pr.id)}
                  >
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    disabled={pr.status !== "APPROVED" || merge.isPending}
                    onClick={() => runAction(merge, pr.id)}
                  >
                    Merge
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState title="No pull requests" hint="Open a PR and assign reviewers." />
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="New pull request">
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
            <Label>Required approvals</Label>
            <Input
              type="number"
              min={1}
              max={10}
              value={requiredApprovals}
              onChange={(e) => setRequiredApprovals(Number(e.target.value))}
            />
          </div>
          {formError && <p className="text-sm text-rose-600">{formError}</p>}
          <Button type="submit" className="w-full" disabled={createPr.isPending}>
            {createPr.isPending ? "Creating…" : "Create PR"}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
