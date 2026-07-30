"use client";

import { useState } from "react";
import { useDigests, useGenerateDigest, useMarkDigestRead, useUnreadDigestCount } from "@/features/digests/api";
import { Button } from "@/components/ui";
import { timeAgo } from "@/lib/utils";

/** The in-app notification bell backed by the AI Daily Digest. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const unread = useUnreadDigestCount();
  const digests = useDigests();
  const markRead = useMarkDigestRead();
  const generate = useGenerateDigest();

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
        aria-label="Notifications"
      >
        🔔
        {(unread.data ?? 0) > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-semibold text-white">
            {unread.data}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-zinc-200 bg-white p-2 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Daily Digest</span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => generate.mutate()}
              disabled={generate.isPending}
            >
              {generate.isPending ? "…" : "Generate now"}
            </Button>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {digests.data?.items.length ? (
              digests.data.items.map((d) => (
                <button
                  key={d.id}
                  onClick={() => !d.read && markRead.mutate(d.id)}
                  className="block w-full rounded-lg p-2 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800"
                >
                  <p className="text-xs text-zinc-700 dark:text-zinc-300">{d.summary}</p>
                  <p className="mt-1 text-[10px] text-zinc-400">
                    {timeAgo(d.createdAt)} {d.read ? "" : "· unread"}
                  </p>
                </button>
              ))
            ) : (
              <p className="px-2 py-4 text-center text-xs text-zinc-400">No digests yet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
