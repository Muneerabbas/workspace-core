"use client";

import { Badge, type BadgeColor } from "./index";
import type { PrStatus, ReviewState, RoleName, TicketPriority, TicketStatus } from "@/types/api";

/** Domain-specific status badges with consistent colors across the app. */

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const map: Record<TicketStatus, { color: BadgeColor; label: string }> = {
    TODO: { color: "neutral", label: "To Do" },
    IN_PROGRESS: { color: "info", label: "In Progress" },
    REVIEW: { color: "warning", label: "Review" },
    DONE: { color: "success", label: "Done" },
  };
  const s = map[status];
  return <Badge color={s.color} dot>{s.label}</Badge>;
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const map: Record<TicketPriority, BadgeColor> = {
    LOW: "neutral",
    MEDIUM: "info",
    HIGH: "warning",
    URGENT: "danger",
  };
  return <Badge color={map[priority]} dot>{priority}</Badge>;
}

export function PrStatusBadge({ status }: { status: PrStatus }) {
  const map: Record<PrStatus, { color: BadgeColor; label: string }> = {
    DRAFT: { color: "neutral", label: "Draft" },
    IN_REVIEW: { color: "warning", label: "In Review" },
    APPROVED: { color: "success", label: "Approved" },
    REJECTED: { color: "danger", label: "Rejected" },
    MERGED: { color: "accent", label: "Merged" },
  };
  const s = map[status];
  return <Badge color={s.color} dot>{s.label}</Badge>;
}

export function ReviewStateBadge({ state }: { state: ReviewState }) {
  const map: Record<ReviewState, { color: BadgeColor; label: string }> = {
    PENDING: { color: "neutral", label: "Pending" },
    APPROVED: { color: "success", label: "Approved" },
    CHANGES_REQUESTED: { color: "warning", label: "Changes" },
    REJECTED: { color: "danger", label: "Rejected" },
  };
  const s = map[state];
  return <Badge color={s.color} dot>{s.label}</Badge>;
}

export function RoleBadge({ role }: { role: RoleName }) {
  const map: Record<RoleName, BadgeColor> = {
    OWNER: "accent",
    ADMIN: "info",
    REVIEWER: "warning",
    DEVELOPER: "success",
    VIEWER: "neutral",
  };
  return <Badge color={map[role]}>{role}</Badge>;
}
