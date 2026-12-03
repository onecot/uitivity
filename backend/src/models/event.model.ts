import { Prisma } from "../../generated/prisma/client.ts";
import type { EventStatus, EventVisibility } from "../../generated/prisma/client.ts";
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
  visibility: true,
  startTime: true,
  endTime: true,
  location: true,
  trainingPoints: true,
  capacity: true,
  registrationDeadline: true,
  createdAt: true,
  sourceUrl: true,
  partnerName: true,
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
  visibility?: EventVisibility;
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
export type PublicListViewer = {
  id: number;
  isAdmin: boolean;
  activeClubIds: number[];
};

export function listPublicEvents(
  {
    search,
    tagId,
    timeframe = "all",
    sort,
    now = new Date(),
    skip,
    take,
    viewer,
  }: {
    search?: string;
    tagId?: number;
    timeframe?: EventTimeframe;
    sort?: "asc" | "desc";
    now?: Date;
    skip: number;
    take: number;
    viewer?: PublicListViewer;
  },
  db: Prisma.TransactionClient = prisma,
) {
  // An event without an end time is judged by the same estimate as `phase`.
  const estimatedCutoff = new Date(now.getTime() - PHASE_ESTIMATE_MS);
  const visibilityWhere: Prisma.EventWhereInput | undefined = viewer?.isAdmin
    ? undefined
    : {
        OR: [
          { visibility: "PUBLIC" },
          ...(viewer && viewer.activeClubIds.length > 0
            ? [{ visibility: "CLUB_MEMBERS" as const, organizer: { clubId: { in: viewer.activeClubIds } } }]
            : []),
          ...(viewer
            ? [{ visibility: "CLUB_MEMBERS" as const, managers: { some: { userId: viewer.id } } }]
            : []),
        ],
      };

  const where: Prisma.EventWhereInput = {
    status: { in: [...PUBLIC_EVENT_STATUSES] },
    ...(visibilityWhere ? { AND: [visibilityWhere] } : {}),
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
      // Newest event time first by default; callers can request `sort=asc` (e.g. soonest upcoming).
      orderBy: sort
        ? { startTime: sort }
        : timeframe === "past"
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

/**
 * Organizer-facing list: every status, newest start first. A co-manager sees
 * the same list as the unit manager, so `event_managers` is part of the filter.
 */
export function listEventsByOrganizers(
  {
    organizerIds,
    userId,
    status,
    skip,
    take,
  }: {
    organizerIds: number[];
    userId: number;
    status?: EventStatus;
    skip: number;
    take: number;
  },
  db: Prisma.TransactionClient = prisma,
) {
  const where: Prisma.EventWhereInput = {
    OR: [
      { organizerId: { in: organizerIds } },
      { managers: { some: { userId } } },
    ],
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
  visibility: EventVisibility;
  organizerId: number;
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
    SELECT id, status, visibility, organizer_id AS organizerId, capacity, registration_deadline AS registrationDeadline
    FROM events
    WHERE id = ${id}
    FOR UPDATE
  `;
}

/** Counts active/waitlisted registrations belonging to users who are not ACTIVE members of the club. */
export function countNonMemberActiveRegistrations(
  eventId: number,
  clubId: number,
  db: Prisma.TransactionClient = prisma,
) {
  return db.registration.count({
    where: {
      eventId,
      status: { in: ["REGISTERED", "WAITLISTED"] },
      user: {
        memberships: {
          none: { clubId, status: "ACTIVE" },
        },
      },
    },
  });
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

export function deleteEventById(id: number, db: Prisma.TransactionClient = prisma) {
  return db.event.delete({ where: { id }, select: { id: true } });
}

export async function updateEventWithOptionalChange(
  id: number,
  data: Partial<EventWriteData>,
  change: {
    actorId: number;
    before: { startTime: Date; endTime: Date | null; location: string };
    after: { startTime: Date; endTime: Date | null; location: string };
  } | null,
) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.event.update({
      where: { id },
      data,
      select: eventSelect,
    });
    if (change) {
      await tx.eventChange.create({
        data: {
          eventId: id,
          type: "RESCHEDULED",
          oldStart: change.before.startTime,
          newStart: change.after.startTime,
          oldEnd: change.before.endTime,
          newEnd: change.after.endTime,
          oldLocation: change.before.location,
          newLocation: change.after.location,
          createdBy: change.actorId,
        },
      });
    }
    return updated;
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

export type EventManagerUser = { id: number; name: string; email: string };

/** Co-managers of one event, oldest first so the list never reorders. */
export function listEventManagers(
  eventId: number,
  db: Prisma.TransactionClient = prisma,
): Promise<EventManagerUser[]> {
  return db.eventManager
    .findMany({
      where: { eventId },
      orderBy: { createdAt: "asc" },
      select: { user: { select: { id: true, name: true, email: true } } },
    })
    .then((rows) => rows.map((row) => row.user));
}

export function findEventManager(
  eventId: number,
  userId: number,
  db: Prisma.TransactionClient = prisma,
) {
  return db.eventManager.findUnique({
    where: { eventId_userId: { eventId, userId } },
    select: { id: true },
  });
}

export function addEventManager(
  eventId: number,
  userId: number,
  db: Prisma.TransactionClient = prisma,
) {
  return db.eventManager.create({ data: { eventId, userId }, select: { id: true } });
}

export function removeEventManager(
  eventId: number,
  userId: number,
  db: Prisma.TransactionClient = prisma,
) {
  return db.eventManager.deleteMany({ where: { eventId, userId } });
}

/** The account a co-manager invitation resolves to; it must exist first. */
export function findUserByEmail(
  email: string,
  db: Prisma.TransactionClient = prisma,
): Promise<EventManagerUser | null> {
  return db.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true },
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
