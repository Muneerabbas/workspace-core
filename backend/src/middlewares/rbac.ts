import type { RequestHandler } from "express";
import type { RoleName } from "@prisma/client";

import { ForbiddenError, UnauthorizedError, BadRequestError } from "../common/errors";
import { ROLE_RANK } from "../modules/organizations/organization.types";
import * as orgRepository from "../modules/organizations/organization.repository";

/**
 * requireOrgRole — the RBAC gate.
 *
 * Runs AFTER `authenticate`. It resolves the caller's role in the organization
 * named by `:orgId`, and:
 *   1. denies non-members outright (this is also the tenant-isolation boundary —
 *      you cannot touch an org you don't belong to);
 *   2. denies members whose role is not in `allowed`;
 *   3. lets a Platform Super Admin through even without a membership (the spec
 *      says they manage all organizations);
 * and attaches `req.membership` so the service can do the finer, relational
 * checks (rank comparisons, "can't remove the owner", etc.) without re-querying.
 *
 * This is a COARSE gate. It answers "may this role class touch this endpoint?".
 * Row-level rules ("may THIS actor act on THAT target?") live in the service.
 */
export const requireOrgRole =
  (...allowed: RoleName[]): RequestHandler =>
  async (req, _res, next) => {
    try {
      if (!req.auth) throw new UnauthorizedError();

      const organizationId = req.params.orgId as string | undefined;
      if (!organizationId) throw new BadRequestError("Missing organization id");

      const membership = await orgRepository.findMembership(req.auth.userId, organizationId);

      if (membership) {
        if (!allowed.includes(membership.role.name)) {
          throw new ForbiddenError("Your role cannot perform this action");
        }
        req.membership = {
          organizationId,
          userId: req.auth.userId,
          role: membership.role.name,
          rank: ROLE_RANK[membership.role.name],
          membershipId: membership.id,
          isPlatformAdmin: false,
        };
        return next();
      }

      // Not a member — the only way through is Platform Super Admin.
      const user = await orgRepository.findUserById(req.auth.userId);
      if (user?.isPlatformAdmin) {
        req.membership = {
          organizationId,
          userId: req.auth.userId,
          role: null,
          rank: Number.POSITIVE_INFINITY,
          membershipId: null,
          isPlatformAdmin: true,
        };
        return next();
      }

      throw new ForbiddenError("You are not a member of this organization");
    } catch (err) {
      next(err);
    }
  };
