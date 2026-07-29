import { z } from "zod";

/**
 * flag.validation.ts — request trust boundary for the feature-flags module.
 */

// Flag keys are stable, code-referenced identifiers: lowercase, no spaces.
const flagKey = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9][a-z0-9._-]*$/, "Key must be lowercase alphanumeric with . _ -");

export const createFlagSchema = z.object({
  key: flagKey,
  enabled: z.boolean().default(false),
  description: z.string().trim().max(500).optional(),
  value: z.unknown().optional(),
});

export const updateFlagSchema = z
  .object({
    enabled: z.boolean().optional(),
    description: z.string().trim().max(500).nullable().optional(),
    value: z.unknown().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

// User-scoped override (enable/disable a flag for one specific user).
export const setOverrideSchema = z.object({
  enabled: z.boolean(),
});

export type CreateFlagInput = z.infer<typeof createFlagSchema>;
export type UpdateFlagInput = z.infer<typeof updateFlagSchema>;
export type SetOverrideInput = z.infer<typeof setOverrideSchema>;
