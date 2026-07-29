import { PrStatus, ReviewState } from "@prisma/client";

/**
 * pr.types.ts — shared vocabulary for the pull-request module. Types only.
 */

export interface PersonRef {
  id: string;
  name: string;
  email: string;
}

export interface ReviewerDto {
  userId: string;
  name: string;
  email: string;
  state: ReviewState;
  comment: string | null;
}

export interface PullRequestDto {
  id: string;
  title: string;
  description: string | null;
  status: PrStatus;
  requiredApprovals: number;
  approvals: number; // current count of APPROVED reviews
  currentVersion: number;
  author: PersonRef;
  reviewers: ReviewerDto[];
  versionCount: number;
  commentCount: number;
  mergedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PrCommentDto {
  id: string;
  body: string;
  author: PersonRef;
  createdAt: Date;
}

export interface PrVersionDto {
  versionNumber: number;
  title: string;
  description: string | null;
  diff: string | null;
  createdBy: PersonRef;
  createdAt: Date;
}

export interface PrFilters {
  status?: PrStatus;
  authorId?: string;
  page: number;
  limit: number;
}

export interface PrListResult {
  items: PullRequestDto[];
  page: number;
  limit: number;
  total: number;
}
