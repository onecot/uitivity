import { prisma } from "../config/prisma.ts";
import { semesterFor } from "../config/semester.ts";
import { publishCheckIn } from "../lib/realtime.ts";
import { ApiError } from "../middlewares/error-handler.ts";
import * as registrationModel from "../models/registration.model.ts";
import * as trainingPointModel from "../models/training-point.model.ts";
import { canManageEvent, type EventActor } from "./event.service.ts";

export type CheckInResult = {
  registrationId: number;
  checkedInAt: Date;
  pointsAwarded: number;
  attendee: {
    name: string;
    studentId: string;
    className: string | null;
  };
  event: { id: number; name: string };
};

/**
 * Check-in and the training-point award are one transaction: either the ticket
 * is marked checked in and points are logged, or neither happens.
 *
 * No check-in time window is enforced in this delivery; an organizer manager may
 * scan before the event starts. DRAFT and CANCELLED events are refused.
 */
export async function checkIn(
  qrToken: string,
  actor: EventActor,
  expectedEventId?: number,
): Promise<CheckInResult> {
  const committed = await prisma.$transaction(async (tx) => {
    const registration = await registrationModel.findRegistrationByQrToken(qrToken, tx);
    if (!registration) {
      throw new ApiError(404, "INVALID_QR_TOKEN", "No ticket matches this QR token");
    }
    if (expectedEventId !== undefined && registration.event.id !== expectedEventId) {
      throw new ApiError(422, "INVALID_QR_TOKEN", "This ticket belongs to a different event");
    }

    // Authority belongs to the event behind the token, never to a role claim.
    if (
      !(await canManageEvent(
        { id: registration.event.id, organizer: registration.event.organizer },
        actor,
      ))
    ) {
      throw new ApiError(403, "FORBIDDEN", "Only the event organizer manager can check in tickets");
    }

    if (registration.event.status === "DRAFT") {
      throw new ApiError(404, "NOT_FOUND", "Event not found");
    }
    if (registration.event.status === "CANCELLED") {
      throw new ApiError(409, "EVENT_CANCELLED", "This event has been cancelled");
    }
    if (registration.status === "WAITLISTED") {
      throw new ApiError(409, "REGISTRATION_WAITLISTED", "A waitlisted ticket cannot be checked in");
    }
    if (registration.status === "CANCELLED") {
      throw new ApiError(409, "REGISTRATION_CANCELLED", "A cancelled ticket cannot be checked in");
    }
    if (registration.checkedInAt) {
      throw new ApiError(409, "ALREADY_CHECKED_IN", "This ticket is already checked in");
    }

    const profile = registration.user.studentProfile;
    if (!profile) {
      throw new ApiError(
        422,
        "STUDENT_PROFILE_MISSING",
        "The attendee has no student profile to award points to",
      );
    }

    const checkedInAt = new Date();
    const { count } = await registrationModel.markCheckedIn(
      registration.id,
      checkedInAt,
      actor.id,
      tx,
    );
    if (count === 0) {
      // Another scan won the race between the read above and this write.
      throw new ApiError(409, "ALREADY_CHECKED_IN", "This ticket is already checked in");
    }

    const semester = semesterFor(registration.event.startTime);
    try {
      await trainingPointModel.createPointLog(
        {
          studentId: profile.studentId,
          eventId: registration.event.id,
          points: registration.event.trainingPoints,
          semester,
        },
        tx,
      );
    } catch (error) {
      // The unique (student_id, event_id) index rejected a second award. The
      // thrown ApiError rolls back the conditional check-in above with it.
      if (trainingPointModel.isDuplicatePointLogError(error)) {
        throw new ApiError(409, "ALREADY_CHECKED_IN", "This ticket is already checked in");
      }
      throw error;
    }

    return {
      result: {
        registrationId: registration.id,
        checkedInAt,
        pointsAwarded: registration.event.trainingPoints,
        attendee: {
          name: registration.user.name,
          studentId: profile.studentId,
          className: profile.className,
        },
        event: { id: registration.event.id, name: registration.event.name },
      },
      organizer: registration.event.organizer,
      attendeeUserId: registration.userId,
    };
  });

  void publishCheckIn(
    {
      registrationId: committed.result.registrationId,
      eventId: committed.result.event.id,
      eventName: committed.result.event.name,
      userId: committed.attendeeUserId,
      attendeeName: committed.result.attendee.name,
      checkedInAt: committed.result.checkedInAt.toISOString(),
      pointsAwarded: committed.result.pointsAwarded,
    },
    committed.organizer,
  );

  return committed.result;
}
