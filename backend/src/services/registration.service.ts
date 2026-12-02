import { randomBytes } from "node:crypto";
import type { Prisma, RegistrationStatus } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";
import { ApiError } from "../middlewares/error-handler.ts";
import { findMembership } from "../models/club-member.model.ts";
import * as eventModel from "../models/event.model.ts";
import * as registrationModel from "../models/registration.model.ts";
import * as studentProfileModel from "../models/student-profile.model.ts";
import {
  assertCanManageEvent,
  organizerReference,
  type EventActor,
  type OrganizerReference,
} from "./event.service.ts";

export type RegistrationTicket = {
  id: number;
  status: RegistrationStatus;
  qrToken: string | null;
  waitlistPosition: number | null;
};

type EventSummary = registrationModel.MyRegistrationRecord["event"];

export type MyRegistration = {
  id: number;
  status: RegistrationStatus;
  qrToken: string | null;
  checkedInAt: Date | null;
  createdAt: Date;
  waitlistPosition: number | null;
  event: Omit<EventSummary, "organizer"> & { organizer: OrganizerReference };
};

function newQrToken(): string {
  return randomBytes(32).toString("hex");
}

/**
 * `registrationDeadline` comes from the locked row, so a deadline that passes
 * while another request waits for the lock is still enforced.
 */
function assertRegistrationOpen(event: eventModel.LockedEventRow): void {
  if (event.status === "CANCELLED") {
    throw new ApiError(409, "EVENT_CANCELLED", "This event has been cancelled");
  }
  if (event.status === "DRAFT") {
    // Outsiders cannot see drafts; do not confirm that this ID exists.
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }
  if (event.status !== "PUBLISHED") {
    throw new ApiError(409, "REGISTRATION_CLOSED", "This event is not open for registration");
  }
  if (event.registrationDeadline <= new Date()) {
    throw new ApiError(409, "REGISTRATION_CLOSED", "The registration deadline has passed");
  }
}

function writeDataFor(
  status: RegistrationStatus,
): registrationModel.RegistrationWriteData {
  return {
    status,
    qrToken: status === "REGISTERED" ? newQrToken() : null,
    checkedInAt: null,
    checkedInBy: null,
    createdAt: new Date(),
  };
}

async function waitlistPositionFor(
  registration: registrationModel.RegistrationRecord,
  db: Prisma.TransactionClient = prisma,
): Promise<number | null> {
  if (registration.status !== "WAITLISTED") {
    return null;
  }
  return (await registrationModel.countOlderWaitlisted(registration.eventId, registration, db)) + 1;
}

export async function registerForEvent(
  eventId: number,
  actor: EventActor,
): Promise<RegistrationTicket> {
  if (actor.role !== "STUDENT") {
    throw new ApiError(403, "FORBIDDEN", "Only students can register for events");
  }

  const profile = await studentProfileModel.findStudentProfileByUserId(actor.id);
  if (!profile) {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "A student profile is required to register for events",
    );
  }

  try {
    return await prisma.$transaction(async (tx) => {
      // Lock first (see eventModel.lockEventRow): the count below must not use
      // a snapshot taken before another registration committed.
      const [event] = await eventModel.lockEventRow(eventId, tx);
      if (!event) {
        throw new ApiError(404, "NOT_FOUND", "Event not found");
      }
      if (event.visibility === "CLUB_MEMBERS") {
        const organizer = await tx.organizer.findUnique({
          where: { id: event.organizerId },
          select: { type: true, clubId: true },
        });
        if (!organizer || organizer.type !== "CLUB" || organizer.clubId === null) {
          throw new ApiError(404, "NOT_FOUND", "Event not found");
        }
        const membership = await findMembership(organizer.clubId, actor.id, tx);
        if (!membership || membership.status !== "ACTIVE") {
          throw new ApiError(404, "NOT_FOUND", "Event not found");
        }
      }
      assertRegistrationOpen(event);

      const existing = await registrationModel.findRegistrationByUserAndEvent(
        actor.id,
        eventId,
        tx,
      );
      if (existing && existing.status !== "CANCELLED") {
        throw new ApiError(409, "ALREADY_REGISTERED", "You are already registered for this event");
      }

      const registeredCount = await registrationModel.countRegistered(eventId, tx);
      const status: RegistrationStatus =
        event.capacity === null || registeredCount < event.capacity
          ? "REGISTERED"
          : "WAITLISTED";
      const data = writeDataFor(status);

      // ADR 001: a cancelled row is reused, never duplicated.
      const ticket = existing
        ? await registrationModel.updateRegistration(existing.id, data, tx)
        : await registrationModel.createRegistration(actor.id, eventId, data, tx);

      return {
        id: ticket.id,
        status: ticket.status,
        qrToken: ticket.qrToken,
        waitlistPosition: await waitlistPositionFor(ticket, tx),
      };
    });
  } catch (error) {
    if (registrationModel.isDuplicateRegistrationError(error)) {
      throw new ApiError(409, "ALREADY_REGISTERED", "You are already registered for this event");
    }
    throw error;
  }
}

export async function listMyRegistrations(actor: EventActor): Promise<MyRegistration[]> {
  const rows = await registrationModel.listRegistrationsByUser(actor.id);

  return Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      status: row.status,
      // Defensive: only an active ticket may ever expose its QR token.
      qrToken: row.status === "REGISTERED" ? row.qrToken : null,
      checkedInAt: row.checkedInAt,
      createdAt: row.createdAt,
      waitlistPosition: await waitlistPositionFor(row),
      event: {
        id: row.event.id,
        name: row.event.name,
        status: row.event.status,
        startTime: row.event.startTime,
        endTime: row.event.endTime,
        location: row.event.location,
        coverUrl: row.event.coverUrl,
        trainingPoints: row.event.trainingPoints,
        capacity: row.event.capacity,
        organizer: organizerReference(row.event.organizer),
      },
    })),
  );
}

async function cancelRegistrationWithLock(
  registrationId: number,
  authorize: (registration: NonNullable<Awaited<ReturnType<typeof registrationModel.findRegistrationById>>>) => void,
): Promise<void> {
  const preview = await registrationModel.findRegistrationById(registrationId);
  if (!preview) {
    throw new ApiError(404, "NOT_FOUND", "Registration not found");
  }

  await prisma.$transaction(async (tx) => {
    // Same lock order as registration: event row first, always.
    const [event] = await eventModel.lockEventRow(preview.eventId, tx);
    if (!event) {
      throw new ApiError(404, "NOT_FOUND", "Event not found");
    }

    const registration = await registrationModel.findRegistrationById(registrationId, tx);
    if (!registration) {
      throw new ApiError(404, "NOT_FOUND", "Registration not found");
    }
    authorize(registration);
    if (registration.checkedInAt) {
      throw new ApiError(409, "TICKET_ALREADY_CHECKED_IN", "A checked-in ticket cannot be cancelled");
    }
    // DELETE is idempotent: a second call must not promote twice.
    if (registration.status === "CANCELLED") {
      return;
    }

    await registrationModel.markCancelled(registration.id, tx);

    if (registration.status === "REGISTERED") {
      const oldest = await registrationModel.findOldestWaitlisted(event.id, tx);
      if (oldest) {
        await registrationModel.markRegistered(oldest.id, newQrToken(), tx);
      }
    }
  });
}

export async function cancelRegistration(
  registrationId: number,
  actor: EventActor,
): Promise<void> {
  await cancelRegistrationWithLock(registrationId, (registration) => {
    if (registration.userId !== actor.id) {
      throw new ApiError(403, "FORBIDDEN", "Only the ticket owner can cancel this registration");
    }
  });
}

export async function listEventRegistrations(eventId: number, actor: EventActor) {
  const event = await eventModel.findEventById(eventId);
  if (!event) {
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }
  await assertCanManageEvent(event, actor);

  const rows = await registrationModel.listRegistrationsByEvent(eventId);
  let waitlistIndex = 0;
  return rows.map((row) => {
    const waitlistPosition = row.status === "WAITLISTED" ? ++waitlistIndex : null;
    return {
      id: row.id,
      status: row.status,
      checkedInAt: row.checkedInAt,
      createdAt: row.createdAt,
      waitlistPosition,
      user: {
        id: row.user.id,
        name: row.user.name,
        email: row.user.email,
        avatarUrl: row.user.avatarUrl,
        studentId: row.user.studentProfile?.studentId ?? null,
        className: row.user.studentProfile?.className ?? null,
      },
    };
  });
}

export async function removeEventRegistration(
  eventId: number,
  registrationId: number,
  actor: EventActor,
): Promise<void> {
  const event = await eventModel.findEventById(eventId);
  if (!event) {
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }
  await assertCanManageEvent(event, actor);

  await cancelRegistrationWithLock(registrationId, (registration) => {
    if (registration.eventId !== eventId) {
      throw new ApiError(404, "NOT_FOUND", "Registration not found for this event");
    }
  });
}
