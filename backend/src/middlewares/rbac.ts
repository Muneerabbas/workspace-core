import type { RequestHandler } from "express";

import { ForbiddenError, UnauthorizedError, BadRequestError } from "../common/errors";
import { ROLE_RANK } from "../modules/organizations/organization.types";
import * as orgRepository from "../modules/organizations/organization.repository";
import { can, type Permission } from "../authz/permissions";

/**
 * requirePermission — the reusable RBAC gate.
 *
 * Runs AFTER `authenticate`. It resolves the caller's role in the organization
 * named by `:orgId`, then checks that role holds EVERY listed permission
 * against the central matrix (src/authz/permissions.ts). It also:
 *   • denies non-members outright (this is the tenant-isolation boundary too —
 *     you cannot touch an org you don't belong to);
 *   • lets a Platform Super Admin through (they hold every permission);
 *   • attaches `req.membership` so services can apply the finer, row-level rules
 *     (author checks, rank comparisons, assigned-reviewer checks) without
 *     re-querying.
 *
 * Routes declare the PERMISSION they need, never a role — so re-mapping a role's
 * powers is a one-line change in the matrix, not an edit across N routes.
 */
export const requirePermission =
  (...required: Permission[]): RequestHandler =>
  async (req, _res, next) => {
    try {
      if (!req.auth) throw new UnauthorizedError();

      const organizationId = req.params.orgId as string | undefined;
      if (!organizationId) throw new BadRequestError("Missing organization id");

      const membership = await orgRepository.findMembership(req.auth.userId, organizationId);

      if (membership) {
        const role = membership.role.name;
        const allowed = required.every((permission) => can(role, permission));
        if (!allowed) {
          throw new ForbiddenError("You do not have permission to perform this action");
        }
        req.membership = {
          organizationId,
          userId: req.auth.userId,
          role,
          rank: ROLE_RANK[role],
          membershipId: membership.id,
          isPlatformAdmin: false,
        };
        return next();
      }

      // Not a member — the only way through is Platform Super Admin (all perms).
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
