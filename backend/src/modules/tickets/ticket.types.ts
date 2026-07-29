import { TicketStatus, TicketPriority } from "@prisma/client";

/**
 * ticket.types.ts — shared vocabulary for the ticket module. Types only.
 */

/** Minimal person reference embedded in ticket responses. */
export interface PersonRef {
  id: string;
  name: string;
  email: string;
}

export interface TicketDto {
  id: string;
  title: string;
  description: string | null;
  status: TicketStatus;
  priority: TicketPriority;
  labels: string[];
  author: PersonRef;
  assignee: PersonRef | null;
  commentCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CommentDto {
  id: string;
  body: string;
  author: PersonRef;
  createdAt: Date;
}

export interface TicketListResult {
  items: TicketDto[];
  page: number;
  limit: number;
  total: number;
}

/** Normalized filters for listing (already validated/coerced). */
export interface TicketFilters {
  status?: TicketStatus;
  priority?: TicketPriority;
  assigneeId?: string;
  label?: string;
  page: number;
  limit: number;
}
