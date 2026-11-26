import { prisma } from "../config/prisma.ts";

/** Messages an organizer sends to the people holding a ticket of one event. */

export const announcementSelect = {
  id: true,
  message: true,
  createdAt: true,
  author: { select: { id: true, name: true } },
} as const;

/** Newest first: the latest message is the one readers need. */
export function listAnnouncements(eventId: number, take: number) {
  return prisma.eventAnnouncement.findMany({
    where: { eventId },
    orderBy: { createdAt: "desc" },
    take,
    select: announcementSelect,
  });
}

export function createAnnouncement(eventId: number, authorId: number, message: string) {
  return prisma.eventAnnouncement.create({
    data: { eventId, authorId, message },
    select: announcementSelect,
  });
}

/** Bell feed: announcements of the events this user holds a ticket for. */
export function announcementsSince(eventIds: number[], since: Date) {
  return prisma.eventAnnouncement.findMany({
    where: { eventId: { in: eventIds }, createdAt: { gt: since } },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      ...announcementSelect,
      event: { select: { id: true, name: true } },
    },
  });
}
