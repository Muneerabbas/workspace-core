import { ConnectionStatus, Prisma, SharedResourceType } from "@prisma/client";
import { prisma } from "../../lib/prisma";

/**
 * sharing.repository.ts — the only place the sharing module touches the DB.
 *
 * A SharedResource requires a connectionId (schema FK), but the simple share
 * model has no handshake, so `ensureAcceptedConnection` transparently upserts an
 * already-ACCEPTED OrgConnection for the org pair and reuses it for every share
 * between those two orgs.
 */

// Ticket refs mirror ticket.repository's include so the partner-side view can
// be mapped by the same ticket DTO mapper.
const sharedTicketInclude = {
  ticket: {
    include: {
      author: { select: { id: true, name: true, email: true } },
      assignee: { select: { id: true, name: true, email: true } },
      _count: { select: { comments: true } },
    },
  },
  ownerOrg: { select: { id: true, name: true } },
  sharedBy: { select: { id: true, name: true } },
} satisfies Prisma.SharedResourceInclude;

export type SharedTicketRow = Prisma.SharedResourceGetPayload<{
  include: typeof sharedTicketInclude;
}>;

const shareWithPartnerInclude = {
  partnerOrg: { select: { id: true, name: true } },
  sharedBy: { select: { id: true, name: true } },
} satisfies Prisma.SharedResourceInclude;

export type ShareWithPartnerRow = Prisma.SharedResourceGetPayload<{
  include: typeof shareWithPartnerInclude;
}>;

// ---- Connections (implicit, auto-accepted) ---------------------------------

/** Find (either direction) or create an ACCEPTED connection for the org pair. */
export async function ensureAcceptedConnection(
  ownerOrgId: string,
  partnerOrgId: string,
  requestedById: string
) {
  const existing = await prisma.orgConnection.findFirst({
    where: {
      OR: [
        { requesterOrgId: ownerOrgId, addresseeOrgId: partnerOrgId },
        { requesterOrgId: partnerOrgId, addresseeOrgId: ownerOrgId },
      ],
    },
  });

  if (existing) {
    if (existing.status !== ConnectionStatus.ACCEPTED) {
      return prisma.orgConnection.update({
        where: { id: existing.id },
        data: { status: ConnectionStatus.ACCEPTED, respondedAt: new Date() },
      });
    }
    return existing;
  }

  return prisma.orgConnection.create({
    data: {
      requesterOrgId: ownerOrgId,
      addresseeOrgId: partnerOrgId,
      status: ConnectionStatus.ACCEPTED,
      requestedById,
      respondedAt: new Date(),
    },
  });
}

// ---- Shares ----------------------------------------------------------------

export function findActiveTicketShare(
  ownerOrgId: string,
  partnerOrgId: string,
  ticketId: string
) {
  return prisma.sharedResource.findFirst({
    where: { ownerOrgId, partnerOrgId, ticketId, revokedAt: null },
  });
}

export function createTicketShare(data: {
  connectionId: string;
  ownerOrgId: string;
  partnerOrgId: string;
  ticketId: string;
  sharedById: string;
}) {
  return prisma.sharedResource.create({
    data: { ...data, resourceType: SharedResourceType.TICKET },
    include: shareWithPartnerInclude,
  });
}

export function listSharesForTicket(ownerOrgId: string, ticketId: string) {
  return prisma.sharedResource.findMany({
    where: { ownerOrgId, ticketId, revokedAt: null },
    include: shareWithPartnerInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function findShareById(id: string) {
  return prisma.sharedResource.findUnique({ where: { id } });
}

export function revokeShare(id: string) {
  return prisma.sharedResource.update({
    where: { id },
    data: { revokedAt: new Date() },
  });
}

/** Tickets another org has shared INTO this one (the read-only inbox). */
export function listTicketsSharedWithOrg(partnerOrgId: string) {
  return prisma.sharedResource.findMany({
    where: {
      partnerOrgId,
      resourceType: SharedResourceType.TICKET,
      revokedAt: null,
      ticketId: { not: null },
    },
    include: sharedTicketInclude,
    orderBy: { createdAt: "desc" },
  });
}
