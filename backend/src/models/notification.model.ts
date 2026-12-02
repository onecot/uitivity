import { Prisma } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";

/** Reads and writes that only the notification feed needs. */

export function userSettings(userId: number) {
  return prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      reminderHoursBefore: true,
      reminderRepeats: true,
      notifyNewEvents: true,
      notifyChanges: true,
      notificationsSeenAt: true,
    },
  });
}

export function updateUserSettings(
  userId: number,
  data: {
    reminderHoursBefore?: number;
    reminderRepeats?: number;
    notifyNewEvents?: boolean;
    notifyChanges?: boolean;
  },
) {
  return prisma.user.update({
    where: { id: userId },
    data,
    select: {
      reminderHoursBefore: true,
      reminderRepeats: true,
      notifyNewEvents: true,
      notifyChanges: true,
      notificationsSeenAt: true,
    },
  });
}

export function setNotificationsSeen(userId: number, seenAt: Date) {
  return prisma.user.update({ where: { id: userId }, data: { notificationsSeenAt: seenAt } });
}

/** Events the caller holds a ticket or a waitlist slot for. */
export function ticketEventIds(userId: number) {
  return prisma.registration.findMany({
    where: { userId, status: { in: ["REGISTERED", "WAITLISTED"] } },
    select: { eventId: true },
  });
}

export function eventIdsByTags(tagIds: number[]) {
  return prisma.eventTag.findMany({
    where: { tagId: { in: tagIds }, event: { visibility: "PUBLIC" } },
    select: { eventId: true },
  });
}

export function eventIdsByOrganizers(clubIds: number[], departmentIds: number[]) {
  return prisma.event.findMany({
    where: { visibility: "PUBLIC", ...organizerFilter(clubIds, departmentIds) },
    select: { id: true },
  });
}

export function internalClubEventIds(activeClubIds: number[]) {
  if (activeClubIds.length === 0) {
    return Promise.resolve([]);
  }
  return prisma.event.findMany({
    where: { visibility: "CLUB_MEMBERS", organizer: { clubId: { in: activeClubIds } } },
    select: { id: true },
  });
}

function organizerFilter(
  clubIds: number[],
  departmentIds: number[],
): Prisma.EventWhereInput {
  const or: Prisma.EventWhereInput[] = [];
  if (clubIds.length > 0) {
    or.push({ organizer: { clubId: { in: clubIds } } });
  }
  if (departmentIds.length > 0) {
    or.push({ organizer: { departmentId: { in: departmentIds } } });
  }
  return or.length > 0 ? { OR: or } : { id: { in: [] } };
}

/** Events that touch any followed topic, club or department, plus internal events of active clubs. */
export function followedEventFilter(
  tagIds: number[],
  clubIds: number[],
  departmentIds: number[],
  activeClubIds: number[] = [],
): Prisma.EventWhereInput {
  const publicOr: Prisma.EventWhereInput[] = [];
  if (tagIds.length > 0) {
    publicOr.push({ tags: { some: { tagId: { in: tagIds } } } });
  }
  if (clubIds.length > 0 || departmentIds.length > 0) {
    publicOr.push(organizerFilter(clubIds, departmentIds));
  }

  const topOr: Prisma.EventWhereInput[] = [];
  if (publicOr.length > 0) {
    topOr.push({ visibility: "PUBLIC", OR: publicOr });
  }
  if (activeClubIds.length > 0) {
    topOr.push({ visibility: "CLUB_MEMBERS", organizer: { clubId: { in: activeClubIds } } });
  }
  return topOr.length > 0 ? { OR: topOr } : { id: { in: [] } };
}

export function newFollowedEvents(
  filter: Prisma.EventWhereInput,
  since: Date,
  now: Date,
) {
  return prisma.event.findMany({
    where: {
      ...filter,
      status: { in: ["PUBLISHED", "ONGOING"] },
      startTime: { gte: now },
      createdAt: { gt: since },
    },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      name: true,
      startTime: true,
      endTime: true,
      location: true,
      createdAt: true,
      organizer: {
        select: {
          club: { select: { name: true } },
          department: { select: { name: true } },
          user: { select: { name: true } },
        },
      },
    },
  });
}

export function changesSince(eventIds: number[], since: Date) {
  return prisma.eventChange.findMany({
    where: { eventId: { in: eventIds }, createdAt: { gt: since } },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      type: true,
      oldStart: true,
      newStart: true,
      oldEnd: true,
      newEnd: true,
      oldLocation: true,
      newLocation: true,
      createdAt: true,
      event: { select: { id: true, name: true } },
    },
  });
}

/** Announcements the caller receives: only events they hold a ticket for. */
export function announcementsSince(eventIds: number[], since: Date) {
  return prisma.eventAnnouncement.findMany({
    where: { eventId: { in: eventIds }, createdAt: { gt: since } },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      message: true,
      createdAt: true,
      event: { select: { id: true, name: true } },
    },
  });
}

/** Active tickets, for the reminder window. */
export function upcomingRegistrations(userId: number, now: Date) {
  return prisma.registration.findMany({
    where: {
      userId,
      status: "REGISTERED",
      event: { startTime: { gt: now }, status: { in: ["PUBLISHED", "ONGOING"] } },
    },
    select: {
      id: true,
      event: {
        select: { id: true, name: true, startTime: true, endTime: true, location: true },
      },
    },
  });
}
