import { randomBytes } from "node:crypto";
import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import { semesterFor } from "../src/config/semester.ts";
import {
  createDepartmentManagedEvent,
  createManagedEvent,
  createOtherClubOfficer,
  createTestStaff,
  createTestStudent,
  createTestStudentWithoutProfile,
  removeCheckinTestData,
} from "./helpers/checkin.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;

function register(eventId: number, token: string) {
  return request(app)
    .post(api(`/events/${eventId}/registrations`))
    .set("Authorization", `Bearer ${token}`);
}

function checkIn(qrToken: string, token?: string) {
  const call = request(app).post(api("/check-in")).send({ qrToken });
  return token ? call.set("Authorization", `Bearer ${token}`) : call;
}

function trainingPoints(token: string, semester?: string) {
  const call = request(app)
    .get(api("/me/training-points"))
    .set("Authorization", `Bearer ${token}`);
  return semester ? call.query({ semester }) : call;
}

function addLog(studentId: string, eventId: number, points: number, semester: string) {
  return prisma.trainingPointLog.create({
    data: { studentId, eventId, points, semester },
  });
}

async function logsFor(eventId: number) {
  return prisma.trainingPointLog.count({ where: { eventId } });
}

afterEach(async () => {
  await removeCheckinTestData();
});

describe("POST /api/v1/check-in", () => {
  it("checks a valid ticket in and awards exactly one point log", async () => {
    const { event, officer } = await createManagedEvent({ trainingPoints: 5 });
    const student = await createTestStudent();
    const ticket = await register(event.id, student.token);

    const response = await checkIn(ticket.body.data.qrToken, officer.token);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      registrationId: ticket.body.data.id,
      pointsAwarded: 5,
      attendee: { name: student.name, studentId: student.studentId, className: null },
      event: { id: event.id, name: event.name },
    });
    expect(typeof response.body.data.checkedInAt).toBe("string");
    expect(JSON.stringify(response.body)).not.toContain("@uit.edu.vn");
    expect(JSON.stringify(response.body)).not.toMatch(/password/i);

    const registration = await prisma.registration.findUnique({
      where: { id: ticket.body.data.id },
    });
    expect(registration?.checkedInAt).toBeInstanceOf(Date);
    expect(registration?.checkedInBy).toBe(officer.id);

    const logs = await prisma.trainingPointLog.findMany({ where: { eventId: event.id } });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      studentId: student.studentId,
      eventId: event.id,
      points: 5,
      semester: semesterFor(event.startTime),
    });
  });

  it("refuses a second scan and keeps a single point log", async () => {
    const { event, officer } = await createManagedEvent({ trainingPoints: 5 });
    const student = await createTestStudent();
    const ticket = await register(event.id, student.token);
    const qrToken = ticket.body.data.qrToken;

    expect((await checkIn(qrToken, officer.token)).status).toBe(200);

    const second = await checkIn(qrToken, officer.token);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("ALREADY_CHECKED_IN");
    expect(await logsFor(event.id)).toBe(1);
  });

  it("lets only one of two simultaneous scans succeed", async () => {
    const { event, officer } = await createManagedEvent({ trainingPoints: 5 });
    const student = await createTestStudent();
    const ticket = await register(event.id, student.token);
    const qrToken = ticket.body.data.qrToken;

    const [a, b] = await Promise.all([
      checkIn(qrToken, officer.token),
      checkIn(qrToken, officer.token),
    ]);

    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    expect(loser.body.error.code).toBe("ALREADY_CHECKED_IN");
    expect(await logsFor(event.id)).toBe(1);
  });

  it("rejects unknown tokens without awarding points", async () => {
    const { event, officer } = await createManagedEvent();
    const response = await checkIn("not-a-real-token", officer.token);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("INVALID_QR_TOKEN");
    expect(await logsFor(event.id)).toBe(0);
  });

  it("rejects waitlisted and cancelled tickets without awarding points", async () => {
    const { event, officer } = await createManagedEvent({ capacity: 1 });
    const seat = await createTestStudent();
    const waiting = await createTestStudent();
    const cancelledStudent = await createTestStudent();

    await register(event.id, seat.token);
    const waitingTicket = await register(event.id, waiting.token);

    // A waitlisted row normally has no token; write one to exercise the guard.
    const waitlistedToken = randomBytes(32).toString("hex");
    await prisma.registration.update({
      where: { id: waitingTicket.body.data.id },
      data: { qrToken: waitlistedToken },
    });

    const waitlisted = await checkIn(waitlistedToken, officer.token);
    expect(waitlisted.status).toBe(409);
    expect(waitlisted.body.error.code).toBe("REGISTRATION_WAITLISTED");

    const { event: otherEvent, officer: otherOfficer } = await createManagedEvent();
    const cancelledTicket = await register(otherEvent.id, cancelledStudent.token);
    await prisma.registration.update({
      where: { id: cancelledTicket.body.data.id },
      data: { status: "CANCELLED" },
    });

    const cancelled = await checkIn(cancelledTicket.body.data.qrToken, otherOfficer.token);
    expect(cancelled.status).toBe(409);
    expect(cancelled.body.error.code).toBe("REGISTRATION_CANCELLED");

    expect(await logsFor(event.id)).toBe(0);
    expect(await logsFor(otherEvent.id)).toBe(0);
  });

  it("rejects scans by other officers and plain students", async () => {
    const { event, officer } = await createManagedEvent();
    const stranger = await createOtherClubOfficer();
    const student = await createTestStudent();
    const ticket = await register(event.id, student.token);
    const qrToken = ticket.body.data.qrToken;

    const foreignOfficer = await checkIn(qrToken, stranger.token);
    expect(foreignOfficer.status).toBe(403);
    expect(foreignOfficer.body.error.code).toBe("FORBIDDEN");

    const plainStudent = await checkIn(qrToken, student.token);
    expect(plainStudent.status).toBe(403);

    const anonymous = await checkIn(qrToken);
    expect(anonymous.status).toBe(401);

    // The manager itself still has the authority; nothing was consumed above.
    expect((await checkIn(qrToken, officer.token)).status).toBe(200);
    expect(await logsFor(event.id)).toBe(1);
  });

  it("rejects cancelled and DRAFT events", async () => {
    const { event, officer } = await createManagedEvent();
    const student = await createTestStudent();
    const ticket = await register(event.id, student.token);

    await prisma.event.update({ where: { id: event.id }, data: { status: "CANCELLED" } });
    const cancelled = await checkIn(ticket.body.data.qrToken, officer.token);
    expect(cancelled.status).toBe(409);
    expect(cancelled.body.error.code).toBe("EVENT_CANCELLED");

    await prisma.event.update({ where: { id: event.id }, data: { status: "DRAFT" } });
    const draft = await checkIn(ticket.body.data.qrToken, officer.token);
    expect(draft.status).toBe(404);
    expect(draft.body.error.code).toBe("NOT_FOUND");

    expect(await logsFor(event.id)).toBe(0);
  });

  it("lets matching department staff scan their department's event", async () => {
    const { event, staff } = await createDepartmentManagedEvent({ trainingPoints: 8 });
    const student = await createTestStudent();
    const ticket = await register(event.id, student.token);

    const response = await checkIn(ticket.body.data.qrToken, staff.token);
    expect(response.status).toBe(200);
    expect(response.body.data.pointsAwarded).toBe(8);
  });

  it("validates the body", async () => {
    const { officer } = await createManagedEvent();
    const empty = await checkIn("", officer.token);
    expect(empty.status).toBe(400);
    expect(empty.body.error.code).toBe("VALIDATION_ERROR");

    const missing = await request(app)
      .post(api("/check-in"))
      .set("Authorization", `Bearer ${officer.token}`)
      .send({});
    expect(missing.status).toBe(400);
  });
});

describe("GET /api/v1/me/training-points", () => {
  it("sums only the caller's points for the requested semester", async () => {
    const student = await createTestStudent();
    const other = await createTestStudent();
    const first = await createManagedEvent();
    const second = await createManagedEvent();
    const third = await createManagedEvent();

    await addLog(student.studentId, first.event.id, 5, "2026-1");
    await addLog(student.studentId, second.event.id, 7, "2026-1");
    await addLog(student.studentId, third.event.id, 3, "2025-2");
    await addLog(other.studentId, first.event.id, 10, "2026-1");

    const response = await trainingPoints(student.token, "2026-1");

    expect(response.status).toBe(200);
    expect(response.body.data.semester).toBe("2026-1");
    expect(response.body.data.totalPoints).toBe(12);
    expect(response.body.data.logs).toHaveLength(2);
    expect(response.body.data.logs.map((log: { points: number }) => log.points).sort()).toEqual([
      5, 7,
    ]);
    expect(response.body.data.logs[0].event).toMatchObject({
      id: expect.any(Number),
      name: expect.any(String),
      startTime: expect.any(String),
      status: "PUBLISHED",
    });

    // Every semester the student has points in, newest first, not filtered by
    // the requested semester, and never including other students.
    expect(response.body.data.semesters).toEqual([
      { semester: "2026-1", total: 12 },
      { semester: "2025-2", total: 3 },
    ]);

    const otherSemester = await trainingPoints(student.token, "2025-2");
    expect(otherSemester.body.data.totalPoints).toBe(3);
    expect(otherSemester.body.data.semesters).toEqual([
      { semester: "2026-1", total: 12 },
      { semester: "2025-2", total: 3 },
    ]);
  });

  it("defaults to the current Vietnam semester", async () => {
    const student = await createTestStudent();
    const current = semesterFor(new Date());
    const other = current === "2026-1" ? "2025-2" : "2026-1";
    const first = await createManagedEvent();
    const second = await createManagedEvent();

    await addLog(student.studentId, first.event.id, 4, current);
    await addLog(student.studentId, second.event.id, 9, other);

    const response = await trainingPoints(student.token);
    expect(response.status).toBe(200);
    expect(response.body.data.semester).toBe(current);
    expect(response.body.data.totalPoints).toBe(4);
    expect(response.body.data.logs).toHaveLength(1);
  });

  it("returns zero for a student without points", async () => {
    const student = await createTestStudent();
    const response = await trainingPoints(student.token);

    expect(response.status).toBe(200);
    expect(response.body.data.totalPoints).toBe(0);
    expect(response.body.data.logs).toEqual([]);
    expect(response.body.data.semesters).toEqual([]);
  });

  it("rejects invalid semesters and non-students", async () => {
    const student = await createTestStudent();
    for (const semester of ["2026-3", "2026", "abc", "26-1"]) {
      const response = await trainingPoints(student.token, semester);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }

    const staff = await createTestStaff();
    expect((await trainingPoints(staff.token)).status).toBe(403);

    const noProfile = await createTestStudentWithoutProfile();
    expect((await trainingPoints(noProfile.token)).status).toBe(403);

    const anonymous = await request(app).get(api("/me/training-points"));
    expect(anonymous.status).toBe(401);
  });
});
