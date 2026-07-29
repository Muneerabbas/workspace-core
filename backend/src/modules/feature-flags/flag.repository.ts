import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";

/**
 * flag.repository.ts — the only place the feature-flags module touches the DB.
 * All queries are scoped by organizationId (tenant isolation).
 */

const flagInclude = {
  _count: { select: { overrides: true } },
} satisfies Prisma.FeatureFlagInclude;

export type FlagWithCount = Prisma.FeatureFlagGetPayload<{ include: typeof flagInclude }>;

// ---- Flag definitions (org scope) ------------------------------------------

export function createFlag(data: {
  organizationId: string;
  key: string;
  enabled: boolean;
  description?: string;
  value?: Prisma.InputJsonValue;
}) {
  return prisma.featureFlag.create({ data, include: flagInclude });
}

export function findFlagByKey(organizationId: string, key: string) {
  return prisma.featureFlag.findUnique({
    where: { organizationId_key: { organizationId, key } },
    include: flagInclude,
  });
}

export function listFlags(organizationId: string) {
  return prisma.featureFlag.findMany({
    where: { organizationId },
    include: flagInclude,
    orderBy: { key: "asc" },
  });
}

export function updateFlag(id: string, data: Prisma.FeatureFlagUpdateInput) {
  return prisma.featureFlag.update({ where: { id }, data, include: flagInclude });
}

export function deleteFlag(id: string) {
  return prisma.featureFlag.delete({ where: { id } });
}

// ---- Overrides (user scope) ------------------------------------------------

export function upsertOverride(featureFlagId: string, userId: string, enabled: boolean) {
  return prisma.featureFlagOverride.upsert({
    where: { featureFlagId_userId: { featureFlagId, userId } },
    update: { enabled },
    create: { featureFlagId, userId, enabled },
  });
}

export function deleteOverride(featureFlagId: string, userId: string) {
  return prisma.featureFlagOverride.deleteMany({ where: { featureFlagId, userId } });
}

export function listOverridesForFlag(featureFlagId: string) {
  return prisma.featureFlagOverride.findMany({ where: { featureFlagId } });
}

// ---- Evaluation reads ------------------------------------------------------

/** All org flags + this user's overrides — the raw material to resolve flags. */
export function findFlagsAndOverridesForUser(organizationId: string, userId: string) {
  return prisma.$transaction([
    prisma.featureFlag.findMany({ where: { organizationId } }),
    prisma.featureFlagOverride.findMany({
      where: { userId, featureFlag: { organizationId } },
    }),
  ]);
}
