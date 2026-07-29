/**
 * flag.types.ts — shared vocabulary for the feature-flags module. Types only.
 */

/** Admin-facing view of a flag definition (the org-scoped default). */
export interface FeatureFlagDto {
  id: string;
  key: string;
  enabled: boolean; // organization default
  value: unknown;
  description: string | null;
  overrideCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface FlagOverrideDto {
  userId: string;
  enabled: boolean;
}

/** The RESOLVED value of a flag for a specific user. */
export interface ResolvedFlag {
  key: string;
  enabled: boolean;
  source: "user" | "organization"; // where the resolved value came from
  value: unknown;
}
