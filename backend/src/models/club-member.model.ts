import { Prisma } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";
import { ApiError } from "../middlewares/error-handler.ts";

const membershipSelect = {
  id: true,
  clubId: true,
  userId: true,
  status: true,
  position: true,
  joinedAt: true,
  leftAt: true,
} satisfies Prisma.ClubMemberSelect;

const memberDetailSelect = {
  ...membershipSelect,
  user: {
    select: {
      id: true,
      name: true,
      studentProfile: { select: { studentId: true, className: true } },
    },
  },
} satisfies Prisma.ClubMemberSelect;

const clubBriefSelect = {
  id: true,
  name: true,
  logoUrl: true,
  status: true,
} satisfies Prisma.ClubSelect;

export type MembershipRow = Prisma.ClubMemberGetPayload<{ select: typeof membershipSelect }>;
export type MemberDetailRow = Prisma.ClubMemberGetPayload<{ select: typeof memberDetailSelect }>;

/**
 * `position` alone is not authorization: it defaults to MEMBER but is never
 * cleared when someone leaves, and an applicant can already hold a position.
 * Authority requires ACTIVE status *and* an officer/owner position.
 */
export function isManagerPosition(position: Prisma.ClubMemberGetPayload<object>["position"]) {
  return position === "OFFICER" || position === "OWNER";
}

export function findMembership(clubId: number, userId: number, db: Prisma.TransactionClient = prisma) {
  return db.clubMember.findUnique({
    where: { clubId_userId: { clubId, userId } },
    select: membershipSelect,
  });
}

/**
 * Throws 403 unless the caller is an ACTIVE officer or owner of this club.
 * The caller is responsible for the 404 club check first; this function cannot
 * distinguish "club missing" from "no membership" and must not guess.
 */
export async function assertClubManager(
  clubId: number,
  userId: number,
  db: Prisma.TransactionClient = prisma,
): Promise<MembershipRow> {
  const membership = await findMembership(clubId, userId, db);

  if (!membership || membership.status !== "ACTIVE" || !isManagerPosition(membership.position)) {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Only an active officer or owner of this club can perform this action",
    );
  }

  return membership;
}

/**
 * `(club_id, user_id)` is unique, so a former member cannot get a second row.
 * A LEFT row is reset in place; inserting instead would raise P2002 forever.
 */
export async function requestToJoin(
  clubId: number,
  userId: number,
  db: Prisma.TransactionClient = prisma,
): Promise<MembershipRow> {
  const existing = await findMembership(clubId, userId, db);

  if (existing && existing.status !== "LEFT") {
    throw new ApiError(409, "ALREADY_MEMBER", "You already have a pending or active membership");
  }

  try {
    if (existing) {
      return await db.clubMember.update({
        where: { clubId_userId: { clubId, userId } },
        data: { status: "PENDING", position: "MEMBER", joinedAt: null, leftAt: null },
        select: membershipSelect,
      });
    }

    return await db.clubMember.create({
      data: { clubId, userId },
      select: membershipSelect,
    });
  } catch (error) {
    // Two taps can both pass the read above; the unique index is the real guard.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(409, "ALREADY_MEMBER", "You already have a pending or active membership");
    }
    throw error;
  }
}

export function listMembers(
  clubId: number,
  { status, skip, take }: { status: Prisma.ClubMemberGetPayload<object>["status"]; skip: number; take: number },
  db: Prisma.TransactionClient = prisma,
) {
  const where: Prisma.ClubMemberWhereInput = { clubId, status };

  return db.$transaction([
    db.clubMember.findMany({
      where,
      select: memberDetailSelect,
      orderBy: { id: "asc" },
      skip,
      take,
    }),
    db.clubMember.count({ where }),
  ]);
}

export function listMembershipsForUser(userId: number, db: Prisma.TransactionClient = prisma) {
  return db.clubMember.findMany({
    where: { userId, status: { in: ["PENDING", "ACTIVE"] } },
    select: { ...membershipSelect, club: { select: clubBriefSelect } },
    orderBy: [{ status: "asc" }, { id: "asc" }],
  });
}

export async function listActiveClubIdsForUser(
  userId: number,
  db: Prisma.TransactionClient = prisma,
): Promise<number[]> {
  const rows = await db.clubMember.findMany({
    where: { userId, status: "ACTIVE" },
    select: { clubId: true },
  });
  return rows.map((row) => row.clubId);
}

/**
 * A conditional update, not read-then-write: `status: PENDING` in the `where`
 * makes MySQL decide the winner, so two officers approving at once cannot both
 * succeed. A count of 0 means the row is no longer pending.
 */
export async function decideMembership(
  clubId: number,
  userId: number,
  action: "APPROVE" | "REJECT",
  db: Prisma.TransactionClient = prisma,
): Promise<MembershipRow> {
  const data: Prisma.ClubMemberUpdateManyMutationInput =
    action === "APPROVE"
      ? { status: "ACTIVE", joinedAt: new Date() }
      : { status: "LEFT", leftAt: new Date() };

  const result = await db.clubMember.updateMany({
    where: { clubId, userId, status: "PENDING" },
    data,
  });

  if (result.count === 0) {
    throw new ApiError(409, "NOT_PENDING", "This membership is not pending approval");
  }

  const updated = await findMembership(clubId, userId, db);
  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Membership not found");
  }

  return updated;
}

/**
 * Self-service leave. Only an ACTIVE row can be left: a PENDING application is
 * still awaiting a decision, and a LEFT row has nothing to do. The conditional
 * write closes the race with an officer deciding the same row.
 */
export async function leaveMembership(
  clubId: number,
  userId: number,
  db: Prisma.TransactionClient = prisma,
): Promise<MembershipRow> {
  const existing = await findMembership(clubId, userId, db);

  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "You are not a member of this club");
  }
  if (existing.status !== "ACTIVE") {
    throw new ApiError(409, "NOT_ACTIVE_MEMBER", "Only an active membership can be left");
  }

  const result = await db.clubMember.updateMany({
    where: { clubId, userId, status: "ACTIVE" },
    data: { status: "LEFT", leftAt: new Date() },
  });

  if (result.count === 0) {
    throw new ApiError(409, "NOT_ACTIVE_MEMBER", "Only an active membership can be left");
  }

  const updated = await findMembership(clubId, userId, db);
  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Membership not found");
  }

  return updated;
}
