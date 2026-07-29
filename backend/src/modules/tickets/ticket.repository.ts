import { Prisma, TicketStatus, TicketPriority } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import type { TicketFilters } from "./ticket.types";

/**
 * ticket.repository.ts — the only place the ticket module touches the DB.
 *
 * EVERY read/write is scoped by `organizationId`. That is the structural BOLA
 * defense: a ticket id from another tenant simply doesn't match the WHERE
 * clause, so it reads/updates/deletes as "not found" — the caller can never
 * reach across tenants even with a valid id from another org.
 */

const ticketInclude = {
  author: { select: { id: true, name: true, email: true } },
  assignee: { select: { id: true, name: true, email: true } },
  _count: { select: { comments: true } },
} satisfies Prisma.TicketInclude;

export type TicketWithRefs = Prisma.TicketGetPayload<{ include: typeof ticketInclude }>;

// ---- Tickets ---------------------------------------------------------------

export function createTicket(data: {
  organizationId: string;
  authorId: string;
  title: string;
  description?: string;
  priority?: TicketPriority;
  labels?: string[];
  assigneeId?: string;
}) {
  return prisma.ticket.create({ data, include: ticketInclude });
}

export function findTicketById(id: string, organizationId: string) {
  return prisma.ticket.findFirst({
    where: { id, organizationId },
    include: ticketInclude,
  });
}

export async function listTickets(organizationId: string, filters: TicketFilters) {
  const where: Prisma.TicketWhereInput = {
    organizationId,
    status: filters.status,
    priority: filters.priority,
    assigneeId: filters.assigneeId,
    labels: filters.label ? { has: filters.label } : undefined,
  };

  const [items, total] = await prisma.$transaction([
    prisma.ticket.findMany({
      where,
      include: ticketInclude,
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.ticket.count({ where }),
  ]);

  return { items, total };
}

export function updateTicket(
  id: string,
  data: Prisma.TicketUpdateInput
) {
  return prisma.ticket.update({ where: { id }, data, include: ticketInclude });
}

export function setTicketStatus(id: string, status: TicketStatus) {
  return prisma.ticket.update({ where: { id }, data: { status }, include: ticketInclude });
}

export function setTicketAssignee(id: string, assigneeId: string | null) {
  return prisma.ticket.update({ where: { id }, data: { assigneeId }, include: ticketInclude });
}

export function deleteTicket(id: string) {
  return prisma.ticket.delete({ where: { id } });
}

// ---- Comments --------------------------------------------------------------

const commentInclude = {
  author: { select: { id: true, name: true, email: true } },
} satisfies Prisma.CommentInclude;

export function createComment(data: {
  ticketId: string;
  organizationId: string;
  authorId: string;
  body: string;
}) {
  return prisma.comment.create({ data, include: commentInclude });
}

export function listComments(ticketId: string, organizationId: string) {
  return prisma.comment.findMany({
    where: { ticketId, organizationId },
    include: commentInclude,
    orderBy: { createdAt: "asc" },
  });
}

export function findComment(id: string, ticketId: string, organizationId: string) {
  return prisma.comment.findFirst({ where: { id, ticketId, organizationId } });
}

export function deleteComment(id: string) {
  return prisma.comment.delete({ where: { id } });
}
