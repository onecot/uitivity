import { Prisma } from "../../generated/prisma/client.ts";
import type { EventStatus } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";
import { organizerSelect } from "./organizer.model.ts";
import { tagSelect } from "./topic.model.ts";

/**
 * Statuses the public list may show. ENDED is included on purpose: time decides
 * whether an event is upcoming, ongoing or over (the `phase` field), so a
 * finished event stays findable instead of disappearing. DRAFT and CANCELLED
 * remain hidden.
 */
export const PUBLIC_EVENT_STATUSES = ["PUBLISHED", "ONGOING", "ENDED"] as const;

/**
 * Same estimate the API uses for `phase` when the announcement has no end time:
 * two hours. Keeping the filter and the field on one rule is what makes the
 * timeframe switch agree with the "Đã diễn ra" label.
 */
export const PHASE_ESTIMATE_MS = 2 * 60 * 60 * 1000;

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
  listingType: true,
  sourceUrl: true,
  registrationUrl: true,
  partnerName: true,
  sourceChannel: true,
  sourceCheckedAt: true,
  organizer: { select: organizerSelect },
  tags: { select: { tag: { select: tagSelect } } },
} satisfies Prisma.EventSelect;

export type EventRecord = Prisma.EventGetPayload<{ select: typeof eventSelect }>;

export type EventWriteData = {
  name: string;
  description: string | null;
  coverUrl: string | null;
  speaker: string | null;
  startTime: Date;
  endTime: Date | null;
  location: string;
  trainingPoints: number;
  capacity: number | null;
  registrationDeadline: Date;
};

export type EventCounts = {
  registeredCount: number;
  waitlistCount: number;
};

const EMPTY_COUNTS: EventCounts = { registeredCount: 0, waitlistCount: 0 };

export type EventTimeframe = "upcoming" | "past" | "all";

/**
 * Public list. `timeframe: "all"` is the historical behaviour (every published
 * event, oldest start first); "past" flips the order so the most recent event
 * comes first. Listed events follow the same rules, they are just read-only.
 */
export function listPublicEvents(
  {
    search,
    tagId,
    timeframe = "all",
    now = new Date(),
    skip,
    take,
  }: {
    search?: string;
    tagId?: number;
    timeframe?: EventTimeframe;
    now?: Date;
    skip: number;
    take: number;
  },
  db: Prisma.TransactionClient = prisma,
) {
  // An event without an end time is judged by the same estimate as `phase`.
  const estimatedCutoff = new Date(now.getTime() - PHASE_ESTIMATE_MS);
  const where: Prisma.EventWhereInput = {
    status: { in: [...PUBLIC_EVENT_STATUSES] },
    ...(search ? { name: { contains: search } } : {}),
    ...(tagId ? { tags: { some: { tagId } } } : {}),
    ...(timeframe === "upcoming"
      ? {
          OR: [
            { endTime: { gte: now } },
            { endTime: null, startTime: { gte: estimatedCutoff } },
          ],
        }
      : {}),
    ...(timeframe === "past"
      ? {
          OR: [
            { endTime: { lt: now } },
            { endTime: null, startTime: { lt: estimatedCutoff } },
          ],
        }
      : {}),
  };

  return db.$transaction([
    db.event.findMany({
      where,
      select: eventSelect,
      // Newest event time first: end time for the past view, start time otherwise.
      orderBy:
        timeframe === "past"
          ? [{ endTime: "desc" }, { startTime: "desc" }]
          : { startTime: "desc" },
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
    // LISTED rows are curated links, not events anyone manages here.
    listingType: "MANAGED",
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
  listingType: "MANAGED" | "LISTED";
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
    SELECT id, status, capacity, registration_deadline AS registrationDeadline,
           listing_type AS listingType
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

/** Cancel and record the change in one transaction. */
export async function cancelEventWithChange(
  id: number,
  actorId: number,
  before: { startTime: Date; endTime: Date | null; location: string },
) {
  return prisma.$transaction(async (tx) => {
    const event = await tx.event.update({
      where: { id },
      data: { status: "CANCELLED" },
      select: eventSelect,
    });
    await tx.eventChange.create({
      data: {
        eventId: id,
        type: "CANCELLED",
        oldStart: before.startTime,
        oldEnd: before.endTime,
        oldLocation: before.location,
        createdBy: actorId,
      },
    });
    return event;
  });
}

/** Move and record the change in one transaction. */
export async function rescheduleEventWithChange(
  id: number,
  actorId: number,
  before: { startTime: Date; endTime: Date | null; location: string },
  after: { startTime: Date; endTime: Date | null; location: string },
) {
  return prisma.$transaction(async (tx) => {
    const event = await tx.event.update({
      where: { id },
      data: after,
      select: eventSelect,
    });
    await tx.eventChange.create({
      data: {
        eventId: id,
        type: "RESCHEDULED",
        oldStart: before.startTime,
        newStart: after.startTime,
        oldEnd: before.endTime,
        newEnd: after.endTime,
        oldLocation: before.location,
        newLocation: after.location,
        createdBy: actorId,
      },
    });
    return event;
  });
}

/** Newest host actions, for the detail banner. */
export function listEventChanges(eventId: number, take: number) {
  return prisma.eventChange.findMany({
    where: { eventId },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      type: true,
      oldStart: true,
      newStart: true,
      oldEnd: true,
      newEnd: true,
      oldLocation: true,
      newLocation: true,
      createdAt: true,
    },
  });
}
