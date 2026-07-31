import * as sharingRepository from "./sharing.repository";
import type { ShareWithPartnerRow } from "./sharing.repository";
import * as ticketRepository from "../tickets/ticket.repository";
import * as orgRepository from "../organizations/organization.repository";
import * as flagService from "../feature-flags/flag.service";
import { FlagKey } from "../feature-flags/flag.constants";
import { toTicketDto } from "../tickets/ticket.service";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../common/errors";
import type { ActorContext } from "../organizations/organization.types";
import type { ShareTicketInput } from "./sharing.validation";
import type { ShareDto, SharedTicketDto } from "./sharing.types";

/**
 * sharing.service.ts — cross-org ticket sharing (simple direct-share model).
 *
 * The whole capability is gated by the `cross_org_sharing` feature flag: if it
 * resolves off for the caller, sharing is forbidden. This is the server-side
 * half of the flag → UI story (the client disables the Share control too, but
 * the gate here is what actually enforces it).
 */

function toShareDto(row: ShareWithPartnerRow): ShareDto {
  return {
    id: row.id,
    partnerOrgId: row.partnerOrgId,
    partnerOrgName: row.partnerOrg.name,
    sharedByName: row.sharedBy.name,
    sharedAt: row.createdAt,
  };
}

async function assertSharingEnabled(actor: ActorContext): Promise<void> {
  const enabled = await flagService.isEnabledForUser(
    actor.organizationId,
    actor.userId,
    FlagKey.CROSS_ORG_SHARING
  );
  if (!enabled) {
    throw new ForbiddenError("Cross-org sharing is disabled for this organization");
  }
}

// ---- Share a ticket --------------------------------------------------------
// AuthZ (middleware): caller can update tickets in the owner org.
// AuthZ (here): the feature flag must be on, the ticket must belong to the
// owner org (BOLA gate), and you can't share a ticket back to its own org.
export async function shareTicket(
  actor: ActorContext,
  ticketId: string,
  input: ShareTicketInput
): Promise<ShareDto> {
  await assertSharingEnabled(actor);

  if (input.partnerOrgId === actor.organizationId) {
    throw new BadRequestError("A ticket can't be shared with its own organization");
  }

  const ticket = await ticketRepository.findTicketById(ticketId, actor.organizationId);
  if (!ticket) throw new NotFoundError("Ticket not found");

  const partner = await orgRepository.findOrganizationById(input.partnerOrgId);
  if (!partner) throw new NotFoundError("Target organization not found");

  const existing = await sharingRepository.findActiveTicketShare(
    actor.organizationId,
    input.partnerOrgId,
    ticketId
  );
  if (existing) throw new ConflictError("This ticket is already shared with that organization");

  const connection = await sharingRepository.ensureAcceptedConnection(
    actor.organizationId,
    input.partnerOrgId,
    actor.userId
  );

  const share = await sharingRepository.createTicketShare({
    connectionId: connection.id,
    ownerOrgId: actor.organizationId,
    partnerOrgId: input.partnerOrgId,
    ticketId,
    sharedById: actor.userId,
  });

  return toShareDto(share);
}

// ---- Revoke a share --------------------------------------------------------
// AuthZ (here): only the OWNER org (the one that created the share) can revoke.
export async function revokeShare(actor: ActorContext, shareId: string): Promise<void> {
  const share = await sharingRepository.findShareById(shareId);
  if (!share || share.revokedAt) throw new NotFoundError("Share not found");
  if (share.ownerOrgId !== actor.organizationId) {
    throw new ForbiddenError("You can only revoke shares your organization created");
  }
  await sharingRepository.revokeShare(shareId);
}

// ---- List a ticket's shares (owner side) -----------------------------------
export async function listTicketShares(
  organizationId: string,
  ticketId: string
): Promise<ShareDto[]> {
  const ticket = await ticketRepository.findTicketById(ticketId, organizationId);
  if (!ticket) throw new NotFoundError("Ticket not found");
  const rows = await sharingRepository.listSharesForTicket(organizationId, ticketId);
  return rows.map(toShareDto);
}

// ---- Tickets shared INTO my org (partner side, read-only) -------------------
export async function listSharedWithOrg(organizationId: string): Promise<SharedTicketDto[]> {
  const rows = await sharingRepository.listTicketsSharedWithOrg(organizationId);
  return rows
    .filter((r) => r.ticket !== null)
    .map((r) => ({
      shareId: r.id,
      ownerOrgId: r.ownerOrgId,
      ownerOrgName: r.ownerOrg.name,
      sharedAt: r.createdAt,
      ticket: toTicketDto(r.ticket!),
    }));
}
