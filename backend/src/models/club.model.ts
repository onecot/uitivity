import { Prisma } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";

/**
 * Active membership is what a member count means: pending applications and
 * people who left must not inflate it.
 */
const clubSummarySelect = {
  id: true,
  name: true,
  description: true,
  logoUrl: true,
  status: true,
  _count: { select: { members: { where: { status: "ACTIVE" } } } },
} satisfies Prisma.ClubSelect;

const clubDetailSelect = {
  ...clubSummarySelect,
  createdAt: true,
} satisfies Prisma.ClubSelect;

export type ClubSummaryRow = Prisma.ClubGetPayload<{ select: typeof clubSummarySelect }>;
export type ClubDetailRow = Prisma.ClubGetPayload<{ select: typeof clubDetailSelect }>;

export type ClubSummary = Omit<ClubSummaryRow, "_count"> & { memberCount: number };
export type ClubDetail = Omit<ClubDetailRow, "_count"> & { memberCount: number };

/** Prisma exposes the filtered count as `_count.members`; the API calls it `memberCount`. */
export function toClubSummary(row: ClubSummaryRow): ClubSummary {
  const { _count, ...club } = row;
  return { ...club, memberCount: _count.members };
}

export function toClubDetail(row: ClubDetailRow): ClubDetail {
  const { _count, ...club } = row;
  return { ...club, memberCount: _count.members };
}

/**
 * Public listing. `status: APPROVED` is not optional: `clubs.status` defaults to
 * PENDING and the schema states that only approved clubs are public, so omitting
 * the filter would expose unapproved clubs by accident.
 */
export function findApprovedClubs(
  { search, skip, take }: { search?: string; skip: number; take: number },
  db: Prisma.TransactionClient = prisma,
) {
  const where: Prisma.ClubWhereInput = {
    status: "APPROVED",
    ...(search ? { name: { contains: search } } : {}),
  };

  return db.$transaction([
    db.club.findMany({ where, select: clubSummarySelect, orderBy: { name: "asc" }, skip, take }),
    db.club.count({ where }),
  ]);
}

export function findClubById(id: number, db: Prisma.TransactionClient = prisma) {
  return db.club.findUnique({ where: { id }, select: clubDetailSelect });
}

/** The logo is the only club field a manager may edit; `null` clears it. */
export function setClubLogo(
  id: number,
  logoUrl: string | null,
  db: Prisma.TransactionClient = prisma,
) {
  return db.club.update({
    where: { id },
    data: { logoUrl },
    select: { id: true, logoUrl: true },
  });
}
