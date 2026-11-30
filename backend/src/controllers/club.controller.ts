import type { RequestHandler } from "express";
import { ApiError } from "../middlewares/error-handler.ts";
import {
  assertClubManager,
  decideMembership,
  findMembership,
  isManagerPosition,
  leaveMembership,
  listMembers,
  listMembershipsForUser,
  requestToJoin,
  type MembershipRow,
} from "../models/club-member.model.ts";
import {
  findApprovedClubs,
  findClubById,
  setClubLogo,
  toClubDetail,
  toClubSummary,
} from "../models/club.model.ts";
import {
  buildPaginationMeta,
  toPrismaPagination,
} from "../validators/pagination.ts";
import type {
  ClubIdParams,
  ListClubsQuery,
  ListMembersQuery,
  MemberDecisionInput,
  MembershipParams,
} from "../validators/club.ts";

/**
 * D-PERM (docs/api-contract.md): every interactive club response carries the
 * caller's own permissions, so the frontend never infers them from `role`.
 * Anonymous callers get `null`; signed-in callers get a block either way.
 */
function toViewer(membership: MembershipRow | null) {
  if (!membership) {
    return { canManage: false, myMembership: null };
  }

  return {
    canManage: membership.status === "ACTIVE" && isManagerPosition(membership.position),
    myMembership: {
      id: membership.id,
      status: membership.status,
      position: membership.position,
    },
  };
}

/** `GET /api/v1/clubs` — public, approved clubs only. */
export const listClubs: RequestHandler = async (req, res) => {
  const query = req.query as unknown as ListClubsQuery;
  const [rows, total] = await findApprovedClubs({
    search: query.search,
    ...toPrismaPagination(query),
  });

  res.status(200).json({
    data: rows.map(toClubSummary),
    meta: buildPaginationMeta(query, total),
  });
};

/**
 * `GET /api/v1/clubs/:id` — public. An unapproved club is invisible to anyone
 * who is not already an active member or an admin, so its existence is not
 * confirmed to outsiders.
 */
export const getClub: RequestHandler = async (req, res) => {
  const { id } = req.params as unknown as ClubIdParams;
  const club = await findClubById(id);
  if (!club) {
    throw new ApiError(404, "NOT_FOUND", "Club not found");
  }

  const membership = req.auth ? await findMembership(id, req.auth.id) : null;
  const viewer = req.auth ? toViewer(membership) : null;
  const isActiveMember = membership?.status === "ACTIVE";
  const isAdmin = req.auth?.role === "ADMIN";

  if (club.status !== "APPROVED" && !isActiveMember && !isAdmin) {
    throw new ApiError(404, "NOT_FOUND", "Club not found");
  }

  res.status(200).json({ data: { ...toClubDetail(club), viewer } });
};

/** `GET /api/v1/me/clubs` — authenticated; current memberships only. */
export const getMyClubs: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }

  const rows = await listMembershipsForUser(req.auth.id);

  res.status(200).json({
    data: rows.map(({ club, ...membership }) => ({ ...membership, club })),
  });
};

/** `POST /api/v1/clubs/:id/join` — STUDENT only, creates or resets a PENDING row. */
export const joinClub: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }

  const { id } = req.params as unknown as ClubIdParams;
  const club = await findClubById(id);
  if (!club) {
    throw new ApiError(404, "NOT_FOUND", "Club not found");
  }
  if (club.status !== "APPROVED") {
    throw new ApiError(422, "CLUB_NOT_APPROVED", "This club is not open for membership yet");
  }

  const membership = await requestToJoin(id, req.auth.id);

  res.status(201).json({
    data: {
      id: membership.id,
      status: membership.status,
      position: membership.position,
    },
  });
};

/**
 * `PATCH /api/v1/clubs/:id` — the club logo. An ADMIN passes everywhere; anyone
 * else must be an ACTIVE owner or officer of that club. `logoUrl: null` clears
 * the logo, the same rule as the avatar.
 */
export const updateClubLogo: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }

  const { id } = req.params as unknown as ClubIdParams;
  const body = req.body as { logoUrl: string | null };

  const club = await findClubById(id);
  if (!club) {
    throw new ApiError(404, "NOT_FOUND", "Club not found");
  }

  if (req.auth.role !== "ADMIN") {
    await assertClubManager(id, req.auth.id);
  }

  const updated = await setClubLogo(id, body.logoUrl);

  res.status(200).json({ data: updated });
};

/**
 * `GET /api/v1/clubs/:id/members` — public for the ACTIVE roster, complete for
 * that club's managers. Anonymous and non-manager callers never receive student
 * IDs or class names, and may not filter by another status.
 */
export const listClubMembers: RequestHandler = async (req, res) => {
  const { id } = req.params as unknown as ClubIdParams;
  const query = req.query as unknown as ListMembersQuery;

  const club = await findClubById(id);
  if (!club) {
    throw new ApiError(404, "NOT_FOUND", "Club not found");
  }

  const membership = req.auth ? await findMembership(id, req.auth.id) : null;
  const isManager =
    membership?.status === "ACTIVE" && isManagerPosition(membership.position);

  // An unapproved club keeps its 404 for outsiders, exactly like GET /clubs/:id.
  if (!isManager && club.status !== "APPROVED") {
    throw new ApiError(404, "NOT_FOUND", "Club not found");
  }
  if (!isManager && query.status !== "ACTIVE") {
    throw new ApiError(403, "FORBIDDEN", "Only ACTIVE members are public");
  }

  const [rows, total] = await listMembers(id, {
    status: query.status,
    ...toPrismaPagination(query),
  });

  res.status(200).json({
    data: rows.map(({ user, ...member }) =>
      isManager
        ? {
            userId: user.id,
            name: user.name,
            studentId: user.studentProfile?.studentId ?? null,
            className: user.studentProfile?.className ?? null,
            status: member.status,
            position: member.position,
            joinedAt: member.joinedAt,
          }
        : {
            userId: user.id,
            name: user.name,
            status: member.status,
            position: member.position,
            joinedAt: member.joinedAt,
          },
    ),
    meta: buildPaginationMeta(query, total),
  });
};

/**
 * `DELETE /api/v1/clubs/:id/membership` — the caller leaves their own
 * membership. Officers cannot remove other people through this route; that is
 * the management decision endpoint.
 */
export const leaveClub: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }

  const { id } = req.params as unknown as ClubIdParams;
  const club = await findClubById(id);
  if (!club) {
    throw new ApiError(404, "NOT_FOUND", "Club not found");
  }

  const updated = await leaveMembership(id, req.auth.id);

  res.status(200).json({
    data: { status: updated.status, leftAt: updated.leftAt },
  });
};

/**
 * `PATCH /api/v1/clubs/:id/members/:userId` — officer/owner of that club only.
 * The manager check runs before the target lookup: a non-manager should not be
 * able to probe whether a given user belongs to this club.
 */
export const decideClubMember: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }

  const { id, userId } = req.params as unknown as MembershipParams;
  const body = req.body as MemberDecisionInput;

  const club = await findClubById(id);
  if (!club) {
    throw new ApiError(404, "NOT_FOUND", "Club not found");
  }

  await assertClubManager(id, req.auth.id);

  const target = await findMembership(id, userId);
  if (!target) {
    throw new ApiError(404, "NOT_FOUND", "This user has no membership in the club");
  }

  const updated = await decideMembership(id, userId, body.action);

  res.status(200).json({
    data: {
      userId,
      status: updated.status,
      position: updated.position,
      joinedAt: updated.joinedAt,
      leftAt: updated.leftAt,
    },
  });
};
