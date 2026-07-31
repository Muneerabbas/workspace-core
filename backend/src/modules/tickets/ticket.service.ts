import * as ticketRepository from "./ticket.repository";
import type { TicketWithRefs } from "./ticket.repository";
import * as orgRepository from "../organizations/organization.repository";
import { ROLE_RANK } from "../organizations/organization.types";
import type { ActorContext } from "../organizations/organization.types";
import { NotFoundError, BadRequestError, ForbiddenError } from "../../common/errors";
import type {
  CommentDto,
  TicketDto,
  TicketFilters,
  TicketListResult,
} from "./ticket.types";
import type {
  CreateTicketInput,
  UpdateTicketInput,
  AddCommentInput,
} from "./ticket.validation";
import type { TicketStatus } from "@prisma/client";

/**
 * ticket.service.ts — ticket business logic. Knows nothing about HTTP. Tenant
 * scoping is enforced by always passing organizationId to the repository, so a
 * ticket from another org is invisible here (returns as "not found").
 */

// ---- Mappers ---------------------------------------------------------------

export function toTicketDto(t: TicketWithRefs): TicketDto {
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    labels: t.labels,
    author: t.author,
    assignee: t.assignee,
    commentCount: t._count.comments,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

// ---- Guards ----------------------------------------------------------------

/** Fetch a ticket scoped to the org, or 404. This is the BOLA gate for every
 *  single-ticket operation. */
async function getTicketOrThrow(ticketId: string, organizationId: string) {
  const ticket = await ticketRepository.findTicketById(ticketId, organizationId);
  if (!ticket) throw new NotFoundError("Ticket not found");
  return ticket;
}

/** An assignee must be a member of the ticket's org — you can't assign a ticket
 *  to someone outside the tenant. */
async function assertOrgMember(userId: string, organizationId: string) {
  const membership = await orgRepository.findMembership(userId, organizationId);
  if (!membership) throw new BadRequestError("Assignee must be a member of this organization");
}

function canModerate(actor: ActorContext): boolean {
  return actor.rank >= ROLE_RANK.ADMIN; // OWNER, ADMIN, or platform admin
}

// ---- Use cases -------------------------------------------------------------

export async function createTicket(
  actor: ActorContext,
  input: CreateTicketInput
): Promise<TicketDto> {
  if (input.assigneeId) {
    await assertOrgMember(input.assigneeId, actor.organizationId);
  }
  const ticket = await ticketRepository.createTicket({
    organizationId: actor.organizationId,
    authorId: actor.userId,
    title: input.title,
    description: input.description,
    priority: input.priority,
    labels: input.labels ?? [],
    assigneeId: input.assigneeId,
  });
  return toTicketDto(ticket);
}

export async function listTickets(
  organizationId: string,
  filters: TicketFilters
): Promise<TicketListResult> {
  const { items, total } = await ticketRepository.listTickets(organizationId, filters);
  return {
    items: items.map(toTicketDto),
    page: filters.page,
    limit: filters.limit,
    total,
  };
}

export async function getTicket(
  organizationId: string,
  ticketId: string
): Promise<TicketDto> {
  return toTicketDto(await getTicketOrThrow(ticketId, organizationId));
}

export async function updateTicket(
  organizationId: string,
  ticketId: string,
  input: UpdateTicketInput
): Promise<TicketDto> {
  await getTicketOrThrow(ticketId, organizationId);
  const updated = await ticketRepository.updateTicket(ticketId, {
    title: input.title,
    description: input.description,
    priority: input.priority,
    labels: input.labels, // full replace of the labels set
  });
  return toTicketDto(updated);
}

export async function changeStatus(
  organizationId: string,
  ticketId: string,
  status: TicketStatus
): Promise<TicketDto> {
  await getTicketOrThrow(ticketId, organizationId);
  // Transitions are intentionally unrestricted: support workflows routinely
  // reopen (DONE → TODO) or bounce a ticket back to IN_PROGRESS from REVIEW.
  return toTicketDto(await ticketRepository.setTicketStatus(ticketId, status));
}

export async function assignTicket(
  organizationId: string,
  ticketId: string,
  assigneeId: string | null
): Promise<TicketDto> {
  await getTicketOrThrow(ticketId, organizationId);
  if (assigneeId) await assertOrgMember(assigneeId, organizationId);
  return toTicketDto(await ticketRepository.setTicketAssignee(ticketId, assigneeId));
}

export async function deleteTicket(organizationId: string, ticketId: string): Promise<void> {
  const ticket = await getTicketOrThrow(ticketId, organizationId);
  await ticketRepository.deleteTicket(ticket.id);
}

// ---- Comments --------------------------------------------------------------

function toCommentDto(c: {
  id: string;
  body: string;
  createdAt: Date;
  author: { id: string; name: string; email: string };
}): CommentDto {
  return { id: c.id, body: c.body, author: c.author, createdAt: c.createdAt };
}

export async function addComment(
  actor: ActorContext,
  ticketId: string,
  input: AddCommentInput
): Promise<CommentDto> {
  await getTicketOrThrow(ticketId, actor.organizationId);
  const comment = await ticketRepository.createComment({
    ticketId,
    organizationId: actor.organizationId,
    authorId: actor.userId,
    body: input.body,
  });
  return toCommentDto(comment);
}

export async function listComments(
  organizationId: string,
  ticketId: string
): Promise<CommentDto[]> {
  await getTicketOrThrow(ticketId, organizationId);
  const comments = await ticketRepository.listComments(ticketId, organizationId);
  return comments.map(toCommentDto);
}

// AuthZ: a commenter may delete their OWN comment; OWNER/ADMIN may delete any.
export async function deleteComment(
  actor: ActorContext,
  ticketId: string,
  commentId: string
): Promise<void> {
  await getTicketOrThrow(ticketId, actor.organizationId);
  const comment = await ticketRepository.findComment(commentId, ticketId, actor.organizationId);
  if (!comment) throw new NotFoundError("Comment not found");

  const isAuthor = comment.authorId === actor.userId;
  if (!isAuthor && !canModerate(actor)) {
    throw new ForbiddenError("You can only delete your own comments");
  }
  await ticketRepository.deleteComment(comment.id);
}
