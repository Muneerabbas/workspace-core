import { z } from "zod";

/**
 * sharing.validation.ts — request-body trust boundary for the sharing module.
 */
export const shareTicketSchema = z.object({
  partnerOrgId: z.string().trim().min(1, "A target organization is required"),
});

export type ShareTicketInput = z.infer<typeof shareTicketSchema>;
