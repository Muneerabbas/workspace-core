import { z } from "zod";

/**
 * auth.validation.ts — the trust boundary.
 * Zod schemas that define exactly what shape untrusted request bodies must have.
 * The generic `validateBody` middleware runs these before the controller, so a
 * controller/service can assume its input is already clean.
 */

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(80),
  email: z.string().trim().toLowerCase().email("A valid email is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("A valid email is required"),
  password: z.string().min(1, "Password is required"),
});

export const logoutSchema = z.object({
  // When true, revokes every session for the user (logout-everywhere).
  everywhere: z.boolean().optional().default(false),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
