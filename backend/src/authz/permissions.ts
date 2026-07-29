import { RoleName } from "@prisma/client";

/**
 * permissions.ts — the SINGLE source of truth for "who can do what".
 *
 * Authorization is expressed as `resource:action` permissions, and each role is
 * granted a set of them. Routes ask for a PERMISSION (not a role), so the
 * role→permission mapping can change here without touching a single route,
 * controller, or service.
 *
 * The finer, row-level rules that a static matrix cannot express — "only the
 * ticket's author or an admin", "only an ASSIGNED reviewer", "you can't outrank
 * yourself" — still live in the services. This matrix is the coarse gate.
 */

export const Permission = {
  // Organization
  ORG_READ: "organization:read",
  ORG_UPDATE: "organization:update",
  ORG_DELETE: "organization:delete",
  ORG_MANAGE_MEMBERS: "organization:manage_members",

  // Ticket
  TICKET_READ: "ticket:read",
  TICKET_CREATE: "ticket:create",
  TICKET_UPDATE: "ticket:update",
  TICKET_DELETE: "ticket:delete",
  TICKET_COMMENT: "ticket:comment",

  // Pull Request
  PR_READ: "pr:read",
  PR_CREATE: "pr:create",
  PR_UPDATE: "pr:update",
  PR_REVIEW: "pr:review",
  PR_MERGE: "pr:merge",
  PR_COMMENT: "pr:comment",

  // Audit
  AUDIT_READ: "audit:read",

  // Feature Flag
  FLAG_READ: "feature_flag:read",
  FLAG_MANAGE: "feature_flag:manage",
} as const;

export type Permission = (typeof Permission)[keyof typeof Permission];

const P = Permission;

// Built as a hierarchy: each role inherits the one below it, then adds more.
// (Not a requirement of RBAC, but it keeps this particular matrix easy to read.)
const VIEWER_PERMS: Permission[] = [P.ORG_READ, P.TICKET_READ, P.PR_READ, P.FLAG_READ];

const DEVELOPER_PERMS: Permission[] = [
  ...VIEWER_PERMS,
  P.TICKET_CREATE,
  P.TICKET_UPDATE,
  P.TICKET_COMMENT,
  P.PR_CREATE,
  P.PR_UPDATE,
  P.PR_REVIEW,
  P.PR_MERGE,
  P.PR_COMMENT,
];

const REVIEWER_PERMS: Permission[] = [...DEVELOPER_PERMS, P.AUDIT_READ];

const ADMIN_PERMS: Permission[] = [
  ...REVIEWER_PERMS,
  P.ORG_UPDATE,
  P.ORG_MANAGE_MEMBERS,
  P.TICKET_DELETE,
  P.FLAG_MANAGE,
];

const OWNER_PERMS: Permission[] = [...ADMIN_PERMS, P.ORG_DELETE];

export const ROLE_PERMISSIONS: Record<RoleName, ReadonlySet<Permission>> = {
  OWNER: new Set(OWNER_PERMS),
  ADMIN: new Set(ADMIN_PERMS),
  REVIEWER: new Set(REVIEWER_PERMS),
  DEVELOPER: new Set(DEVELOPER_PERMS),
  VIEWER: new Set(VIEWER_PERMS),
};

/** Does this role hold this permission? */
export function can(role: RoleName, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}
