import { ApiError } from "../middlewares/error-handler.ts";
import * as announcementModel from "../models/announcement.model.ts";
import { findEventById } from "../models/event.model.ts";
import { assertCanManageEvent, type EventActor } from "./event.service.ts";

/** The detail page shows the latest few; older messages are not on screen anyway. */
const ANNOUNCEMENT_LIMIT = 20;

async function assertEventExists(eventId: number): Promise<void> {
  if (!(await findEventById(eventId))) {
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }
}

export async function listAnnouncements(eventId: number) {
  await assertEventExists(eventId);
  return announcementModel.listAnnouncements(eventId, ANNOUNCEMENT_LIMIT);
}

export async function createAnnouncement(
  eventId: number,
  message: string,
  actor: EventActor,
) {
  const event = await findEventById(eventId);
  if (!event) {
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }
  // Co-managers pass because the check re-reads the event's managers by id.
  await assertCanManageEvent(event, actor);

  return announcementModel.createAnnouncement(eventId, actor.id, message);
}
