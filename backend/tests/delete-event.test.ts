import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import { signTestToken } from "./helpers/auth.ts";
import { createTestStudent, removeCheckinTestData } from "./helpers/checkin.ts";
import {
  addMembership,
  createClubOrganizer,
  createTestClub,
  createTestUser,
  removeEventTestData,
  TEST_EVENT_PREFIX,
} from "./helpers/events.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;

async function createEventRow(
  organizerId: number,
  options: { status?: "DRAFT" | "PUBLISHED" | "CANCELLED"; trainingPoints?: number } = {},
) {
  const startTime = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const registrationDeadline = new Date(startTime.getTime() - 24 * 60 * 60 * 1000);
  return prisma.event.create({
    data: {
      organizerId,
      name: `${TEST_EVENT_PREFIX}delete-${Date.now()}-${Math.random()}`,
      location: "Test Hall",
      startTime,
      registrationDeadline,
      status: options.status ?? "DRAFT",
      trainingPoints: options.trainingPoints ?? 0,
    },
  });
}

afterEach(async () => {
  await removeCheckinTestData();
  await removeEventTestData();
});

describe("DELETE /api/v1/events/:id", () => {
  it("allows an organizer to delete DRAFT and CANCELLED events, and blocks deleting PUBLISHED events with 409", async () => {
    const club = await createTestClub();
    const organizer = await createClubOrganizer(club.id);
    const officer = await createTestUser("STUDENT");
    await addMembership(club.id, officer.id, { position: "OWNER" });
    const officerToken = signTestToken("STUDENT", officer.id);

    const draft = await createEventRow(organizer.id, { status: "DRAFT" });
    const cancelled = await createEventRow(organizer.id, { status: "CANCELLED" });
    const published = await createEventRow(organizer.id, { status: "PUBLISHED" });

    const delDraft = await request(app)
      .delete(api(`/events/${draft.id}`))
      .set("Authorization", `Bearer ${officerToken}`);
    expect(delDraft.status).toBe(204);

    const delCancelled = await request(app)
      .delete(api(`/events/${cancelled.id}`))
      .set("Authorization", `Bearer ${officerToken}`);
    expect(delCancelled.status).toBe(204);

    const delPublished = await request(app)
      .delete(api(`/events/${published.id}`))
      .set("Authorization", `Bearer ${officerToken}`);
    expect(delPublished.status).toBe(409);

    const outsider = await createTestUser("STUDENT");
    const delOutsider = await request(app)
      .delete(api(`/events/${published.id}`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", outsider.id)}`);
    expect(delOutsider.status).toBe(403);
  });

  it("allows ADMIN to delete a PUBLISHED event and cascades registrations and training point logs", async () => {
    const admin = await createTestUser("ADMIN");
    const adminToken = signTestToken("ADMIN", admin.id);
    const club = await createTestClub();
    const organizer = await createClubOrganizer(club.id);
    const student = await createTestStudent();

    const event = await createEventRow(organizer.id, { status: "PUBLISHED", trainingPoints: 5 });

    const reg = await prisma.registration.create({
      data: {
        userId: student.id,
        eventId: event.id,
        status: "REGISTERED",
        checkedInAt: new Date(),
      },
    });
    await prisma.trainingPointLog.create({
      data: {
        studentId: student.studentId,
        eventId: event.id,
        points: 5,
        semester: "2026-1",
      },
    });

    const delRes = await request(app)
      .delete(api(`/events/${event.id}`))
      .set("Authorization", `Bearer ${adminToken}`);
    expect(delRes.status).toBe(204);

    const foundEvent = await prisma.event.findUnique({ where: { id: event.id } });
    const foundReg = await prisma.registration.findUnique({ where: { id: reg.id } });
    const foundLogs = await prisma.trainingPointLog.findMany({ where: { eventId: event.id } });
    expect(foundEvent).toBeNull();
    expect(foundReg).toBeNull();
    expect(foundLogs).toHaveLength(0);
  });
});
