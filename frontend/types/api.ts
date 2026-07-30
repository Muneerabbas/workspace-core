/**
 * api.ts — TypeScript shapes mirroring the backend DTOs. Keeping them here
 * gives every feature hook and component end-to-end type safety.
 */

export type RoleName = "OWNER" | "ADMIN" | "REVIEWER" | "DEVELOPER" | "VIEWER";
export type TicketStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";
export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type PrStatus = "DRAFT" | "IN_REVIEW" | "APPROVED" | "REJECTED" | "MERGED";
export type ReviewState = "PENDING" | "APPROVED" | "CHANGES_REQUESTED" | "REJECTED";

export interface Membership {
  organizationId: string;
  organizationName: string;
  role: RoleName;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  isPlatformAdmin: boolean;
  memberships: Membership[];
}

export interface PersonRef {
  id: string;
  name: string;
  email: string;
}

export interface Ticket {
  id: string;
  title: string;
  description: string | null;
  status: TicketStatus;
  priority: TicketPriority;
  labels: string[];
  author: PersonRef;
  assignee: PersonRef | null;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  id: string;
  body: string;
  author: PersonRef;
  createdAt: string;
}

export interface Reviewer {
  userId: string;
  name: string;
  email: string;
  state: ReviewState;
  comment: string | null;
}

export interface PullRequest {
  id: string;
  title: string;
  description: string | null;
  status: PrStatus;
  requiredApprovals: number;
  approvals: number;
  currentVersion: number;
  author: PersonRef;
  reviewers: Reviewer[];
  versionCount: number;
  commentCount: number;
  mergedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actor: { id: string | null; email: string };
  organizationId: string | null;
  metadata: unknown;
  ipAddress: string | null;
  createdAt: string;
}

export interface FeatureFlag {
  id: string;
  key: string;
  enabled: boolean;
  value: unknown;
  description: string | null;
  overrideCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Digest {
  id: string;
  organizationId: string;
  summary: string;
  stats: unknown;
  periodStart: string;
  periodEnd: string;
  read: boolean;
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}
