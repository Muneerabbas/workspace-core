import { z } from "zod";
import { PrStatus } from "@prisma/client";

/**
 * pr.validation.ts — request trust boundary for the pull-request module.
 */

export const createPrSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(20_000).optional(),
  requiredApprovals: z.coerce.number().int().min(1).max(10).default(1),
});

export const updatePrSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(20_000).nullable().optional(),
    requiredApprovals: z.coerce.number().int().min(1).max(10).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export const assignReviewersSchema = z.object({
  reviewerIds: z.array(z.string().min(1)).min(1, "At least one reviewer is required").max(20),
});

// approve / reject may carry an optional note (stored on the review row).
export const reviewDecisionSchema = z.object({
  comment: z.string().trim().max(5_000).optional(),
});

export const addPrCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty").max(5_000),
});

export const listPrQuerySchema = z.object({
  status: z.nativeEnum(PrStatus).optional(),
  authorId: z.string().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreatePrInput = z.infer<typeof createPrSchema>;
export type UpdatePrInput = z.infer<typeof updatePrSchema>;
export type AssignReviewersInput = z.infer<typeof assignReviewersSchema>;
export type ReviewDecisionInput = z.infer<typeof reviewDecisionSchema>;
export type AddPrCommentInput = z.infer<typeof addPrCommentSchema>;
export type ListPrQuery = z.infer<typeof listPrQuerySchema>;
