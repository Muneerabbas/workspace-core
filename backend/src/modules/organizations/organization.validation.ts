import { z } from "zod";
import { RoleName } from "@prisma/client";

/**
 * organization.validation.ts — request-body trust boundary for the org module.
 * Note the role schema forbids OWNER: you can never invite or promote someone
 * *to* OWNER, because there is exactly one owner and ownership moves only via a
 * dedicated transfer flow (out of scope here).
 */

const assignableRole = z
  .nativeEnum(RoleName)
  .refine((r) => r !== RoleName.OWNER, "OWNER cannot be assigned directly");

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, "Organization name is too short").max(80),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email("A valid email is required"),
  role: assignableRole,
});

export const changeRoleSchema = z.object({
  role: assignableRole,
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type ChangeRoleInput = z.infer<typeof changeRoleSchema>;
