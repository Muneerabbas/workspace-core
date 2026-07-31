/**
 * audit.constants.ts — the canonical catalog of audit actions and entity types.
 * Using constants (not free-form strings at call sites) keeps `action` values
 * consistent, which is what makes the audit viewer's "filter by action type"
 * reliable.
 */

export const AuditAction = {
  USER_LOGIN: "user.login",
  ORGANIZATION_CREATED: "organization.created",
  TICKET_UPDATED: "ticket.updated",
  TICKET_STATUS_CHANGED: "ticket.status_changed",
  TICKET_ASSIGNED: "ticket.assigned",
  ROLE_CHANGED: "membership.role_changed",
  TICKET_SHARED: "ticket.shared",
  SHARE_REVOKED: "share.revoked",
  PR_MERGED: "pull_request.merged",
  PR_REVIEWED: "pull_request.reviewed",
  FEATURE_FLAG_UPDATED: "feature_flag.updated",
} as const;

export const EntityType = {
  USER: "User",
  ORGANIZATION: "Organization",
  TICKET: "Ticket",
  MEMBERSHIP: "Membership",
  PULL_REQUEST: "PullRequest",
  FEATURE_FLAG: "FeatureFlag",
  SHARED_RESOURCE: "SharedResource",
} as const;

export type AuditActionValue = (typeof AuditAction)[keyof typeof AuditAction];
export type EntityTypeValue = (typeof EntityType)[keyof typeof EntityType];
