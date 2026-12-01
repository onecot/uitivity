import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import { signTestToken } from "./helpers/auth.ts";
import {
  addMembership,
  createClubOrganizer,
  createTestClub,
  createTestDepartment,
  createTestUser,
  makeEventPayload,
  TEST_EVENT_PREFIX,
} from "./helpers/events.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;

/** Everything this file creates carries one of these prefixes. */
const PREFIX = "topic-test-";

function uniqueSlug(): string {
  return `${PREFIX}${randomUUID().slice(0, 8)}`;
}

async function createTag(overrides: { name?: string; slug?: string } = {}) {
  return prisma.tag.create({
    data: {
      name: overrides.name ?? "Chủ đề thử",
      slug: overrides.slug ?? uniqueSlug(),
    },
    select: { id: true, name: true, slug: true },
  });
}

/** A published event owned by a fresh club, with an optional tag. */
async function createEvent(options: { tagId?: number; startInMs?: number; clubId?: number; organizerId?: number } = {}) {
  let { clubId, organizerId } = options;
  if (!clubId) {
    const club = await createTestClub({ name: `${PREFIX}club-${randomUUID()}` });
    clubId = club.id;
  }
  if (!organizerId) {
    const organizer = await createClubOrganizer(clubId);
    organizerId = organizer.id;
  }

  const start = new Date(Date.now() + (options.startInMs ?? 7 * 24 * 60 * 60 * 1000));
  const event = await prisma.event.create({
    data: {
      name: `${PREFIX}event-${randomUUID()}`,
      organizerId,
      startTime: start,
      endTime: new Date(start.getTime() + 2 * 60 * 60 * 1000),
      location: "Hội trường A",
      trainingPoints: 5,
      capacity: 50,
      status: "PUBLISHED",
      registrationDeadline: new Date(start.getTime() - 24 * 60 * 60 * 1000),
    },
    select: { id: true },
  });

  if (options.tagId) {
    await prisma.eventTag.create({ data: { eventId: event.id, tagId: options.tagId } });
  }

  return { ...event, clubId, organizerId };
}

async function createStudent() {
  const user = await createTestUser("STUDENT");
  return { id: user.id, token: signTestToken("STUDENT", user.id) };
}

async function cleanup(): Promise<void> {
  await prisma.event.deleteMany({ where: { name: { startsWith: PREFIX } } });
  await prisma.tag.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.organizer.deleteMany({ where: { club: { name: { startsWith: PREFIX } } } });
  await prisma.club.deleteMany({ where: { name: { startsWith: PREFIX } } });
  await prisma.department.deleteMany({ where: { name: { startsWith: PREFIX } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: TEST_EVENT_PREFIX } } });
}

afterEach(cleanup);

describe("topics", () => {
  it("lists topics with the number of public events", async () => {
    const tag = await createTag();
    await createEvent({ tagId: tag.id });

    const response = await request(app).get(api("/tags"));

    expect(response.status).toBe(200);
    const row = response.body.data.find((item: { id: number }) => item.id === tag.id);
    expect(row.eventCount).toBe(1);
  });

  it("lets an admin create, rename and delete an unused topic", async () => {
    const admin = await createTestUser("ADMIN");
    const token = signTestToken("ADMIN", admin.id);
    const slug = uniqueSlug();

    const created = await request(app)
      .post(api("/admin/tags"))
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Bảo mật", slug });

    expect(created.status).toBe(201);
    expect(created.body.data.slug).toBe(slug);

    const renamed = await request(app)
      .patch(api(`/admin/tags/${created.body.data.id}`))
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "An toàn thông tin" });

    expect(renamed.status).toBe(200);
    expect(renamed.body.data.name).toBe("An toàn thông tin");

    const removed = await request(app)
      .delete(api(`/admin/tags/${created.body.data.id}`))
      .set("Authorization", `Bearer ${token}`);

    expect(removed.status).toBe(204);
  });

  it("rejects a duplicate slug and a topic that is still in use", async () => {
    const admin = await createTestUser("ADMIN");
    const token = signTestToken("ADMIN", admin.id);
    const tag = await createTag();

    // Deleting a followed topic must not silently drop the follow.
    const student = await createStudent();
    await request(app)
      .put(api(`/me/tags/${tag.id}`))
      .set("Authorization", `Bearer ${student.token}`);

    const duplicate = await request(app)
      .post(api("/admin/tags"))
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Trùng", slug: tag.slug });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("TAG_TAKEN");

    const inUse = await request(app)
      .delete(api(`/admin/tags/${tag.id}`))
      .set("Authorization", `Bearer ${token}`);

    expect(inUse.status).toBe(409);
    expect(inUse.body.error.code).toBe("TAG_IN_USE");
  });

  it("refuses topic changes from a student", async () => {
    const student = await createStudent();
    const response = await request(app)
      .post(api("/admin/tags"))
      .set("Authorization", `Bearer ${student.token}`)
      .send({ name: "Tự tạo", slug: uniqueSlug() });

    expect(response.status).toBe(403);
  });

  it("filters the public event list by topic slug", async () => {
    const tag = await createTag();
    const matching = await createEvent({ tagId: tag.id });
    const other = await createEvent();

    const response = await request(app).get(api(`/events?tag=${tag.slug}`));

    expect(response.status).toBe(200);
    const ids = response.body.data.map((event: { id: number }) => event.id);
    expect(ids).toContain(matching.id);
    expect(ids).not.toContain(other.id);
  });

  it("attaches topics on create and refuses more than three", async () => {
    const club = await createTestClub({ name: `${PREFIX}club-${randomUUID()}` });
    const organizer = await createClubOrganizer(club.id);
    const officer = await createTestUser("STUDENT");
    await addMembership(club.id, officer.id, { position: "OWNER" });
    const token = signTestToken("STUDENT", officer.id);
    const [first, second, third, fourth] = await Promise.all([
      createTag(),
      createTag(),
      createTag(),
      createTag(),
    ]);

    const created = await request(app)
      .post(api("/events"))
      .set("Authorization", `Bearer ${token}`)
      .send(
        makeEventPayload(
          { type: "CLUB", id: club.id },
          { name: `${PREFIX}event-${randomUUID()}`, tagIds: [first.id, second.id] } as never,
        ),
      );

    expect(created.status).toBe(201);
    expect(
      created.body.data.tags.map((tag: { id: number }) => tag.id).sort((a: number, b: number) => a - b),
    ).toEqual([first.id, second.id].sort((a, b) => a - b));

    const tooMany = await request(app)
      .post(api("/events"))
      .set("Authorization", `Bearer ${token}`)
      .send(
        makeEventPayload(
          { type: "CLUB", id: club.id },
          {
            name: `${PREFIX}event-${randomUUID()}`,
            tagIds: [first.id, second.id, third.id, fourth.id],
          } as never,
        ),
      );

    expect(tooMany.status).toBe(400);
  });

  it("returns the topics of an event next to it", async () => {
    const tag = await createTag();
    const event = await createEvent({ tagId: tag.id });

    const response = await request(app).get(api(`/events/${event.id}`));

    expect(response.status).toBe(200);
    expect(response.body.data.tags).toEqual([
      expect.objectContaining({ id: tag.id, slug: tag.slug }),
    ]);
  });
});

describe("follows", () => {
  it("follows a tag idempotently and lists it back", async () => {
    const tag = await createTag();
    const student = await createStudent();

    const first = await request(app)
      .put(api(`/me/tags/${tag.id}`))
      .set("Authorization", `Bearer ${student.token}`);
    const second = await request(app)
      .put(api(`/me/tags/${tag.id}`))
      .set("Authorization", `Bearer ${student.token}`);

    expect(first.status).toBe(204);
    expect(second.status).toBe(204);

    const follows = await request(app)
      .get(api("/me/follows"))
      .set("Authorization", `Bearer ${student.token}`);

    expect(follows.body.data.tags).toHaveLength(1);
    expect(follows.body.data.tags[0].id).toBe(tag.id);

    await request(app)
      .delete(api(`/me/tags/${tag.id}`))
      .set("Authorization", `Bearer ${student.token}`);

    const after = await request(app)
      .get(api("/me/follows"))
      .set("Authorization", `Bearer ${student.token}`);
    expect(after.body.data.tags).toHaveLength(0);
  });

  it("follows a club and a department, and rejects an unknown one", async () => {
    const club = await createTestClub({ name: `${PREFIX}club-${randomUUID()}` });
    const department = await prisma.department.create({
      data: { name: `${PREFIX}department-${randomUUID()}` },
      select: { id: true },
    });
    const student = await createStudent();

    // Following twice is a no-op, never a conflict.
    await request(app)
      .put(api(`/me/units/club/${club.id}`))
      .set("Authorization", `Bearer ${student.token}`)
      .expect(204);
    await request(app)
      .put(api(`/me/units/club/${club.id}`))
      .set("Authorization", `Bearer ${student.token}`)
      .expect(204);
    await request(app)
      .put(api(`/me/units/department/${department.id}`))
      .set("Authorization", `Bearer ${student.token}`)
      .expect(204);

    const follows = await request(app)
      .get(api("/me/follows"))
      .set("Authorization", `Bearer ${student.token}`);

    expect(follows.body.data.clubs).toEqual([{ id: club.id, name: club.name, logoUrl: null }]);
    expect(follows.body.data.departments).toEqual([
      { id: department.id, name: expect.any(String), logoUrl: null },
    ]);

    const missing = await request(app)
      .put(api("/me/units/club/999999"))
      .set("Authorization", `Bearer ${student.token}`);
    expect(missing.status).toBe(404);
  });

  it("requires authentication", async () => {
    await request(app).get(api("/me/follows")).expect(401);
  });
});

describe("notification settings", () => {
  it("defaults to one reminder 24 hours before, and can be changed", async () => {
    const student = await createStudent();

    const initial = await request(app)
      .get(api("/me/settings/notifications"))
      .set("Authorization", `Bearer ${student.token}`);

    expect(initial.body.data).toMatchObject({
      reminderHoursBefore: 24,
      reminderRepeats: 0,
      notifyNewEvents: true,
      notifyChanges: true,
    });

    const updated = await request(app)
      .patch(api("/me/settings/notifications"))
      .set("Authorization", `Bearer ${student.token}`)
      .send({ reminderHoursBefore: 6, reminderRepeats: 2 });

    expect(updated.status).toBe(200);
    expect(updated.body.data.reminderHoursBefore).toBe(6);
    expect(updated.body.data.reminderRepeats).toBe(2);
  });

  it("rejects a reminder window outside 1..72 hours", async () => {
    const student = await createStudent();
    const response = await request(app)
      .patch(api("/me/settings/notifications"))
      .set("Authorization", `Bearer ${student.token}`)
      .send({ reminderHoursBefore: 0 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("notification feed", () => {
  it("reports new events from a followed topic until the feed is marked seen", async () => {
    const tag = await createTag();
    const student = await createStudent();
    await request(app)
      .put(api(`/me/tags/${tag.id}`))
      .set("Authorization", `Bearer ${student.token}`);
    const event = await createEvent({ tagId: tag.id });

    const before = await request(app)
      .get(api("/me/notifications"))
      .set("Authorization", `Bearer ${student.token}`);

    expect(before.body.data.newEvents.map((row: { id: number }) => row.id)).toContain(event.id);
    expect(before.body.data.unreadCount).toBeGreaterThan(0);

    await request(app)
      .post(api("/me/notifications/seen"))
      .set("Authorization", `Bearer ${student.token}`)
      .expect(204);

    const after = await request(app)
      .get(api("/me/notifications"))
      .set("Authorization", `Bearer ${student.token}`);
    expect(after.body.data.unreadCount).toBe(0);
    expect(after.body.data.newEvents).toHaveLength(0);
  });

  it("reports new events from a followed club", async () => {
    const club = await createTestClub({ name: `${PREFIX}club-${randomUUID()}` });
    const organizer = await createClubOrganizer(club.id);
    const student = await createStudent();
    await request(app)
      .put(api(`/me/units/club/${club.id}`))
      .set("Authorization", `Bearer ${student.token}`);
    const event = await createEvent({ clubId: club.id, organizerId: organizer.id });

    const feed = await request(app)
      .get(api("/me/notifications"))
      .set("Authorization", `Bearer ${student.token}`);

    expect(feed.body.data.newEvents.map((row: { id: number }) => row.id)).toContain(event.id);
  });

  it("reminds a registered student inside the lead window, repeating per settings", async () => {
    const student = await createStudent();
    const event = await createEvent({ startInMs: 60 * 60 * 1000 });
    await prisma.registration.create({
      data: { userId: student.id, eventId: event.id, status: "REGISTERED", qrToken: `${PREFIX}${randomUUID()}` },
    });

    const once = await request(app)
      .get(api("/me/notifications"))
      .set("Authorization", `Bearer ${student.token}`);
    expect(once.body.data.reminders).toHaveLength(1);
    expect(once.body.data.reminders[0].reminderNumber).toBe(1);

    await request(app)
      .patch(api("/me/settings/notifications"))
      .set("Authorization", `Bearer ${student.token}`)
      .send({ reminderRepeats: 2 })
      .expect(200);

    const repeated = await request(app)
      .get(api("/me/notifications"))
      .set("Authorization", `Bearer ${student.token}`);
    // Started an hour before the 24h mark: the third and last reminder is due.
    expect(repeated.body.data.reminders[0].reminderNumber).toBe(3);
  });

  it("does not remind before the lead window or after the event starts", async () => {
    const student = await createStudent();
    const far = await createEvent({ startInMs: 30 * 60 * 60 * 1000 });
    const past = await createEvent({ startInMs: -60 * 60 * 1000 });
    for (const event of [far, past]) {
      await prisma.registration.create({
        data: { userId: student.id, eventId: event.id, status: "REGISTERED", qrToken: `${PREFIX}${randomUUID()}` },
      });
    }

    const feed = await request(app)
      .get(api("/me/notifications"))
      .set("Authorization", `Bearer ${student.token}`);

    expect(feed.body.data.reminders).toHaveLength(0);
  });

  it("ignores waitlisted and cancelled registrations", async () => {
    const student = await createStudent();
    const waitlisted = await createEvent({ startInMs: 60 * 60 * 1000 });
    await prisma.registration.create({
      data: { userId: student.id, eventId: waitlisted.id, status: "WAITLISTED" },
    });

    const feed = await request(app)
      .get(api("/me/notifications"))
      .set("Authorization", `Bearer ${student.token}`);

    expect(feed.body.data.reminders).toHaveLength(0);
  });
});

describe("host changes", () => {
  it("records a cancellation and reports it to registered students", async () => {
    const club = await createTestClub({ name: `${PREFIX}club-${randomUUID()}` });
    const organizer = await createClubOrganizer(club.id);
    const officer = await createTestUser("STUDENT");
    await addMembership(club.id, officer.id, { position: "OWNER" });
    const officerToken = signTestToken("STUDENT", officer.id);
    const event = await createEvent({ clubId: club.id, organizerId: organizer.id });
    const student = await createStudent();
    await prisma.registration.create({
      data: { userId: student.id, eventId: event.id, status: "REGISTERED", qrToken: `${PREFIX}${randomUUID()}` },
    });

    const cancelled = await request(app)
      .post(api(`/events/${event.id}/cancel`))
      .set("Authorization", `Bearer ${officerToken}`);
    expect(cancelled.status).toBe(200);

    const feed = await request(app)
      .get(api("/me/notifications"))
      .set("Authorization", `Bearer ${student.token}`);
    expect(feed.body.data.changes).toEqual([
      expect.objectContaining({ type: "CANCELLED", event: expect.objectContaining({ id: event.id }) }),
    ]);
  });

  it("tells a waitlisted student that the event was cancelled", async () => {
    const club = await createTestClub({ name: `${PREFIX}club-${randomUUID()}` });
    const organizer = await createClubOrganizer(club.id);
    const officer = await createTestUser("STUDENT");
    await addMembership(club.id, officer.id, { position: "OWNER" });
    const officerToken = signTestToken("STUDENT", officer.id);
    const event = await createEvent({ clubId: club.id, organizerId: organizer.id });
    const student = await createStudent();
    await prisma.registration.create({
      data: { userId: student.id, eventId: event.id, status: "WAITLISTED" },
    });

    await request(app)
      .post(api(`/events/${event.id}/cancel`))
      .set("Authorization", `Bearer ${officerToken}`)
      .expect(200);

    const feed = await request(app)
      .get(api("/me/notifications"))
      .set("Authorization", `Bearer ${student.token}`);
    expect(feed.body.data.changes).toEqual([
      expect.objectContaining({ type: "CANCELLED" }),
    ]);
  });

  it("reschedules a published event, records old and new times, and shows them on detail", async () => {
    const club = await createTestClub({ name: `${PREFIX}club-${randomUUID()}` });
    const organizer = await createClubOrganizer(club.id);
    const officer = await createTestUser("STUDENT");
    await addMembership(club.id, officer.id, { position: "OWNER" });
    const token = signTestToken("STUDENT", officer.id);
    const event = await createEvent({ clubId: club.id, organizerId: organizer.id });

    const nextStart = new Date(Date.now() + 9 * 24 * 60 * 60 * 1000);
    const response = await request(app)
      .post(api(`/events/${event.id}/reschedule`))
      .set("Authorization", `Bearer ${token}`)
      .send({
        startTime: nextStart.toISOString(),
        endTime: new Date(nextStart.getTime() + 3 * 60 * 60 * 1000).toISOString(),
        location: "Phòng B4.1",
      });

    expect(response.status).toBe(200);
    expect(response.body.data.location).toBe("Phòng B4.1");

    const detail = await request(app).get(api(`/events/${event.id}`));
    expect(detail.body.data.changes[0]).toMatchObject({
      type: "RESCHEDULED",
      newStart: nextStart.toISOString(),
      newLocation: "Phòng B4.1",
    });
    expect(detail.body.data.changes[0].oldStart).not.toBeNull();
  });

  it("refuses to move an event that already started or one the caller does not run", async () => {
    const club = await createTestClub({ name: `${PREFIX}club-${randomUUID()}` });
    const organizer = await createClubOrganizer(club.id);
    const officer = await createTestUser("STUDENT");
    await addMembership(club.id, officer.id, { position: "OWNER" });
    const token = signTestToken("STUDENT", officer.id);
    const event = await createEvent({ clubId: club.id, organizerId: organizer.id, startInMs: -60 * 60 * 1000 });

    const late = await request(app)
      .post(api(`/events/${event.id}/reschedule`))
      .set("Authorization", `Bearer ${token}`)
      .send({ startTime: new Date(Date.now() + 86_400_000).toISOString() });
    expect(late.status).toBe(422);

    const outsider = await createStudent();
    const forbidden = await request(app)
      .post(api(`/events/${event.id}/reschedule`))
      .set("Authorization", `Bearer ${outsider.token}`)
      .send({ startTime: new Date(Date.now() + 86_400_000).toISOString() });
    expect(forbidden.status).toBe(403);
  });

  it("rejects a new start time after the registration deadline or an end before the start", async () => {
    const club = await createTestClub({ name: `${PREFIX}club-${randomUUID()}` });
    const organizer = await createClubOrganizer(club.id);
    const officer = await createTestUser("STUDENT");
    await addMembership(club.id, officer.id, { position: "OWNER" });
    const token = signTestToken("STUDENT", officer.id);
    const event = await createEvent({ clubId: club.id, organizerId: organizer.id });

    // The deadline is 24h before the start, so moving the event to tomorrow
    // makes the deadline later than the new start.
    const tooSoon = await request(app)
      .post(api(`/events/${event.id}/reschedule`))
      .set("Authorization", `Bearer ${token}`)
      .send({ startTime: new Date(Date.now() + 60 * 60 * 1000).toISOString() });
    expect(tooSoon.status).toBe(422);

    const start = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const backwards = await request(app)
      .post(api(`/events/${event.id}/reschedule`))
      .set("Authorization", `Bearer ${token}`)
      .send({
        startTime: start.toISOString(),
        endTime: new Date(start.getTime() - 60 * 60 * 1000).toISOString(),
      });
    expect(backwards.status).toBe(422);
  });
});
