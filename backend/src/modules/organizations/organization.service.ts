import crypto from "node:crypto";
import { RoleName } from "@prisma/client";

import * as orgRepository from "./organization.repository";
import * as flagRepository from "../feature-flags/flag.repository";
import { FlagKey } from "../feature-flags/flag.constants";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  BadRequestError,
} from "../../common/errors";
import { ROLE_RANK } from "./organization.types";
import type {
  ActorContext,
  IncomingInvitationDto,
  InvitationDto,
  MemberDto,
  OrganizationDto,
} from "./organization.types";
import type {
  CreateOrganizationInput,
  InviteMemberInput,
  ChangeRoleInput,
} from "./organization.validation";

/**
 * organization.service.ts — org-management business logic AND the row-level
 * authorization decisions the RBAC middleware can't make (see the block comment
 * on each mutating function). Knows nothing about HTTP.
 */

const INVITE_TTL_DAYS = 7;

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `${base || "org"}-${crypto.randomBytes(3).toString("hex")}`;
}

async function requireRoleId(name: RoleName): Promise<string> {
  const role = await orgRepository.findRoleByName(name);
  if (!role) {
    // Roles are seeded once; a missing role is a setup error, not a user error.
    throw new NotFoundError(`Role ${name} is not configured. Run the role seed.`);
  }
  return role.id;
}

// ---- Create Organization ---------------------------------------------------
// AuthZ: any authenticated user may create an org. The creator becomes OWNER —
// the only way an OWNER membership is ever minted.
export async function createOrganization(
  input: CreateOrganizationInput,
  creatorUserId: string
): Promise<OrganizationDto> {
  const ownerRoleId = await requireRoleId(RoleName.OWNER);
  const org = await orgRepository.createOrganizationWithOwner({
    name: input.name,
    slug: slugify(input.name),
    ownerUserId: creatorUserId,
    ownerRoleId,
  });

  // Provision the cross-org sharing flag (OFF by default) so it shows up in the
  // org's Feature Flags page ready to toggle. Best-effort: a failure here must
  // not fail org creation — an admin can always create the flag by hand.
  try {
    await flagRepository.createFlag({
      organizationId: org.id,
      key: FlagKey.CROSS_ORG_SHARING,
      enabled: false,
      description: "Allow sharing tickets with other organizations (read-only).",
    });
  } catch {
    // ignore — flag is optional infrastructure, not part of the org contract
  }

  return { id: org.id, name: org.name, slug: org.slug, createdAt: org.createdAt };
}

// ---- Invite Member ---------------------------------------------------------
// AuthZ (middleware): caller is OWNER or ADMIN.
// AuthZ (here): you may only grant a role strictly BELOW your own — an ADMIN
// cannot mint another ADMIN; only an OWNER can. This blocks privilege
// escalation via invitation.
export async function inviteMember(
  actor: ActorContext,
  input: InviteMemberInput
): Promise<InvitationDto> {
  assertCanGrantRole(actor, input.role);

  // Invite by email — the invitee need NOT have an account yet. If they open the
  // invite link without one, they register through it and the org is joined on
  // the way in. If they already have an account and are already a member, block
  // the duplicate.
  const existingUser = await orgRepository.findUserByEmail(input.email);
  if (existingUser) {
    const membership = await orgRepository.findMembership(
      existingUser.id,
      actor.organizationId
    );
    if (membership) throw new ConflictError("That user is already a member");
  }

  // Duplicate pending invite?
  const pending = await orgRepository.findPendingInvitation(
    actor.organizationId,
    input.email
  );
  if (pending) throw new ConflictError("An invite is already pending for that email");

  const roleId = await requireRoleId(input.role);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + INVITE_TTL_DAYS);

  const invite = await orgRepository.createInvitation({
    organizationId: actor.organizationId,
    email: input.email,
    roleId,
    token: crypto.randomBytes(32).toString("hex"),
    invitedById: actor.userId,
    expiresAt,
  });

  return {
    id: invite.id,
    email: invite.email,
    role: invite.role.name,
    token: invite.token,
    expiresAt: invite.expiresAt,
    status: invite.status,
  };
}

// ---- List My Invitations ---------------------------------------------------
// AuthZ: none beyond authentication — a user may always see the invitations
// addressed to their OWN email, across every org. This is what lets a logged-in
// member accept invites in-app instead of needing the emailed token link.
export async function listMyInvitations(email: string): Promise<IncomingInvitationDto[]> {
  const invites = await orgRepository.findPendingInvitationsByEmail(email);
  const now = Date.now();
  return invites
    .filter((i) => i.expiresAt.getTime() > now) // hide expired ones
    .map((i) => ({
      id: i.id,
      organizationId: i.organizationId,
      organizationName: i.organization.name,
      role: i.role.name,
      invitedByName: i.invitedBy.name,
      expiresAt: i.expiresAt,
    }));
}

// ---- Invite Preview (public) -----------------------------------------------
// PUBLIC (no auth): a person who received an invite link must be able to see
// what they're being invited to BEFORE they have an account. Possessing the
// token already implies they hold the link, so revealing the org name, the
// invited email, and the role leaks nothing they didn't already receive.
export async function getInvitePreview(token: string): Promise<{
  organizationName: string;
  email: string;
  role: RoleName;
  status: string;
  expired: boolean;
}> {
  const invite = await orgRepository.findInvitationByToken(token);
  if (!invite) throw new NotFoundError("Invitation is invalid or already used");
  return {
    organizationName: invite.organization.name,
    email: invite.email,
    role: invite.role.name,
    status: invite.status,
    expired: invite.expiresAt.getTime() < Date.now(),
  };
}

// ---- Accept Invite ---------------------------------------------------------
// AuthZ: the ACCEPTING user must be authenticated and their email must match the
// invitation's email. Ownership of this action belongs to the invitee, not to
// any org role — they aren't a member yet.

/** By opaque token (from the emailed invite link). */
export async function acceptInvite(
  token: string,
  accepterUserId: string
): Promise<{ organizationId: string; role: RoleName }> {
  const invite = await orgRepository.findInvitationByToken(token);
  return finalizeAccept(invite, accepterUserId);
}

/** By invitation id — used by the in-app "invitations waiting for me" list,
 *  where the invitee has no token but is signed in as the addressed user. */
export async function acceptInvitation(
  invitationId: string,
  accepterUserId: string
): Promise<{ organizationId: string; role: RoleName }> {
  const invite = await orgRepository.findInvitationById(invitationId);
  return finalizeAccept(invite, accepterUserId);
}

type LoadedInvitation = Awaited<ReturnType<typeof orgRepository.findInvitationByToken>>;

/** Shared validation + membership creation for both accept paths. The email
 *  check is the real gate: whether reached by token or by id, you can only
 *  accept an invitation addressed to your own account. */
async function finalizeAccept(
  invite: LoadedInvitation,
  accepterUserId: string
): Promise<{ organizationId: string; role: RoleName }> {
  if (!invite || invite.status !== "PENDING") {
    throw new NotFoundError("Invitation is invalid or already used");
  }
  if (invite.expiresAt.getTime() < Date.now()) {
    throw new BadRequestError("Invitation has expired");
  }

  const user = await orgRepository.findUserById(accepterUserId);
  if (!user) throw new NotFoundError("User not found");
  if (user.email !== invite.email) {
    throw new ForbiddenError("This invitation was sent to a different email");
  }

  const alreadyMember = await orgRepository.findMembership(
    accepterUserId,
    invite.organizationId
  );
  if (alreadyMember) throw new ConflictError("You are already a member");

  await orgRepository.acceptInvitationTx({
    invitationId: invite.id,
    userId: accepterUserId,
    organizationId: invite.organizationId,
    roleId: invite.roleId,
  });

  return { organizationId: invite.organizationId, role: invite.role.name };
}

// ---- Organization directory ------------------------------------------------
// A flat list of all orgs (id/name/slug) so a user can pick a target to share a
// ticket with. Authentication-only: it exposes just non-sensitive handles, the
// same identifiers already used for org switching.
export async function listDirectory(): Promise<
  { id: string; name: string; slug: string }[]
> {
  return orgRepository.listAllOrganizations();
}

// ---- List Members ----------------------------------------------------------
// AuthZ (middleware): caller is any member of the org.
export async function listMembers(organizationId: string): Promise<MemberDto[]> {
  const memberships = await orgRepository.listMembers(organizationId);
  return memberships.map((m) => ({
    userId: m.userId,
    name: m.user.name,
    email: m.user.email,
    role: m.role.name,
    joinedAt: m.createdAt,
  }));
}

// ---- Remove Member ---------------------------------------------------------
// AuthZ (middleware): caller is OWNER or ADMIN.
// AuthZ (here):
//   • a member may remove THEMSELVES (leave), except the OWNER, who must
//     transfer ownership first;
//   • otherwise the actor must strictly outrank the target, so an ADMIN cannot
//     remove another ADMIN or the OWNER, and the OWNER can never be removed.
export async function removeMember(
  actor: ActorContext,
  targetUserId: string
): Promise<void> {
  const target = await orgRepository.findMembership(targetUserId, actor.organizationId);
  if (!target) throw new NotFoundError("Member not found");

  const isSelf = targetUserId === actor.userId;

  if (isSelf) {
    if (target.role.name === RoleName.OWNER) {
      throw new ForbiddenError("Owner must transfer ownership before leaving");
    }
  } else {
    assertOutranks(actor, target.role.name);
  }

  await orgRepository.deleteMembership(target.id);
}

// ---- Change Role -----------------------------------------------------------
// AuthZ (middleware): caller is OWNER or ADMIN.
// AuthZ (here):
//   • you cannot change your OWN role (prevents self-escalation / self-lockout);
//   • you cannot change the OWNER's role (ownership moves via transfer only);
//   • you must strictly outrank the target; and
//   • the new role must be strictly below you (an ADMIN can't promote anyone to
//     ADMIN). OWNER is rejected at validation.
export async function changeMemberRole(
  actor: ActorContext,
  targetUserId: string,
  input: ChangeRoleInput
): Promise<MemberDto> {
  if (targetUserId === actor.userId) {
    throw new ForbiddenError("You cannot change your own role");
  }

  const target = await orgRepository.findMembership(targetUserId, actor.organizationId);
  if (!target) throw new NotFoundError("Member not found");

  if (target.role.name === RoleName.OWNER) {
    throw new ForbiddenError("The owner's role cannot be changed here");
  }

  assertOutranks(actor, target.role.name);
  assertCanGrantRole(actor, input.role);

  const roleId = await requireRoleId(input.role);
  await orgRepository.updateMembershipRole(target.id, roleId);

  const user = await orgRepository.findUserById(targetUserId);
  return {
    userId: targetUserId,
    name: user?.name ?? "",
    email: user?.email ?? "",
    role: input.role,
    joinedAt: target.createdAt,
  };
}

// ---- Shared authorization guards ------------------------------------------

/** Actor must strictly outrank the target role (platform admin has ∞ rank). */
function assertOutranks(actor: ActorContext, targetRole: RoleName): void {
  if (actor.rank <= ROLE_RANK[targetRole]) {
    throw new ForbiddenError("You cannot act on a member at your level or above");
  }
}

/** You may only grant a role strictly below your own, and never OWNER. */
function assertCanGrantRole(actor: ActorContext, role: RoleName): void {
  if (role === RoleName.OWNER) {
    throw new ForbiddenError("OWNER cannot be assigned");
  }
  if (ROLE_RANK[role] >= actor.rank) {
    throw new ForbiddenError("You cannot grant a role at your level or above");
  }
}
