import type { TicketDto } from "../tickets/ticket.types";

/**
 * sharing.types.ts — vocabulary for cross-org ticket sharing.
 *
 * This is the SIMPLE direct-share model: an org shares one ticket to another
 * org, whose members then get a READ-ONLY view of it. A share is backed by an
 * OrgConnection row (auto-created + auto-accepted behind the scenes) so the
 * schema's FK holds, but there is no user-facing connection handshake.
 */

/** Owner-side view: "who have I shared this ticket with?" */
export interface ShareDto {
  id: string;
  partnerOrgId: string;
  partnerOrgName: string;
  sharedByName: string;
  sharedAt: Date;
}

/** Partner-side view: a ticket another org shared INTO mine (read-only). */
export interface SharedTicketDto {
  shareId: string;
  ownerOrgId: string;
  ownerOrgName: string;
  sharedAt: Date;
  ticket: TicketDto;
}
