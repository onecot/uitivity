import { Prisma } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";

export const organizerSelect = {
  id: true,
  type: true,
  userId: true,
  clubId: true,
  departmentId: true,
  user: { select: { id: true, name: true, avatarUrl: true } },
  club: { select: { id: true, name: true, logoUrl: true, status: true } },
  department: { select: { id: true, name: true, logoUrl: true } },
} satisfies Prisma.OrganizerSelect;

export type OrganizerRecord = Prisma.OrganizerGetPayload<{ select: typeof organizerSelect }>;

/**
 * The schema cannot express "exactly one FK", so every event write resolves an
 * existing organizer and the service validates its shape before using it.
 */
export function findOrganizerForClub(clubId: number, db: Prisma.TransactionClient = prisma) {
  return db.organizer.findFirst({
    where: { type: "CLUB", clubId },
    select: organizerSelect,
    orderBy: { id: "asc" },
  });
}

export function findOrganizerForDepartment(
  departmentId: number,
  db: Prisma.TransactionClient = prisma,
) {
  return db.organizer.findFirst({
    where: { type: "DEPARTMENT", departmentId },
    select: organizerSelect,
    orderBy: { id: "asc" },
  });
}

/** Every configured organizer; the caller filters by the actor's authority. */
export function listOrganizers(db: Prisma.TransactionClient = prisma) {
  return db.organizer.findMany({
    select: organizerSelect,
    orderBy: { id: "asc" },
  });
}
