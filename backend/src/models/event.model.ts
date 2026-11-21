import { Prisma } from "../../generated/prisma/client.ts";
import type { EventStatus } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";
import { organizerSelect } from "./organizer.model.ts";

export const PUBLIC_EVENT_STATUSES = ["PUBLISHED", "ONGOING"] as const;

export const eventSelect = {
  id: true,
  name: true,
  description: true,
  coverUrl: true,
  speaker: true,
  status: true,
  startTime: true,
  endTime: true,
  location: true,
  trainingPoints: true,
  capacity: true,
  registrationDeadline: true,
  createdAt: true,
  organizer: { select: organizerSelect },
} satisfies Prisma.EventSelect;

export type EventRecord = Prisma.EventGetPayload<{ select: typeof eventSelect }>;

export type EventWriteData = {
  name: string;
  description: string | null;
  coverUrl: string | null;
  speaker: string | null;
  startTime: Date;
  endTime: Date;
  location: string;
  trainingPoints: number;
  capacity: number;
  registrationDeadline: Date;
};

export type EventCounts = {
  registeredCount: number;
  waitlistCount: number;
};

const EMPTY_COUNTS: EventCounts = { registeredCount: 0, waitlistCount: 0 };

export function listPublicEvents(
  { search, skip, take }: { search?: string; skip: number; take: number },
  db: Prisma.TransactionClient = prisma,
) {
  const where: Prisma.EventWhereInput = {
    status: { in: [...PUBLIC_EVENT_STATUSES] },
    ...(search ? { name: { contains: search } } : {}),
  };

  return db.$transaction([
    db.event.findMany({
      where,
      select: eventSelect,
      orderBy: { startTime: "asc" },
      skip,
      take,
    }),
    db.event.count({ where }),
  ]);
}

export function findEventById(id: number, db: Prisma.TransactionClient = prisma) {
  return db.event.findUnique({ where: { id }, select: eventSelect });
}

/** Organizer-facing list: every status, newest start first. */
export function listEventsByOrganizers(
  {
    organizerIds,
    status,
    skip,
    take,
  }: {
    organizerIds: number[];
    status?: EventStatus;
    skip: number;
    take: number;
  },
  db: Prisma.TransactionClient = prisma,
) {
  const where: Prisma.EventWhereInput = {
    organizerId: { in: organizerIds },
    ...(status ? { status } : {}),
  };

  return db.$transaction([
    db.event.findMany({
      where,
      select: eventSelect,
      orderBy: { startTime: "desc" },
      skip,
      take,
    }),
    db.event.count({ where }),
  ]);
}

/** Columns needed to decide a registration, read under the row lock. */
export type LockedEventRow = {
  id: number;
  status: EventStatus;
  capacity: number;
  registrationDeadline: Date;
};

/**
 * Locks one event row for the rest of the transaction. Registration,
 * cancellation, and waitlist promotion all call this as their first statement:
 * MySQL REPEATABLE READ fixes a transaction's snapshot at its first plain read,
 * so locking before counting keeps the capacity check current instead of
 * serving a stale snapshot. Keep this the first query in every transaction.
 */
export function lockEventRow(
  id: number,
  db: Prisma.TransactionClient,
): Promise<LockedEventRow[]> {
  return db.$queryRaw<LockedEventRow[]>`
    SELECT id, status, capacity, registration_deadline AS registrationDeadline
    FROM events
    WHERE id = ${id}
    FOR UPDATE
  `;
}

export function createEvent(
  organizerId: number,
  data: EventWriteData,
  db: Prisma.TransactionClient = prisma,
) {
  return db.event.create({
    data: { ...data, organizerId, status: "DRAFT" },
    select: eventSelect,
  });
}

export function updateDraftEvent(
  id: number,
  data: Partial<EventWriteData>,
  db: Prisma.TransactionClient = prisma,
) {
  return db.event.update({
    where: { id },
    data,
    select: eventSelect,
  });
}

export function setEventStatus(
  id: number,
  status: "PUBLISHED" | "CANCELLED",
  db: Prisma.TransactionClient = prisma,
) {
  return db.event.update({
    where: { id },
    data: { status },
    select: eventSelect,
  });
}

export async function getEventCounts(
  eventIds: number[],
  db: Prisma.TransactionClient = prisma,
): Promise<Map<number, EventCounts>> {
  if (eventIds.length === 0) {
    return new Map();
  }

  const rows = await db.registration.groupBy({
    by: ["eventId", "status"],
    where: {
      eventId: { in: eventIds },
      status: { in: ["REGISTERED", "WAITLISTED"] },
    },
    _count: { _all: true },
  });

  const result = new Map<number, EventCounts>();
  for (const row of rows) {
    const counts = result.get(row.eventId) ?? { ...EMPTY_COUNTS };
    if (row.status === "REGISTERED") {
      counts.registeredCount = row._count._all;
    } else if (row.status === "WAITLISTED") {
      counts.waitlistCount = row._count._all;
    }
    result.set(row.eventId, counts);
  }

  return result;
}

export type EventCountsWithCheckIns = EventCounts & { checkedInCount: number };

/**
 * Counts for the organizer list: two aggregate queries for the whole page,
 * never one query per event.
 */
export async function getEventCountsWithCheckIns(
  eventIds: number[],
  db: Prisma.TransactionClient = prisma,
): Promise<Map<number, EventCountsWithCheckIns>> {
  if (eventIds.length === 0) {
    return new Map();
  }

  const [statusRows, checkedInRows] = await Promise.all([
    db.registration.groupBy({
      by: ["eventId", "status"],
      where: {
        eventId: { in: eventIds },
        status: { in: ["REGISTERED", "WAITLISTED"] },
      },
      _count: { _all: true },
    }),
    db.registration.groupBy({
      by: ["eventId"],
      where: { eventId: { in: eventIds }, checkedInAt: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const result = new Map<number, EventCountsWithCheckIns>();
  const entry = (eventId: number) => {
    let counts = result.get(eventId);
    if (!counts) {
      counts = { registeredCount: 0, waitlistCount: 0, checkedInCount: 0 };
      result.set(eventId, counts);
    }
    return counts;
  };

  for (const row of statusRows) {
    const counts = entry(row.eventId);
    if (row.status === "REGISTERED") {
      counts.registeredCount = row._count._all;
    } else if (row.status === "WAITLISTED") {
      counts.waitlistCount = row._count._all;
    }
  }
  for (const row of checkedInRows) {
    entry(row.eventId).checkedInCount = row._count._all;
  }

  return result;
}
