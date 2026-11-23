import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import { signTestToken } from "./helpers/auth.ts";
import {
  createListedEvent,
  listedManagerFor,
  removeListedTestData,
  TEST_LISTED_PREFIX,
} from "./helpers/listed-events.ts";
import { removeEventTestData } from "./helpers/events.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const futureStart = new Date(now + 5 * DAY);
const futureEnd = new Date(now + 5 * DAY + 2 * 60 * 60 * 1000);
const pastStart = new Date(now - 3 * DAY);
const pastEnd = new Date(now - 3 * DAY + 2 * 60 * 60 * 1000);

afterEach(async () => {
  // Listed rows must go first: their organizers come from the shared fixture.
  await removeListedTestData();
  await removeEventTestData();
});

describe("LISTED events in the public API", () => {
  it("returns a listed event with null counters and a time-based phase", async () => {
    const { event } = await createListedEvent({ startTime: futureStart, endTime: futureEnd });

    const response = await request(app).get(api(`/events/${event.id}`));

    expect(response.status).toBe(200);
    const body = response.body.data;
    expect(body.listingType).toBe("LISTED");
    expect(body.phase).toBe("UPCOMING");
    expect(body.registeredCount).toBeNull();
    expect(body.waitlistCount).toBeNull();
    expect(body.seatsLeft).toBeNull();
    expect(body.isFull).toBeNull();
    expect(body.trainingPoints).toBeNull();
    expect(body.sourceUrl).toContain("forum.uit.edu.vn");
    expect(body.sourceChannel).toBe("OFFICIAL_SITE");
    expect(body.registrationUrl).toBe("https://forms.gle/test-listed");
    expect(body.partnerName).toBe("Doanh nghiệp test");
    expect(body.sourceCheckedAt).toBe("2026-11-22T03:00:00.000Z");
  });

  it("marks a listed event as ENDED once its end time has passed", async () => {
    const { event } = await createListedEvent({ startTime: pastStart, endTime: pastEnd });

    const response = await request(app).get(api(`/events/${event.id}`));

    expect(response.status).toBe(200);
    expect(response.body.data.phase).toBe("ENDED");
  });

  it("filters by timeframe and orders past events newest first", async () => {
    const recent = await createListedEvent({
      startTime: new Date(now - 1 * DAY),
      endTime: new Date(now - 1 * DAY + 60 * 60 * 1000),
      name: `${TEST_LISTED_PREFIX}recent`,
    });
    const older = await createListedEvent({
      startTime: new Date(now - 10 * DAY),
      endTime: new Date(now - 10 * DAY + 60 * 60 * 1000),
      name: `${TEST_LISTED_PREFIX}older`,
    });
    const upcoming = await createListedEvent({
      startTime: futureStart,
      endTime: futureEnd,
      name: `${TEST_LISTED_PREFIX}upcoming`,
    });

    const upcomingList = await request(app).get(api("/events?timeframe=upcoming&limit=100"));
    const upcomingNames = upcomingList.body.data.map((event: { name: string }) => event.name);
    expect(upcomingNames).toContain(upcoming.event.name);
    expect(upcomingNames).not.toContain(recent.event.name);

    const pastList = await request(app).get(api("/events?timeframe=past&limit=100"));
    const pastNames = pastList.body.data.map((event: { name: string }) => event.name);
    expect(pastNames).toContain(recent.event.name);
    expect(pastNames).toContain(older.event.name);
    expect(pastNames).not.toContain(upcoming.event.name);
    expect(pastNames.indexOf(recent.event.name)).toBeLessThan(
      pastNames.indexOf(older.event.name),
    );

    const all = await request(app).get(api("/events?timeframe=all&limit=100"));
    const allNames = all.body.data.map((event: { name: string }) => event.name);
    expect(allNames).toContain(recent.event.name);
    expect(allNames).toContain(upcoming.event.name);
  });

  it("rejects an unknown timeframe", async () => {
    const response = await request(app).get(api("/events?timeframe=soon"));
    expect(response.status).toBe(400);
  });

  it("refuses to register for a listed event", async () => {
    const { event } = await createListedEvent({ startTime: futureStart, endTime: futureEnd });
    const student = await prisma.user.create({
      data: {
        name: "Listed Test Student",
        email: `${TEST_LISTED_PREFIX}student-${Date.now()}@uit.edu.vn`,
        passwordHash: "not-used",
        role: "STUDENT",
        studentProfile: { create: { studentId: String(20_000_000 + Date.now() % 1_000_000), className: "UIT" } },
      },
      select: { id: true },
    });

    const response = await request(app)
      .post(api(`/events/${event.id}/registrations`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", student.id)}`);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EVENT_NOT_REGISTRABLE");
    await prisma.user.delete({ where: { id: student.id } });
  });

  it("refuses check-in for a listed event and writes no training point", async () => {
    const { event, organizer } = await createListedEvent({
      startTime: futureStart,
      endTime: futureEnd,
    });
    const staff = await listedManagerFor(organizer.id);
    // A ticket must never exist for a LISTED event; force one to prove the guard.
    const student = await prisma.user.create({
      data: {
        name: "Listed Ticket Owner",
        email: `${TEST_LISTED_PREFIX}ticket-${Date.now()}@uit.edu.vn`,
        passwordHash: "not-used",
        role: "STUDENT",
        studentProfile: { create: { studentId: String(30_000_000 + Date.now() % 1_000_000), className: "UIT" } },
      },
      select: { id: true },
    });
    const registration = await prisma.registration.create({
      data: {
        userId: student.id,
        eventId: event.id,
        status: "REGISTERED",
        qrToken: `listed-test-qr-${Date.now()}`,
      },
      select: { qrToken: true },
    });

    const response = await request(app)
      .post(api("/check-in"))
      .set("Authorization", `Bearer ${signTestToken("STAFF", staff.id)}`)
      .send({ qrToken: registration.qrToken });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EVENT_NOT_CHECKABLE");
    expect(await prisma.trainingPointLog.count({ where: { eventId: event.id } })).toBe(0);

    await prisma.registration.deleteMany({ where: { eventId: event.id } });
    await prisma.user.delete({ where: { id: student.id } });
  });

  it("blocks management endpoints and hides the event from /me/events", async () => {
    const { event, organizer } = await createListedEvent({
      startTime: futureStart,
      endTime: futureEnd,
    });
    const staff = await listedManagerFor(organizer.id);
    const token = signTestToken("STAFF", staff.id);

    const publish = await request(app)
      .post(api(`/events/${event.id}/publish`))
      .set("Authorization", `Bearer ${token}`);
    expect(publish.status).toBe(409);
    expect(publish.body.error.code).toBe("EVENT_NOT_MANAGED");

    const cancel = await request(app)
      .post(api(`/events/${event.id}/cancel`))
      .set("Authorization", `Bearer ${token}`);
    expect(cancel.status).toBe(409);
    expect(cancel.body.error.code).toBe("EVENT_NOT_MANAGED");

    const patch = await request(app)
      .patch(api(`/events/${event.id}`))
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Should not change" });
    expect(patch.status).toBe(409);
    expect(patch.body.error.code).toBe("EVENT_NOT_MANAGED");

    const mine = await request(app)
      .get(api("/me/events?limit=100"))
      .set("Authorization", `Bearer ${token}`);
    expect(mine.status).toBe(200);
    expect(mine.body.data.some((item: { id: number }) => item.id === event.id)).toBe(false);

    const detail = await request(app)
      .get(api(`/events/${event.id}`))
      .set("Authorization", `Bearer ${token}`);
    expect(detail.body.viewer.canManage).toBe(false);
  });
});
