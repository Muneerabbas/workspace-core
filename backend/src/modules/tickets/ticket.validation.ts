import { z } from "zod";
import { TicketStatus, TicketPriority } from "@prisma/client";

/**
 * ticket.validation.ts — request trust boundary for the ticket module.
 */

const labels = z.array(z.string().trim().min(1).max(40)).max(20);

export const createTicketSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(10_000).optional(),
  priority: z.nativeEnum(TicketPriority).optional(),
  labels: labels.optional(),
  assigneeId: z.string().min(1).optional(),
});

export const updateTicketSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(10_000).nullable().optional(),
    priority: z.nativeEnum(TicketPriority).optional(),
    labels: labels.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export const changeStatusSchema = z.object({
  status: z.nativeEnum(TicketStatus),
});

// assigneeId = null unassigns the ticket.
export const assignSchema = z.object({
  assigneeId: z.string().min(1).nullable(),
});

export const addCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty").max(5_000),
});

export const listTicketsQuerySchema = z.object({
  status: z.nativeEnum(TicketStatus).optional(),
  priority: z.nativeEnum(TicketPriority).optional(),
  assigneeId: z.string().min(1).optional(),
  label: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
export type ChangeStatusInput = z.infer<typeof changeStatusSchema>;
export type AssignInput = z.infer<typeof assignSchema>;
export type AddCommentInput = z.infer<typeof addCommentSchema>;
export type ListTicketsQuery = z.infer<typeof listTicketsQuerySchema>;
