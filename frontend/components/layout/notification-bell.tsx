"use client";

import { useState } from "react";
import { useDigests, useGenerateDigest, useMarkDigestRead, useUnreadDigestCount } from "@/features/digests/api";
import { timeAgo } from "@/lib/utils";
import { BellIcon, SparkIcon } from "@/components/ui/icons";

/** The in-app notification bell backed by the AI Daily Digest. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const unread = useUnreadDigestCount();
  const digests = useDigests();
  const markRead = useMarkDigestRead();
  const generate = useGenerateDigest();
  const count = unread.data ?? 0;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-md p-2 text-muted transition-colors hover:bg-surface-2 hover:text-fg"
        aria-label="Notifications"
      >
        <BellIcon className="h-5 w-5" />
        {count > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white ring-2 ring-paper">
            {count}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="animate-pop-in absolute right-0 z-40 mt-2 w-84 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-lg)]">
            <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
              <div>
                <p className="text-sm font-semibold text-fg">Daily Digest</p>
                <p className="eyebrow">AI summary</p>
              </div>
              <button
                onClick={() => generate.mutate()}
                disabled={generate.isPending}
                className="inline-flex items-center gap-1.5 rounded-md border border-line-strong px-2.5 py-1 text-xs font-medium text-fg transition-colors hover:bg-surface-2 disabled:opacity-55"
              >
                <SparkIcon className="h-3.5 w-3.5 text-accent-text" />
                {generate.isPending ? "Generating…" : "Generate"}
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto py-1">
              {digests.data?.items.length ? (
                digests.data.items.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => !d.read && markRead.mutate(d.id)}
                    className="flex w-full gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-surface-2"
                  >
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                        d.read ? "bg-transparent" : "bg-accent"
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-[13px] leading-snug text-fg">{d.summary}</p>
                      <p className="mt-1 text-[11px] text-subtle">
                        {timeAgo(d.createdAt)}
                        {!d.read && " · unread"}
                      </p>
                    </div>
                  </button>
                ))
              ) : (
                <p className="px-3 py-8 text-center text-xs text-subtle">
                  No digests yet. Generate one to get started.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
