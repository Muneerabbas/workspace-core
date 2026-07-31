"use client";

import { useState } from "react";
import { useActiveOrg } from "@/providers/auth-context";
import { useFeatureFlags, useCreateFlag, useToggleFlag, useDeleteFlag } from "@/features/feature-flags/api";
import { Button, Card, Input, Label, Modal, Spinner, EmptyState, Badge } from "@/components/ui";
import { ApiError } from "@/lib/api-client";

export default function FeatureFlagsPage() {
  const orgId = useActiveOrg();
  const flags = useFeatureFlags(orgId);
  const createFlag = useCreateFlag(orgId);
  const toggle = useToggleFlag(orgId);
  const deleteFlag = useDeleteFlag(orgId);

  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createFlag.mutateAsync({ key, description: description || undefined });
      setOpen(false);
      setKey("");
      setDescription("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Create failed");
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Feature Flags</h1>
        <Button onClick={() => setOpen(true)}>New flag</Button>
      </div>

      {flags.isLoading ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : flags.data?.length ? (
        <div className="space-y-3">
          {flags.data.map((flag) => (
            <Card key={flag.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <code className="font-mono text-sm font-semibold">{flag.key}</code>
                    <Badge color={flag.enabled ? "success" : "neutral"}>
                      {flag.enabled ? "Enabled" : "Disabled"}
                    </Badge>
                    {flag.overrideCount > 0 && (
                      <Badge color="warning">{flag.overrideCount} user override(s)</Badge>
                    )}
                  </div>
                  {flag.description && (
                    <p className="mt-1 text-xs text-muted">{flag.description}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => toggle.mutate({ key: flag.key, enabled: !flag.enabled })}
                  >
                    {flag.enabled ? "Disable" : "Enable"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => deleteFlag.mutate(flag.key)}>
                    Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState title="No feature flags" hint="Create a flag to gate features per organization." />
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="New feature flag">
        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label>Key</Label>
            <Input
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="ai_digest"
              required
            />
          </div>
          <div>
            <Label>Description</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button type="submit" className="w-full" disabled={createFlag.isPending}>
            {createFlag.isPending ? "Creating…" : "Create flag"}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
