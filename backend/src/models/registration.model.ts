import { Prisma } from "../../generated/prisma/client.ts";
import type { RegistrationStatus } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";
import { organizerSelect } from "./organizer.model.ts";
import { isUniqueConstraintError } from "./prisma-errors.ts";

export const registrationSelect = {
  id: true,
  userId: true,
  eventId: true,
  status: true,
  qrToken: true,
  checkedInAt: true,
  checkedInBy: true,
  createdAt: true,
} satisfies Prisma.RegistrationSelect;

/** Event summary embedded in `/me/registrations` so clients need one call. */
export const myRegistrationSelect = {
  ...registrationSelect,
  event: {
    select: {
      id: true,
      name: true,
      status: true,
      startTime: true,
      endTime: true,
      location: true,
      coverUrl: true,
      trainingPoints: true,
      capacity: true,
      organizer: { select: organizerSelect },
    },
  },
} satisfies Prisma.RegistrationSelect;

export type RegistrationRecord = Prisma.RegistrationGetPayload<{
  select: typeof registrationSelect;
}>;

/**
 * Only the fields a scanner needs. Email, phone, and any other user column are
 * deliberately absent so they cannot leak into the response or a log line.
 */
export const checkInRegistrationSelect = {
  id: true,
  userId: true,
  eventId: true,
  status: true,
  checkedInAt: true,
  createdAt: true,
  user: {
    select: {
      name: true,
      studentProfile: { select: { studentId: true, className: true } },
    },
  },
  event: {
    select: {
      id: true,
      name: true,
      status: true,
      startTime: true,
      trainingPoints: true,
      organizer: { select: organizerSelect },
    },
  },
} satisfies Prisma.RegistrationSelect;

export type CheckInRegistration = Prisma.RegistrationGetPayload<{
  select: typeof checkInRegistrationSelect;
}>;

export type MyRegistrationRecord = Prisma.RegistrationGetPayload<{
  select: typeof myRegistrationSelect;
}>;

export type RegistrationWriteData = {
  status: RegistrationStatus;
  qrToken: string | null;
  checkedInAt: Date | null;
  checkedInBy: number | null;
  createdAt: Date;
};

export function findRegistrationById(
  id: number,
  db: Prisma.TransactionClient = prisma,
) {
  return db.registration.findUnique({ where: { id }, select: registrationSelect });
}

export function findRegistrationByQrToken(
  qrToken: string,
  db: Prisma.TransactionClient = prisma,
) {
  return db.registration.findUnique({
    where: { qrToken },
    select: checkInRegistrationSelect,
  });
}

/**
 * Conditional write: only an active, not-yet-checked-in ticket changes. Zero
 * updated rows is how a concurrent scan loses the race.
 */
export function markCheckedIn(
  id: number,
  checkedInAt: Date,
  checkedInBy: number,
  db: Prisma.TransactionClient = prisma,
) {
  return db.registration.updateMany({
    where: { id, status: "REGISTERED", checkedInAt: null },
    data: { checkedInAt, checkedInBy },
  });
}

export function findRegistrationByUserAndEvent(
  userId: number,
  eventId: number,
  db: Prisma.TransactionClient = prisma,
) {
  return db.registration.findUnique({
    where: { userId_eventId: { userId, eventId } },
    select: registrationSelect,
  });
}

export function listRegistrationsByUser(
  userId: number,
  db: Prisma.TransactionClient = prisma,
) {
  return db.registration.findMany({
    where: { userId },
    select: myRegistrationSelect,
    orderBy: [{ event: { startTime: "asc" } }, { id: "asc" }],
  });
}

/** Seat holders only; WAITLISTED rows never consume capacity. */
export function countRegistered(
  eventId: number,
  db: Prisma.TransactionClient = prisma,
) {
  return db.registration.count({ where: { eventId, status: "REGISTERED" } });
}

/** Waitlist position = older WAITLISTED rows + 1, ordered by (created_at, id). */
export function countOlderWaitlisted(
  eventId: number,
  newer: { createdAt: Date; id: number },
  db: Prisma.TransactionClient = prisma,
) {
  return db.registration.count({
    where: {
      eventId,
      status: "WAITLISTED",
      OR: [
        { createdAt: { lt: newer.createdAt } },
        { createdAt: newer.createdAt, id: { lt: newer.id } },
      ],
    },
  });
}

export function findOldestWaitlisted(
  eventId: number,
  db: Prisma.TransactionClient = prisma,
) {
  return db.registration.findFirst({
    where: { eventId, status: "WAITLISTED" },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true },
  });
}

export function createRegistration(
  userId: number,
  eventId: number,
  data: RegistrationWriteData,
  db: Prisma.TransactionClient = prisma,
) {
  return db.registration.create({
    data: { userId, eventId, ...data },
    select: registrationSelect,
  });
}

export function updateRegistration(
  id: number,
  data: RegistrationWriteData,
  db: Prisma.TransactionClient = prisma,
) {
  return db.registration.update({
    where: { id },
    data,
    select: registrationSelect,
  });
}

export function markCancelled(id: number, db: Prisma.TransactionClient = prisma) {
  return db.registration.update({
    where: { id },
    data: { status: "CANCELLED", qrToken: null, checkedInAt: null, checkedInBy: null },
    select: registrationSelect,
  });
}

export function markRegistered(
  id: number,
  qrToken: string,
  db: Prisma.TransactionClient = prisma,
) {
  return db.registration.update({
    where: { id },
    data: { status: "REGISTERED", qrToken },
    select: registrationSelect,
  });
}

/**
 * Two concurrent registrations for the same student can still lose the unique
 * `(user_id, event_id)` race. Only that constraint means ALREADY_REGISTERED; a
 * surprise unique violation (for example a QR token collision) stays a 500.
 */
export function listRegistrationsByEvent(eventId: number) {
  return prisma.registration.findMany({
    where: { eventId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      status: true,
      checkedInAt: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          studentProfile: { select: { studentId: true, className: true } },
        },
      },
    },
  });
}

export function isDuplicateRegistrationError(error: unknown): boolean {
  return isUniqueConstraintError(error, "user_id", "userid", "event_id", "eventid");
}
