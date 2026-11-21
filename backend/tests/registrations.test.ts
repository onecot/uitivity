import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import { isDuplicateRegistrationError } from "../src/models/registration.model.ts";
import {
  createTestAdmin,
  createTestEvent,
  createTestStaff,
  createTestStudent,
  createTestStudentWithoutProfile,
  removeRegistrationTestData,
} from "./helpers/registrations.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;

function register(eventId: number, token: string) {
  return request(app)
    .post(api(`/events/${eventId}/registrations`))
    .set("Authorization", `Bearer ${token}`);
}

function cancel(registrationId: number, token: string) {
  return request(app)
    .delete(api(`/registrations/${registrationId}`))
    .set("Authorization", `Bearer ${token}`);
}

function myRegistrations(token: string) {
  return request(app)
    .get(api("/me/registrations"))
    .set("Authorization", `Bearer ${token}`);
}

async function countByStatus(eventId: number, status: "REGISTERED" | "WAITLISTED") {
  return prisma.registration.count({ where: { eventId, status } });
}

afterEach(async () => {
  await removeRegistrationTestData();
});

describe("POST /api/v1/events/:id/registrations", () => {
  it("gives the last seat to exactly one of two students registering at the same time", async () => {
    const event = await createTestEvent({ capacity: 1 });
    const first = await createTestStudent();
    const second = await createTestStudent();

    const [a, b] = await Promise.all([
      register(event.id, first.token),
      register(event.id, second.token),
    ]);

    expect([a.status, b.status]).toEqual([201, 201]);
    expect([a.body.data.status, b.body.data.status].sort()).toEqual([
      "REGISTERED",
      "WAITLISTED",
    ]);
    expect(await countByStatus(event.id, "REGISTERED")).toBe(1);
    expect(await countByStatus(event.id, "WAITLISTED")).toBe(1);
  });

  it("serialises two simultaneous requests from the same student into one ticket and one 409", async () => {
    const event = await createTestEvent({ capacity: 5 });
    const student = await createTestStudent();

    // Both requests are real HTTP calls issued together with Promise.all. They
    // meet on the event row lock, so the loser exits through the existing-row
    // check (409 ALREADY_REGISTERED); the unique-index guard is covered by the
    // next test.
    const [a, b] = await Promise.all([
      register(event.id, student.token),
      register(event.id, student.token),
    ]);

    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const loser = a.status === 409 ? a : b;
    expect(loser.body.error.code).toBe("ALREADY_REGISTERED");
    expect(await prisma.registration.count({ where: { eventId: event.id } })).toBe(1);
  });

  it("recognises a real duplicate-index error so the endpoint answers 409, not 500", async () => {
    const event = await createTestEvent({ capacity: 5 });
    const student = await createTestStudent();

    // Two writers racing the same unique (user_id, event_id) key without the
    // service transaction in between: one wins, the other gets Prisma P2002.
    // The adapter reports the index under meta.driverAdapterError; the mapping
    // must recognise that shape or the endpoint would return 500.
    const results = await Promise.allSettled([
      prisma.registration.create({ data: { userId: student.id, eventId: event.id } }),
      prisma.registration.create({ data: { userId: student.id, eventId: event.id } }),
    ]);

    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.find(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toBeDefined();
    expect(isDuplicateRegistrationError(rejected?.reason)).toBe(true);
  });

  it("waitlists beyond capacity with a position and no QR token", async () => {
    const event = await createTestEvent({ capacity: 1 });
    const seat = await createTestStudent();
    const firstWaiting = await createTestStudent();
    const secondWaiting = await createTestStudent();

    const winner = await register(event.id, seat.token);
    expect(winner.body.data.status).toBe("REGISTERED");
    expect(winner.body.data.qrToken).toMatch(/^[0-9a-f]{64}$/);
    expect(winner.body.data.waitlistPosition).toBeNull();

    const first = await register(event.id, firstWaiting.token);
    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({
      status: "WAITLISTED",
      qrToken: null,
      waitlistPosition: 1,
    });

    const second = await register(event.id, secondWaiting.token);
    expect(second.body.data).toMatchObject({
      status: "WAITLISTED",
      qrToken: null,
      waitlistPosition: 2,
    });
  });

  it("rejects closed, hidden, and non-student registrations with the documented codes", async () => {
    const student = await createTestStudent();
    const staff = await createTestStaff();
    const admin = await createTestAdmin();
    const noProfile = await createTestStudentWithoutProfile();

    const expired = await createTestEvent({
      registrationDeadline: new Date(Date.now() - 60_000),
    });
    const cancelledEvent = await createTestEvent({ status: "CANCELLED" });
    const draftEvent = await createTestEvent({ status: "DRAFT" });
    const ongoingEvent = await createTestEvent({ status: "ONGOING" });

    const cases: Array<[number, string, number, string]> = [
      [expired.id, student.token, 409, "REGISTRATION_CLOSED"],
      [cancelledEvent.id, student.token, 409, "EVENT_CANCELLED"],
      [draftEvent.id, student.token, 404, "NOT_FOUND"],
      [ongoingEvent.id, student.token, 409, "REGISTRATION_CLOSED"],
      [expired.id, staff.token, 403, "FORBIDDEN"],
      [expired.id, admin.token, 403, "FORBIDDEN"],
      [ongoingEvent.id, noProfile.token, 403, "FORBIDDEN"],
      [999_999_999, student.token, 404, "NOT_FOUND"],
    ];

    for (const [eventId, token, status, code] of cases) {
      const response = await register(eventId, token);
      expect(response.status).toBe(status);
      expect(response.body.error.code).toBe(code);
    }

    const anonymous = await request(app).post(api(`/events/${expired.id}/registrations`));
    expect(anonymous.status).toBe(401);

    const invalidId = await register(Number.NaN, student.token);
    expect(invalidId.status).toBe(400);
  });
});

describe("GET /api/v1/me/registrations", () => {
  it("returns only the caller's tickets with the event status and no QR for inactive rows", async () => {
    const event = await createTestEvent({ capacity: 1, status: "CANCELLED" });
    const student = await createTestStudent();
    const other = await createTestStudent();

    const cancelledTicket = await prisma.registration.create({
      data: { userId: student.id, eventId: event.id, status: "CANCELLED" },
      select: { id: true },
    });
    await prisma.registration.create({
      data: { userId: other.id, eventId: event.id, status: "WAITLISTED" },
    });

    const response = await myRegistrations(student.token);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    const [ticket] = response.body.data;
    expect(ticket).toMatchObject({
      id: cancelledTicket.id,
      status: "CANCELLED",
      qrToken: null,
      waitlistPosition: null,
      event: { id: event.id, status: "CANCELLED" },
    });

    const anonymous = await request(app).get(api("/me/registrations"));
    expect(anonymous.status).toBe(401);
  });
});

describe("DELETE /api/v1/registrations/:id", () => {
  it("promotes the oldest waitlisted student when a seat holder cancels", async () => {
    const event = await createTestEvent({ capacity: 1 });
    const seat = await createTestStudent();
    const firstWaiting = await createTestStudent();
    const secondWaiting = await createTestStudent();

    const seatTicket = await register(event.id, seat.token);
    const first = await register(event.id, firstWaiting.token);
    await register(event.id, secondWaiting.token);

    const response = await cancel(seatTicket.body.data.id, seat.token);
    expect(response.status).toBe(204);

    const promoted = await myRegistrations(firstWaiting.token);
    expect(promoted.body.data[0]).toMatchObject({
      id: first.body.data.id,
      status: "REGISTERED",
      waitlistPosition: null,
    });
    expect(promoted.body.data[0].qrToken).toMatch(/^[0-9a-f]{64}$/);

    const stillWaiting = await myRegistrations(secondWaiting.token);
    expect(stillWaiting.body.data[0]).toMatchObject({
      status: "WAITLISTED",
      qrToken: null,
      waitlistPosition: 1,
    });

    const cancelled = await prisma.registration.findUnique({
      where: { id: seatTicket.body.data.id },
    });
    expect(cancelled).toMatchObject({ status: "CANCELLED", qrToken: null, checkedInAt: null });
    expect(await countByStatus(event.id, "REGISTERED")).toBe(1);
  });

  it("cancels a waitlisted ticket without promoting anyone", async () => {
    const event = await createTestEvent({ capacity: 1 });
    const seat = await createTestStudent();
    const firstWaiting = await createTestStudent();
    const secondWaiting = await createTestStudent();

    await register(event.id, seat.token);
    const first = await register(event.id, firstWaiting.token);
    await register(event.id, secondWaiting.token);

    const response = await cancel(first.body.data.id, firstWaiting.token);
    expect(response.status).toBe(204);

    expect(await countByStatus(event.id, "REGISTERED")).toBe(1);
    expect(await countByStatus(event.id, "WAITLISTED")).toBe(1);

    const second = await myRegistrations(secondWaiting.token);
    expect(second.body.data[0]).toMatchObject({ status: "WAITLISTED", waitlistPosition: 1 });
  });

  it("stays idempotent so a repeated delete promotes only once", async () => {
    const event = await createTestEvent({ capacity: 1 });
    const seat = await createTestStudent();
    const firstWaiting = await createTestStudent();
    const secondWaiting = await createTestStudent();

    const seatTicket = await register(event.id, seat.token);
    await register(event.id, firstWaiting.token);
    await register(event.id, secondWaiting.token);

    expect((await cancel(seatTicket.body.data.id, seat.token)).status).toBe(204);
    expect((await cancel(seatTicket.body.data.id, seat.token)).status).toBe(204);

    expect(await countByStatus(event.id, "REGISTERED")).toBe(1);
    const second = await myRegistrations(secondWaiting.token);
    expect(second.body.data[0].status).toBe("WAITLISTED");
  });

  it("reuses the cancelled row with a fresh QR and reset check-in fields", async () => {
    const event = await createTestEvent({ capacity: 1 });
    const student = await createTestStudent();

    const first = await register(event.id, student.token);
    expect((await cancel(first.body.data.id, student.token)).status).toBe(204);

    // Simulate a historically checked-in row that was cancelled by staff.
    await prisma.registration.update({
      where: { id: first.body.data.id },
      data: { status: "CANCELLED", checkedInAt: new Date(), qrToken: null },
    });

    const second = await register(event.id, student.token);
    expect(second.status).toBe(201);
    expect(second.body.data.id).toBe(first.body.data.id);
    expect(second.body.data.qrToken).not.toBe(first.body.data.qrToken);
    expect(second.body.data.qrToken).toMatch(/^[0-9a-f]{64}$/);

    const row = await prisma.registration.findUnique({ where: { id: first.body.data.id } });
    expect(row).toMatchObject({ status: "REGISTERED", checkedInAt: null, checkedInBy: null });
  });

  it("never exceeds capacity when a cancellation and a registration race", async () => {
    const event = await createTestEvent({ capacity: 1 });
    const seat = await createTestStudent();
    const waiting = await createTestStudent();
    const newcomer = await createTestStudent();

    const seatTicket = await register(event.id, seat.token);
    await register(event.id, waiting.token);

    const [cancelled, registered] = await Promise.all([
      cancel(seatTicket.body.data.id, seat.token),
      register(event.id, newcomer.token),
    ]);

    expect(cancelled.status).toBe(204);
    expect(registered.status).toBe(201);
    expect(await countByStatus(event.id, "REGISTERED")).toBeLessThanOrEqual(1);
    expect(await countByStatus(event.id, "REGISTERED")).toBe(1);

    const rows = await prisma.registration.groupBy({
      by: ["status"],
      where: { eventId: event.id },
      _count: { _all: true },
    });
    const statuses = Object.fromEntries(rows.map((row) => [row.status, row._count._all]));
    expect(statuses).toEqual({ CANCELLED: 1, REGISTERED: 1, WAITLISTED: 1 });
  });

  it("rejects non-owners and checked-in tickets", async () => {
    const event = await createTestEvent({ capacity: 5 });
    const owner = await createTestStudent();
    const stranger = await createTestStudent();

    const ticket = await register(event.id, owner.token);

    const forbidden = await cancel(ticket.body.data.id, stranger.token);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe("FORBIDDEN");

    await prisma.registration.update({
      where: { id: ticket.body.data.id },
      data: { checkedInAt: new Date() },
    });

    const checkedIn = await cancel(ticket.body.data.id, owner.token);
    expect(checkedIn.status).toBe(409);
    expect(checkedIn.body.error.code).toBe("TICKET_ALREADY_CHECKED_IN");

    const missing = await cancel(999_999_999, owner.token);
    expect(missing.status).toBe(404);
  });
});
