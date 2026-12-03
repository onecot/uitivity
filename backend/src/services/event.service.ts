import type { Role } from "../../generated/prisma/client.ts";
import { ApiError } from "../middlewares/error-handler.ts";
import { findDepartmentStaff } from "../models/department-staff.model.ts";
import * as eventModel from "../models/event.model.ts";
import * as topicModel from "../models/topic.model.ts";
import * as topicService from "./topic.service.ts";
import { findMembership, isManagerPosition, listActiveClubIdsForUser } from "../models/club-member.model.ts";
import { isUniqueConstraintError } from "../models/prisma-errors.ts";
import {
  findOrganizerForClub,
  findOrganizerForDepartment,
  type OrganizerRecord,
} from "../models/organizer.model.ts";
import type {
  EventCreateInput,
  EventRescheduleInput,
  EventUpdateInput,
  ListEventsQuery,
} from "../validators/event.ts";

export type EventActor = {
  id: number;
  role: Role;
};

export type OrganizerReference = {
  type: "CLUB" | "DEPARTMENT" | "USER";
  id: number;
  name: string;
  logoUrl: string | null;
};

export type EventPhase = "UPCOMING" | "ONGOING" | "ENDED";

export type EventResponse = Omit<
  eventModel.EventRecord,
  "organizer" | "trainingPoints" | "tags"
> & {
  organizer: OrganizerReference;
  /** Curated topics, already flat for the client. */
  tags: topicModel.TagRow[];
  // Null for LISTED events: they have no seats, tickets or training points.
  registeredCount: number | null;
  waitlistCount: number | null;
  seatsLeft: number | null;
  isFull: boolean | null;
  trainingPoints: number | null;
  /** Time-based state, so a listed event needs no status transition job. */
  phase: EventPhase;
};

/** Only the phase uses a guess when the announcement has no end time. */
const ESTIMATED_DURATION_MS = 2 * 60 * 60 * 1000;

export function eventPhase(
  event: { startTime: Date; endTime: Date | null },
  now: Date = new Date(),
): EventPhase {
  if (now < event.startTime) {
    return "UPCOMING";
  }

  const endsAt = event.endTime ?? new Date(event.startTime.getTime() + ESTIMATED_DURATION_MS);

  return now <= endsAt ? "ONGOING" : "ENDED";
}

/**
 * The database permits zero or multiple organizer FKs. Enforce the locked
 * invariant whenever an event path touches an organizer.
 */
export function assertOrganizerShape(organizer: OrganizerRecord): void {
  const fkCount = [organizer.userId, organizer.clubId, organizer.departmentId].filter(
    (value) => value !== null,
  ).length;
  const typeMatches =
    (organizer.type === "USER" && organizer.userId !== null) ||
    (organizer.type === "CLUB" && organizer.clubId !== null) ||
    (organizer.type === "DEPARTMENT" && organizer.departmentId !== null);

  if (fkCount !== 1 || !typeMatches) {
    throw new ApiError(422, "ORGANIZER_INVALID", "Event organizer configuration is invalid");
  }
}

export function organizerReference(organizer: OrganizerRecord): OrganizerReference {
  assertOrganizerShape(organizer);

  if (organizer.type === "CLUB" && organizer.club) {
    return {
      type: "CLUB",
      id: organizer.club.id,
      name: organizer.club.name,
      logoUrl: organizer.club.logoUrl,
    };
  }
  if (organizer.type === "DEPARTMENT" && organizer.department) {
    return {
      type: "DEPARTMENT",
      id: organizer.department.id,
      name: organizer.department.name,
      logoUrl: organizer.department.logoUrl,
    };
  }
  if (organizer.type === "USER" && organizer.user) {
    return {
      type: "USER",
      id: organizer.user.id,
      name: organizer.user.name,
      logoUrl: organizer.user.avatarUrl,
    };
  }

  throw new ApiError(422, "ORGANIZER_INVALID", "Event organizer configuration is invalid");
}

/**
 * Shared authorization for event management and check-in. Authority comes from
 * the organizer relation in MySQL, never from organizer IDs in the request body
 * or from a role in the JWT alone.
 */
export async function canManageOrganizer(
  organizer: OrganizerRecord,
  actor: EventActor,
): Promise<boolean> {
  assertOrganizerShape(organizer);

  if (organizer.type === "CLUB" && organizer.clubId !== null) {
    const membership = await findMembership(organizer.clubId, actor.id);
    return (
      membership?.status === "ACTIVE" &&
      isManagerPosition(membership.position)
    );
  }

  if (organizer.type === "DEPARTMENT" && organizer.departmentId !== null) {
    if (actor.role !== "STAFF") {
      return false;
    }
    const staff = await findDepartmentStaff(actor.id, organizer.departmentId);
    return staff !== null;
  }

  // USER organizers are valid historical data, but there is no creation path
  // for them in this delivery and no one manages them through this function.
  return false;
}

/** Event-level check: an admin, the unit manager, or a listed co-manager. */
export async function canManageEvent(
  // `id` is absent only before the event exists (create), where no co-manager can be.
  event: Pick<eventModel.EventRecord, "organizer"> & { id?: number },
  actor: EventActor,
): Promise<boolean> {
  if (await canManageUnit(event, actor)) {
    return true;
  }

  return (
    event.id !== undefined &&
    (await eventModel.findEventManager(event.id, actor.id)) !== null
  );
}

/** Unit-manager authority alone: only this may hand out event authority. */
export async function canManageUnit(
  event: Pick<eventModel.EventRecord, "organizer">,
  actor: EventActor,
): Promise<boolean> {
  if (actor.role === "ADMIN") {
    return true;
  }

  return canManageOrganizer(event.organizer, actor);
}

export async function assertCanManageEvent(
  event: Pick<eventModel.EventRecord, "organizer"> & { id?: number },
  actor: EventActor,
): Promise<void> {
  if (!(await canManageEvent(event, actor))) {
    throw new ApiError(403, "FORBIDDEN", "Only the event organizer manager can do this");
  }
}

export function toEventResponse(
  event: eventModel.EventRecord,
  counts: eventModel.EventCounts | undefined,
): EventResponse {
  const registeredCount = counts?.registeredCount ?? 0;
  const waitlistCount = counts?.waitlistCount ?? 0;
  const { tags, ...rest } = event;

  return {
    ...rest,
    tags: tags.map((row) => row.tag),
    organizer: organizerReference(event.organizer),
    trainingPoints: event.trainingPoints,
    registeredCount,
    waitlistCount,
    seatsLeft:
      event.capacity === null ? null : Math.max(event.capacity - registeredCount, 0),
    isFull: event.capacity === null ? false : registeredCount >= event.capacity,
    phase: eventPhase(event),
  };
}

async function resolveOrganizer(
  input: EventCreateInput["organizer"],
): Promise<OrganizerRecord> {
  const organizer =
    input.type === "CLUB"
      ? await findOrganizerForClub(input.id)
      : await findOrganizerForDepartment(input.id);

  if (!organizer) {
    throw new ApiError(422, "ORGANIZER_NOT_CONFIGURED", "No organizer is configured for this group");
  }

  assertOrganizerShape(organizer);
  return organizer;
}

function assertClubCanPublishEvents(organizer: OrganizerRecord): void {
  if (organizer.type === "CLUB" && organizer.club?.status !== "APPROVED") {
    throw new ApiError(422, "CLUB_NOT_APPROVED", "This club is not allowed to create events");
  }
}

export async function listEvents(
  query: ListEventsQuery,
  actor?: EventActor,
): Promise<{ data: EventResponse[]; total: number }> {
  const tag = query.tag ? await topicModel.findTagBySlug(query.tag) : null;
  if (query.tag && !tag) {
    return { data: [], total: 0 };
  }

  const viewer = actor
    ? {
        id: actor.id,
        isAdmin: actor.role === "ADMIN",
        activeClubIds:
          actor.role === "ADMIN" ? [] : await listActiveClubIdsForUser(actor.id),
      }
    : undefined;

  const [events, total] = await eventModel.listPublicEvents({
    search: query.search,
    tagId: tag?.id,
    timeframe: query.timeframe,
    sort: query.sort,
    skip: (query.page - 1) * query.limit,
    take: query.limit,
    viewer,
  });
  const counts = await eventModel.getEventCounts(events.map((event) => event.id));

  return {
    data: events.map((event) => toEventResponse(event, counts.get(event.id))),
    total,
  };
}

export type EventChangeSummary = {
  type: "CANCELLED" | "RESCHEDULED";
  oldStart: Date | null;
  newStart: Date | null;
  oldEnd: Date | null;
  newEnd: Date | null;
  oldLocation: string | null;
  newLocation: string | null;
  createdAt: Date;
};

export async function getEvent(
  id: number,
  actor: EventActor | undefined,
): Promise<{
  data: EventResponse & { changes: EventChangeSummary[] };
  viewer: { canManage: boolean } | null;
}> {
  const event = await eventModel.findEventById(id);
  if (!event) {
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }

  let canManage = false;
  if (actor) {
    canManage = await canManageEvent(event, actor);
  }

  if ((event.status === "DRAFT" || event.status === "CANCELLED") && !canManage) {
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }

  if (event.visibility === "CLUB_MEMBERS" && !canManage) {
    if (!actor || event.organizer.type !== "CLUB" || event.organizer.clubId === null) {
      throw new ApiError(404, "NOT_FOUND", "Event not found");
    }
    const membership = await findMembership(event.organizer.clubId, actor.id);
    if (!membership || membership.status !== "ACTIVE") {
      throw new ApiError(404, "NOT_FOUND", "Event not found");
    }
  }

  const counts = await eventModel.getEventCounts([event.id]);
  const changes = await eventModel.listEventChanges(event.id, 3);

  return {
    data: { ...toEventResponse(event, counts.get(event.id)), changes },
    viewer: actor ? { canManage } : null,
  };
}

export async function createEvent(
  input: EventCreateInput,
  actor: EventActor,
): Promise<EventResponse> {
  const organizer = await resolveOrganizer(input.organizer);
  await assertCanManageEvent({ organizer }, actor);
  assertClubCanPublishEvents(organizer);

  const visibility = input.visibility ?? "PUBLIC";
  if (visibility === "CLUB_MEMBERS" && organizer.type !== "CLUB") {
    throw new ApiError(400, "VALIDATION_ERROR", "Only club events can be restricted to club members", [
      { path: "visibility", message: "Only club events can be restricted to club members" },
    ]);
  }

  const created = await eventModel.createEvent(organizer.id, {
    name: input.name,
    description: input.description ?? null,
    coverUrl: input.coverUrl ?? null,
    speaker: input.speaker ?? null,
    startTime: input.startTime,
    endTime: input.endTime ?? null,
    location: input.location,
    trainingPoints: input.trainingPoints,
    capacity: input.capacity ?? null,
    registrationDeadline: input.registrationDeadline,
    visibility,
  });

  if (input.tagIds) {
    await topicService.setEventTags(created.id, input.tagIds);
  }

  const event = (await eventModel.findEventById(created.id)) ?? created;
  return toEventResponse(event, undefined);
}

function validateCombinedSchedule(
  event: eventModel.EventRecord,
  input: EventUpdateInput,
): void {
  const startTime = input.startTime ?? event.startTime;
  const endTime = input.endTime === undefined ? event.endTime : input.endTime;
  const deadline = input.registrationDeadline ?? event.registrationDeadline;

  if (endTime !== null && endTime <= startTime) {
    throw new ApiError(400, "VALIDATION_ERROR", "End time must be after start time", [
      { path: "endTime", message: "End time must be after start time" },
    ]);
  }
  if (deadline > startTime) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "Registration deadline cannot be after the start time",
      [{ path: "registrationDeadline", message: "Registration deadline cannot be after the start time" }],
    );
  }
}

export async function updateEvent(
  id: number,
  input: EventUpdateInput,
  actor: EventActor,
): Promise<EventResponse> {
  const event = await eventModel.findEventById(id);
  if (!event) {
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }
  await assertCanManageEvent(event, actor);

  if (event.status === "CANCELLED" || event.status === "ENDED") {
    throw new ApiError(409, "EVENT_STATE_CONFLICT", "Cancelled or ended events cannot be edited");
  }
  validateCombinedSchedule(event, input);

  const counts = await eventModel.getEventCounts([id]);
  const currentCounts = counts.get(id);
  const registeredCount = currentCounts?.registeredCount ?? 0;

  if (
    input.capacity !== undefined &&
    input.capacity !== null &&
    input.capacity < registeredCount
  ) {
    throw new ApiError(
      422,
      "EVENT_CAPACITY_BELOW_REGISTERED",
      `Capacity cannot be less than the ${registeredCount} active registrations`,
    );
  }

  if (
    input.visibility === "CLUB_MEMBERS" &&
    (event.organizer.type !== "CLUB" || event.organizer.clubId === null)
  ) {
    throw new ApiError(400, "VALIDATION_ERROR", "Only club events can be restricted to club members", [
      { path: "visibility", message: "Only club events can be restricted to club members" },
    ]);
  }

  if (
    event.status !== "DRAFT" &&
    event.visibility === "PUBLIC" &&
    input.visibility === "CLUB_MEMBERS" &&
    event.organizer.clubId !== null
  ) {
    const nonMembers = await eventModel.countNonMemberActiveRegistrations(
      id,
      event.organizer.clubId,
    );
    if (nonMembers > 0) {
      throw new ApiError(
        409,
        "EVENT_HAS_NON_MEMBER_REGISTRATIONS",
        `Cannot restrict this event to club members while ${nonMembers} non-member registrations are active`,
      );
    }
  }

  const { tagIds, ...data } = input;
  const isLive = event.status === "PUBLISHED" || event.status === "ONGOING";
  const nextStart = data.startTime ?? event.startTime;
  const nextEnd = data.endTime === undefined ? event.endTime : data.endTime;
  const nextLocation = data.location ?? event.location;
  const scheduleChanged =
    isLive &&
    (nextStart.getTime() !== event.startTime.getTime() ||
      (nextEnd?.getTime() ?? null) !== (event.endTime?.getTime() ?? null) ||
      nextLocation !== event.location);

  await eventModel.updateEventWithOptionalChange(
    id,
    data,
    scheduleChanged
      ? {
          actorId: actor.id,
          before: {
            startTime: event.startTime,
            endTime: event.endTime,
            location: event.location,
          },
          after: {
            startTime: nextStart,
            endTime: nextEnd,
            location: nextLocation,
          },
        }
      : null,
  );

  if (tagIds) {
    await topicService.setEventTags(id, tagIds);
  }

  const updated = (await eventModel.findEventById(id))!;
  return toEventResponse(updated, currentCounts);
}

export async function publishEvent(
  id: number,
  actor: EventActor,
): Promise<EventResponse> {
  const event = await eventModel.findEventById(id);
  if (!event) {
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }
  await assertCanManageEvent(event, actor);

  if (event.status !== "DRAFT") {
    throw new ApiError(409, "EVENT_STATE_CONFLICT", "Only DRAFT events can be published");
  }
  const now = new Date();
  if (event.startTime <= now || event.registrationDeadline <= now) {
    throw new ApiError(
      422,
      "EVENT_SCHEDULE_INVALID",
      "Start time and registration deadline must be in the future",
    );
  }

  const updated = await eventModel.setEventStatus(id, "PUBLISHED");
  return toEventResponse(updated, undefined);
}

export async function cancelEvent(
  id: number,
  actor: EventActor,
): Promise<EventResponse> {
  const event = await eventModel.findEventById(id);
  if (!event) {
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }
  await assertCanManageEvent(event, actor);

  if (event.status !== "PUBLISHED" && event.status !== "ONGOING") {
    throw new ApiError(
      409,
      "EVENT_STATE_CONFLICT",
      "Only PUBLISHED or ONGOING events can be cancelled",
    );
  }

  const updated = await eventModel.cancelEventWithChange(id, actor.id, {
    startTime: event.startTime,
    endTime: event.endTime,
    location: event.location,
  });
  const counts = await eventModel.getEventCounts([updated.id]);

  return toEventResponse(updated, counts.get(updated.id));
}

/**
 * Moves a published event. Only before it starts; registrations, tickets and
 * capacity stay untouched. The old and new schedule is written to
 * event_changes, which is what the notification feed and the detail banner read.
 */
export async function rescheduleEvent(
  id: number,
  input: EventRescheduleInput,
  actor: EventActor,
): Promise<EventResponse> {
  const event = await eventModel.findEventById(id);
  if (!event) {
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }
  await assertCanManageEvent(event, actor);

  if (event.status !== "PUBLISHED" && event.status !== "ONGOING") {
    throw new ApiError(409, "EVENT_STATE_CONFLICT", "Only published events can be moved");
  }
  if (event.startTime.getTime() <= Date.now()) {
    throw new ApiError(422, "EVENT_SCHEDULE_INVALID", "This event has already started");
  }

  const endTime = input.endTime === undefined ? event.endTime : input.endTime;
  if (endTime !== null && endTime <= input.startTime) {
    throw new ApiError(422, "EVENT_SCHEDULE_INVALID", "End time must be after the start time");
  }
  if (event.registrationDeadline > input.startTime) {
    throw new ApiError(
      422,
      "EVENT_SCHEDULE_INVALID",
      "The new start time is before the registration deadline",
    );
  }

  const updated = await eventModel.rescheduleEventWithChange(
    id,
    actor.id,
    {
      startTime: event.startTime,
      endTime: event.endTime,
      location: event.location,
    },
    {
      startTime: input.startTime,
      endTime,
      location: input.location ?? event.location,
    },
  );
  const counts = await eventModel.getEventCounts([updated.id]);

  return toEventResponse(updated, counts.get(updated.id));
}

async function findEventOr404(id: number): Promise<eventModel.EventRecord> {
  const event = await eventModel.findEventById(id);
  if (!event) {
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }
  return event;
}

/**
 * Co-managers. Anyone who may manage the event may read the list; only the
 * unit manager or an admin may change it, so authority cannot spread by itself.
 */
export async function listEventManagers(
  eventId: number,
  actor: EventActor,
): Promise<eventModel.EventManagerUser[]> {
  const event = await findEventOr404(eventId);
  await assertCanManageEvent(event, actor);

  return eventModel.listEventManagers(eventId);
}

export async function addEventManager(
  eventId: number,
  email: string,
  actor: EventActor,
): Promise<eventModel.EventManagerUser> {
  const event = await findEventOr404(eventId);
  if (!(await canManageUnit(event, actor))) {
    throw new ApiError(403, "FORBIDDEN", "Only the event organizer manager can add co-managers");
  }

  const user = await eventModel.findUserByEmail(email);
  if (!user) {
    throw new ApiError(404, "USER_NOT_FOUND", "No account uses this email");
  }

  try {
    await eventModel.addEventManager(eventId, user.id);
  } catch (error) {
    // The unique (event_id, user_id) index rejects a second row for one user.
    if (isUniqueConstraintError(error, "event_id", "eventId")) {
      throw new ApiError(409, "ALREADY_MANAGER", "This user already manages the event");
    }
    throw error;
  }

  return user;
}

export async function removeEventManager(
  eventId: number,
  userId: number,
  actor: EventActor,
): Promise<void> {
  const event = await findEventOr404(eventId);
  if (!(await canManageUnit(event, actor))) {
    throw new ApiError(403, "FORBIDDEN", "Only the event organizer manager can remove co-managers");
  }

  const { count } = await eventModel.removeEventManager(eventId, userId);
  if (count === 0) {
    throw new ApiError(404, "NOT_FOUND", "This user does not manage the event");
  }
}

export async function deleteEvent(id: number, actor: EventActor): Promise<void> {
  const event = await eventModel.findEventById(id);
  if (!event) {
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }
  await assertCanManageEvent(event, actor);

  if (actor.role !== "ADMIN" && event.status !== "DRAFT" && event.status !== "CANCELLED") {
    throw new ApiError(
      409,
      "EVENT_STATE_CONFLICT",
      "Only administrators can delete published or ended events",
    );
  }

  await eventModel.deleteEventById(id);
}
