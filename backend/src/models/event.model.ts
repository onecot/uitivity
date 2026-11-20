import { Prisma } from "../../generated/prisma/client.ts";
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
