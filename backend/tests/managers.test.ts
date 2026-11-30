import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import { signTestToken } from "./helpers/auth.ts";
import {
  createManagedEvent,
  createOtherClubOfficer,
  createTestStudent,
  removeCheckinTestData,
  TEST_CHECKIN_PREFIX,
} from "./helpers/checkin.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

/** An ADMIN token; the row carries the check-in prefix so cleanup removes it. */
async function createAdmin() {
  const user = await prisma.user.create({
    data: {
      name: "Manager Test Admin",
      email: `${TEST_CHECKIN_PREFIX}admin-${randomUUID()}@uit.edu.vn`,
      passwordHash: "not-used-by-manager-tests",
      role: "ADMIN",
    },
    select: { id: true },
  });
  return { id: user.id, token: signTestToken("ADMIN", user.id) };
}

async function emailOf(userId: number): Promise<string> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true },
  });
  return user.email;
}

function listManagers(eventId: number, token: string) {
  return request(app).get(api(`/events/${eventId}/managers`)).set(auth(token));
}

function addManager(eventId: number, email: string, token: string) {
  return request(app)
    .post(api(`/events/${eventId}/managers`))
    .set(auth(token))
    .send({ email });
}

function removeManager(eventId: number, userId: number, token: string) {
  return request(app)
    .delete(api(`/events/${eventId}/managers/${userId}`))
    .set(auth(token));
}

afterEach(async () => {
  await removeCheckinTestData();
});

describe("co-organizers", () => {
  it("lists co-managers and adds one by email for the unit manager", async () => {
    const { event, officer } = await createManagedEvent({ status: "DRAFT" });
    const helper = await createTestStudent();

    const empty = await listManagers(event.id, officer.token);
    expect(empty.status).toBe(200);
    expect(empty.body.data).toEqual([]);

    const created = await addManager(event.id, await emailOf(helper.id), officer.token);
    expect(created.status).toBe(201);
    expect(created.body.data).toEqual({
      id: helper.id,
      name: "Check-in Test User",
      email: await emailOf(helper.id),
    });

    const listed = await listManagers(event.id, officer.token);
    expect(listed.status).toBe(200);
    expect(listed.body.data).toHaveLength(1);
    expect(listed.body.data[0].id).toBe(helper.id);
  });

  it("refuses a duplicate manager and an unknown email", async () => {
    const { event, officer } = await createManagedEvent({ status: "DRAFT" });
    const helper = await createTestStudent();
    const email = await emailOf(helper.id);

    await addManager(event.id, email, officer.token);

    const duplicate = await addManager(event.id, email, officer.token);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("ALREADY_MANAGER");

    const unknown = await addManager(event.id, "nobody@uit.edu.vn", officer.token);
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("USER_NOT_FOUND");

    const invalid = await addManager(event.id, "not-an-email", officer.token);
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("lets the co-manager manage the event and read the list, but not grow it", async () => {
    const { event, officer } = await createManagedEvent({ status: "DRAFT" });
    const coManager = await createTestStudent();
    const outsider = await createTestStudent();
    await addManager(event.id, await emailOf(coManager.id), officer.token);

    const asCoManager = await request(app).get(api(`/events/${event.id}`)).set(auth(coManager.token));
    expect(asCoManager.status).toBe(200);
    expect(asCoManager.body.viewer).toEqual({ canManage: true });

    // A DRAFT event stays invisible to everyone else.
    const asOutsider = await request(app).get(api(`/events/${event.id}`)).set(auth(outsider.token));
    expect(asOutsider.status).toBe(404);

    const list = await listManagers(event.id, coManager.token);
    expect(list.status).toBe(200);

    const add = await addManager(event.id, await emailOf(outsider.id), coManager.token);
    expect(add.status).toBe(403);
    expect(add.body.error.code).toBe("FORBIDDEN");

    const remove = await removeManager(event.id, officer.id, coManager.token);
    expect(remove.status).toBe(403);
  });

  it("refuses an outsider and answers 404 for an unknown event", async () => {
    const { event } = await createManagedEvent({ status: "DRAFT" });
    const outsider = await createTestStudent();

    const list = await listManagers(event.id, outsider.token);
    expect(list.status).toBe(403);

    const remove = await removeManager(event.id, outsider.id, outsider.token);
    expect(remove.status).toBe(403);

    const missing = await listManagers(999_999_999, outsider.token);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("NOT_FOUND");

    const unauthenticated = await request(app).get(api(`/events/${event.id}/managers`));
    expect(unauthenticated.status).toBe(401);
  });

  it("removes a co-manager and revokes the authority", async () => {
    const { event, officer } = await createManagedEvent({ status: "DRAFT" });
    const coManager = await createTestStudent();
    await addManager(event.id, await emailOf(coManager.id), officer.token);

    const removed = await removeManager(event.id, coManager.id, officer.token);
    expect(removed.status).toBe(204);

    const list = await listManagers(event.id, officer.token);
    expect(list.body.data).toEqual([]);

    const again = await removeManager(event.id, coManager.id, officer.token);
    expect(again.status).toBe(404);
    expect(again.body.error.code).toBe("NOT_FOUND");

    const detail = await request(app).get(api(`/events/${event.id}`)).set(auth(coManager.token));
    expect(detail.status).toBe(404);
  });

  it("lets an admin add and remove co-managers", async () => {
    const { event } = await createManagedEvent({ status: "DRAFT" });
    const helper = await createTestStudent();
    const admin = await createAdmin();

    const created = await addManager(event.id, await emailOf(helper.id), admin.token);
    expect(created.status).toBe(201);

    const removed = await removeManager(event.id, helper.id, admin.token);
    expect(removed.status).toBe(204);
  });

  it("gives a co-manager check-in authority on that event only", async () => {
    const { event } = await createManagedEvent({ capacity: 5 });
    const coManager = await createTestStudent();
    const otherOfficer = await createOtherClubOfficer();
    const attendee = await createTestStudent();

    const registration = await request(app)
      .post(api(`/events/${event.id}/registrations`))
      .set(auth(attendee.token));
    expect(registration.status).toBe(201);

    await prisma.eventManager.create({ data: { eventId: event.id, userId: coManager.id } });

    const scan = await request(app)
      .post(api("/check-in"))
      .set(auth(otherOfficer.token))
      .send({ qrToken: registration.body.data.qrToken });
    expect(scan.status).toBe(403);

    const ownScan = await request(app)
      .post(api("/check-in"))
      .set(auth(coManager.token))
      .send({ qrToken: registration.body.data.qrToken });
    expect(ownScan.status).toBe(200);
    expect(ownScan.body.data.pointsAwarded).toBe(5);
  });

  it("lists co-managed events in /me/events without unit authority", async () => {
    const { event, officer } = await createManagedEvent({ status: "PUBLISHED" });
    const coManager = await createTestStudent();

    const before = await request(app).get(api("/me/events")).set(auth(coManager.token));
    expect(before.status).toBe(200);
    expect(before.body.data).toEqual([]);

    await addManager(event.id, await emailOf(coManager.id), officer.token);

    const after = await request(app).get(api("/me/events")).set(auth(coManager.token));
    expect(after.status).toBe(200);
    expect(after.body.meta.total).toBe(1);
    expect(after.body.data[0].id).toBe(event.id);

    // The unit manager still sees the event too.
    const managerList = await request(app).get(api("/me/events")).set(auth(officer.token));
    expect(managerList.body.data.map((item: { id: number }) => item.id)).toContain(event.id);
  });
});
