import { ApiError } from "../middlewares/error-handler.ts";
import { listActiveClubIdsForUser } from "../models/club-member.model.ts";
import * as notificationModel from "../models/notification.model.ts";
import * as topicModel from "../models/topic.model.ts";

/**
 * The notification feed is derived when the user opens it: no fan-out and no
 * scheduled job. "New" and "changed" items are read against the last time the
 * panel was marked as seen; reminders are computed from the user's settings.
 */

const NEW_WINDOW_DAYS = 14;
const REMINDER_INTERVAL_MS = 60 * 60 * 1000;

export const SETTINGS_DEFAULTS = {
  reminderHoursBefore: 24,
  reminderRepeats: 0,
  notifyNewEvents: true,
  notifyChanges: true,
} as const;

export function getSettings(userId: number) {
  return notificationModel.userSettings(userId);
}

export async function updateSettings(
  userId: number,
  input: {
    reminderHoursBefore?: number;
    reminderRepeats?: number;
    notifyNewEvents?: boolean;
    notifyChanges?: boolean;
  },
) {
  if (
    input.reminderHoursBefore !== undefined &&
    (input.reminderHoursBefore < 1 || input.reminderHoursBefore > 72)
  ) {
    throw new ApiError(422, "VALIDATION_ERROR", "reminderHoursBefore must be between 1 and 72");
  }
  if (input.reminderRepeats !== undefined && (input.reminderRepeats < 0 || input.reminderRepeats > 3)) {
    throw new ApiError(422, "VALIDATION_ERROR", "reminderRepeats must be between 0 and 3");
  }

  return notificationModel.updateUserSettings(userId, input);
}

export function markSeen(userId: number) {
  return notificationModel.setNotificationsSeen(userId, new Date());
}

export async function feed(userId: number) {
  const [settings, follows, activeClubIds] = await Promise.all([
    notificationModel.userSettings(userId),
    topicModel.listUserFollows(userId),
    listActiveClubIdsForUser(userId),
  ]);
  const tagIds = follows[0].map((row) => row.tag.id);
  const clubIds = follows[1].map((row) => row.clubId).filter((id): id is number => id !== null);
  const departmentIds = follows[1]
    .map((row) => row.departmentId)
    .filter((id): id is number => id !== null);

  const now = new Date();
  const since =
    settings.notificationsSeenAt ?? new Date(now.getTime() - NEW_WINDOW_DAYS * 86_400_000);
  const followedFilter = notificationModel.followedEventFilter(
    tagIds,
    clubIds,
    departmentIds,
    activeClubIds,
  );

  const newEvents = settings.notifyNewEvents
    ? await notificationModel.newFollowedEvents(followedFilter, since, now)
    : [];

  let changes: Awaited<ReturnType<typeof notificationModel.changesSince>> = [];
  let announcements: Awaited<ReturnType<typeof notificationModel.announcementsSince>> = [];
  if (settings.notifyChanges) {
    const [registrations, tagEvents, organizerEvents, internalEvents] = await Promise.all([
      notificationModel.ticketEventIds(userId),
      tagIds.length > 0 ? notificationModel.eventIdsByTags(tagIds) : Promise.resolve([]),
      clubIds.length + departmentIds.length > 0
        ? notificationModel.eventIdsByOrganizers(clubIds, departmentIds)
        : Promise.resolve([]),
      notificationModel.internalClubEventIds(activeClubIds),
    ]);

    const ids = [
      ...new Set([
        ...registrations.map((row) => row.eventId),
        ...tagEvents.map((row) => row.eventId),
        ...organizerEvents.map((row) => row.id),
        ...internalEvents.map((row) => row.id),
      ]),
    ];
    changes = ids.length > 0 ? await notificationModel.changesSince(ids, since) : [];

    // Announcements reach ticket holders of that event only, never followers.
    const ticketIds = [...new Set(registrations.map((row) => row.eventId))];
    announcements =
      ticketIds.length > 0
        ? await notificationModel.announcementsSince(ticketIds, since)
        : [];
  }

  // A reminder is due once the user is inside the lead window; repeats add one
  // message per hour, up to the configured count, and stop at the start time.
  const leadMs = settings.reminderHoursBefore * 60 * 60 * 1000;
  const registrations = await notificationModel.upcomingRegistrations(userId, now);

  const reminders = registrations
    .map((registration) => {
      const start = registration.event.startTime.getTime();
      const firstDueAt = start - leadMs;
      if (now.getTime() < firstDueAt) {
        return null;
      }
      const elapsed = now.getTime() - firstDueAt;
      const reminderNumber = Math.min(
        1 + Math.floor(elapsed / REMINDER_INTERVAL_MS),
        settings.reminderRepeats + 1,
      );
      return {
        registrationId: registration.id,
        reminderNumber,
        dueAt: new Date(firstDueAt + (reminderNumber - 1) * REMINDER_INTERVAL_MS),
        event: registration.event,
        startsInMs: start - now.getTime(),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.event.startTime.getTime() - b.event.startTime.getTime());

  return {
    newEvents,
    changes,
    announcements,
    reminders,
    unreadCount: newEvents.length + changes.length + announcements.length,
    seenAt: settings.notificationsSeenAt,
    settings: {
      reminderHoursBefore: settings.reminderHoursBefore,
      reminderRepeats: settings.reminderRepeats,
      notifyNewEvents: settings.notifyNewEvents,
      notifyChanges: settings.notifyChanges,
    },
  };
}
