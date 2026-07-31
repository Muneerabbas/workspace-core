/**
 * flag.constants.ts — canonical feature-flag keys that application code gates on.
 * Keeping the keys here (not as loose strings at call sites) means the module
 * enforcing a capability and the seeding/auto-provision logic can't drift apart.
 */
export const FlagKey = {
  /** Gates cross-org ticket sharing (share a ticket to another organization). */
  CROSS_ORG_SHARING: "cross_org_sharing",
} as const;

export type FlagKeyValue = (typeof FlagKey)[keyof typeof FlagKey];
