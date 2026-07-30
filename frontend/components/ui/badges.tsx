"use client";

import { Badge } from "./index";
import type { PrStatus, ReviewState, RoleName, TicketPriority, TicketStatus } from "@/types/api";

/** Domain-specific status badges with consistent colors across the app. */

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const map = {
    TODO: { color: "zinc", label: "To Do" },
    IN_PROGRESS: { color: "blue", label: "In Progress" },
    REVIEW: { color: "amber", label: "Review" },
    DONE: { color: "green", label: "Done" },
  } as const;
  const s = map[status];
  return <Badge color={s.color}>{s.label}</Badge>;
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const map = {
    LOW: "zinc",
    MEDIUM: "blue",
    HIGH: "amber",
    URGENT: "rose",
  } as const;
  return <Badge color={map[priority]}>{priority}</Badge>;
}

export function PrStatusBadge({ status }: { status: PrStatus }) {
  const map = {
    DRAFT: { color: "zinc", label: "Draft" },
    IN_REVIEW: { color: "amber", label: "In Review" },
    APPROVED: { color: "green", label: "Approved" },
    REJECTED: { color: "rose", label: "Rejected" },
    MERGED: { color: "indigo", label: "Merged" },
  } as const;
  const s = map[status];
  return <Badge color={s.color}>{s.label}</Badge>;
}

export function ReviewStateBadge({ state }: { state: ReviewState }) {
  const map = {
    PENDING: { color: "zinc", label: "Pending" },
    APPROVED: { color: "green", label: "Approved" },
    CHANGES_REQUESTED: { color: "amber", label: "Changes" },
    REJECTED: { color: "rose", label: "Rejected" },
  } as const;
  const s = map[state];
  return <Badge color={s.color}>{s.label}</Badge>;
}

export function RoleBadge({ role }: { role: RoleName }) {
  const map = {
    OWNER: "indigo",
    ADMIN: "blue",
    REVIEWER: "amber",
    DEVELOPER: "green",
    VIEWER: "zinc",
  } as const;
  return <Badge color={map[role]}>{role}</Badge>;
}
