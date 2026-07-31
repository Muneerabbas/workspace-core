import { Prisma } from "@prisma/client";

import * as flagRepository from "./flag.repository";
import type { FlagWithCount } from "./flag.repository";
import * as orgRepository from "../organizations/organization.repository";
import { ConflictError, NotFoundError, BadRequestError } from "../../common/errors";
import type { FeatureFlagDto, ResolvedFlag, FlagOverrideDto } from "./flag.types";
import type { CreateFlagInput, UpdateFlagInput } from "./flag.validation";

/**
 * flag.service.ts — feature-flag business logic, including the two-level
 * resolution model (user override wins over the org default). No HTTP here.
 */

function toDto(flag: FlagWithCount): FeatureFlagDto {
  return {
    id: flag.id,
    key: flag.key,
    enabled: flag.enabled,
    value: flag.value,
    description: flag.description,
    overrideCount: flag._count.overrides,
    createdAt: flag.createdAt,
    updatedAt: flag.updatedAt,
  };
}

async function getFlagOrThrow(organizationId: string, key: string) {
  const flag = await flagRepository.findFlagByKey(organizationId, key);
  if (!flag) throw new NotFoundError("Feature flag not found");
  return flag;
}

// ---- Definition management (org scope) -------------------------------------

export async function createFlag(
  organizationId: string,
  input: CreateFlagInput
): Promise<FeatureFlagDto> {
  const existing = await flagRepository.findFlagByKey(organizationId, input.key);
  if (existing) throw new ConflictError(`A flag with key "${input.key}" already exists`);

  const flag = await flagRepository.createFlag({
    organizationId,
    key: input.key,
    enabled: input.enabled,
    description: input.description,
    value: input.value as Prisma.InputJsonValue | undefined,
  });
  return toDto(flag);
}

export async function listFlags(organizationId: string): Promise<FeatureFlagDto[]> {
  const flags = await flagRepository.listFlags(organizationId);
  return flags.map(toDto);
}

export async function getFlag(organizationId: string, key: string): Promise<FeatureFlagDto> {
  return toDto(await getFlagOrThrow(organizationId, key));
}

export async function updateFlag(
  organizationId: string,
  key: string,
  input: UpdateFlagInput
): Promise<FeatureFlagDto> {
  const flag = await getFlagOrThrow(organizationId, key);
  const updated = await flagRepository.updateFlag(flag.id, {
    enabled: input.enabled,
    description: input.description,
    value: input.value as Prisma.InputJsonValue | undefined,
  });
  return toDto(updated);
}

// Enable / Disable the flag at the ORGANIZATION level (the default for everyone).
export async function setOrgEnabled(
  organizationId: string,
  key: string,
  enabled: boolean
): Promise<FeatureFlagDto> {
  const flag = await getFlagOrThrow(organizationId, key);
  return toDto(await flagRepository.updateFlag(flag.id, { enabled }));
}

export async function deleteFlag(organizationId: string, key: string): Promise<void> {
  const flag = await getFlagOrThrow(organizationId, key);
  await flagRepository.deleteFlag(flag.id); // cascades to overrides
}

// ---- Override management (user scope) --------------------------------------

// Enable / Disable the flag for ONE specific user, overriding the org default.
export async function setUserOverride(
  organizationId: string,
  key: string,
  userId: string,
  enabled: boolean
): Promise<FlagOverrideDto> {
  const flag = await getFlagOrThrow(organizationId, key);

  const membership = await orgRepository.findMembership(userId, organizationId);
  if (!membership) throw new BadRequestError("User must be a member of this organization");

  await flagRepository.upsertOverride(flag.id, userId, enabled);
  return { userId, enabled };
}

export async function clearUserOverride(
  organizationId: string,
  key: string,
  userId: string
): Promise<void> {
  const flag = await getFlagOrThrow(organizationId, key);
  await flagRepository.deleteOverride(flag.id, userId);
}

// ---- Evaluation (the read path apps actually use) --------------------------

/**
 * THE RESOLUTION RULE. For a given user:
 *   1. a user override, if present, wins;
 *   2. otherwise the organization default applies.
 */
export async function resolveForUser(
  organizationId: string,
  userId: string
): Promise<ResolvedFlag[]> {
  const [flags, overrides] = await flagRepository.findFlagsAndOverridesForUser(
    organizationId,
    userId
  );
  const overrideByFlagId = new Map(overrides.map((o) => [o.featureFlagId, o.enabled]));

  return flags.map((flag) => {
    const overridden = overrideByFlagId.get(flag.id);
    return {
      key: flag.key,
      enabled: overridden ?? flag.enabled,
      source: overridden === undefined ? "organization" : "user",
      value: flag.value,
    };
  });
}

export async function evaluateForUser(
  organizationId: string,
  userId: string,
  key: string
): Promise<ResolvedFlag> {
  const flag = await getFlagOrThrow(organizationId, key);
  const overrides = await flagRepository.listOverridesForFlag(flag.id);
  const override = overrides.find((o) => o.userId === userId);
  return {
    key: flag.key,
    enabled: override ? override.enabled : flag.enabled,
    source: override ? "user" : "organization",
    value: flag.value,
  };
}

/**
 * Soft gate for OTHER modules that want to guard a capability behind a flag.
 * Unlike evaluateForUser, a flag that was never defined resolves to `false`
 * (capability off) instead of throwing — "no flag" and "flag off" are the same
 * answer to "may I do this?".
 */
export async function isEnabledForUser(
  organizationId: string,
  userId: string,
  key: string
): Promise<boolean> {
  const flag = await flagRepository.findFlagByKey(organizationId, key);
  if (!flag) return false;
  const overrides = await flagRepository.listOverridesForFlag(flag.id);
  const override = overrides.find((o) => o.userId === userId);
  return override ? override.enabled : flag.enabled;
}
