import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import { signTestToken } from "./helpers/auth.ts";
import {
  addDepartmentStaff,
  addMembership,
  createClubOrganizer,
  createDepartmentOrganizer,
  createTestClub,
  createTestDepartment,
  createTestUser,
  makeEventPayload,
  removeEventTestData,
  TEST_EVENT_PREFIX,
} from "./helpers/events.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;

afterEach(async () => {
  await removeEventTestData();
});

async function clubManagerFixture() {
  const club = await createTestClub();
  const officer = await createTestUser("STUDENT");
  await addMembership(club.id, officer.id, { position: "OFFICER" });
  await createClubOrganizer(club.id);
  return { club, officer, token: signTestToken("STUDENT", officer.id) };
}

async function createDraft(
  organizer: { type: "CLUB" | "DEPARTMENT"; id: number },
  token: string,
  overrides: Parameters<typeof makeEventPayload>[1] = {},
) {
  return request(app)
    .post(api("/events"))
    .set("Authorization", `Bearer ${token}`)
    .send(makeEventPayload(organizer, overrides));
}

describe("POST /api/v1/events", () => {
  it("accepts a DRAFT with no end time and no seat limit", async () => {
    const { club, token } = await clubManagerFixture();

    const response = await createDraft({ type: "CLUB", id: club.id }, token, {
      endTime: null,
      capacity: null,
    });

    expect(response.status).toBe(201);
    expect(response.body.data.endTime).toBeNull();
    expect(response.body.data.capacity).toBeNull();
    expect(response.body.data.seatsLeft).toBeNull();
    expect(response.body.data.isFull).toBe(false);
  });


  it("lets an active club officer create a DRAFT for their club", async () => {
    const { club, token } = await clubManagerFixture();

    const response = await createDraft({ type: "CLUB", id: club.id }, token);

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      status: "DRAFT",
      capacity: 50,
      trainingPoints: 5,
      registeredCount: 0,
      waitlistCount: 0,
      organizer: { type: "CLUB", id: club.id, name: club.name },
    });
  });

  it("forbids a plain member and another club's officer", async () => {
    const clubA = await createTestClub();
    const clubB = await createTestClub();
    await createClubOrganizer(clubA.id);
    await createClubOrganizer(clubB.id);

    const member = await createTestUser("STUDENT");
    await addMembership(clubA.id, member.id, { position: "MEMBER" });
    const officerB = await createTestUser("STUDENT");
    await addMembership(clubB.id, officerB.id, { position: "OFFICER" });

    const payload = makeEventPayload({ type: "CLUB", id: clubA.id });
    for (const actor of [member, officerB]) {
      const response = await request(app)
        .post(api("/events"))
        .set("Authorization", `Bearer ${signTestToken(actor.role, actor.id)}`)
        .send(payload);
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe("FORBIDDEN");
    }
  });

  it("lets an admin create an event for any organizer", async () => {
    const club = await createTestClub();
    await createClubOrganizer(club.id);
    const admin = await createTestUser("ADMIN");

    const response = await request(app)
      .post(api("/events"))
      .set("Authorization", `Bearer ${signTestToken("ADMIN", admin.id)}`)
      .send(makeEventPayload({ type: "CLUB", id: club.id }));

    expect(response.status).toBe(201);
  });

  it("lets matching department staff create, but rejects another department and non-staff users", async () => {
    const department = await createTestDepartment();
    const otherDepartment = await createTestDepartment();
    await createDepartmentOrganizer(department.id);
    await createDepartmentOrganizer(otherDepartment.id);

    const staff = await createTestUser("STAFF");
    await addDepartmentStaff(staff.id, department.id);
    const otherStaff = await createTestUser("STAFF");
    await addDepartmentStaff(otherStaff.id, otherDepartment.id);
    const student = await createTestUser("STUDENT");

    const payload = makeEventPayload({ type: "DEPARTMENT", id: department.id });

    const allowed = await request(app)
      .post(api("/events"))
      .set("Authorization", `Bearer ${signTestToken("STAFF", staff.id)}`)
      .send(payload);
    expect(allowed.status).toBe(201);

    for (const actor of [otherStaff, student]) {
      const denied = await request(app)
        .post(api("/events"))
        .set("Authorization", `Bearer ${signTestToken(actor.role, actor.id)}`)
        .send(payload);
      expect(denied.status).toBe(403);
    }
  });

  it("returns 422 when the organizer row is missing", async () => {
    const club = await createTestClub();
    const officer = await createTestUser("STUDENT");
    await addMembership(club.id, officer.id, { position: "OWNER" });

    const response = await createDraft(
      { type: "CLUB", id: club.id },
      signTestToken("STUDENT", officer.id),
    );

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("ORGANIZER_NOT_CONFIGURED");
  });

  it("enforces exactly one organizer FK and returns ORGANIZER_INVALID", async () => {
    const club = await createTestClub();
    const department = await createTestDepartment();
    const officer = await createTestUser("STUDENT");
    await addMembership(club.id, officer.id, { position: "OFFICER" });
    await prisma.organizer.create({
      data: { type: "CLUB", clubId: club.id, departmentId: department.id },
    });

    const response = await createDraft(
      { type: "CLUB", id: club.id },
      signTestToken("STUDENT", officer.id),
    );

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("ORGANIZER_INVALID");
  });

  it("rejects a club that is not approved", async () => {
    const club = await createTestClub({ status: "PENDING" });
    const officer = await createTestUser("STUDENT");
    await addMembership(club.id, officer.id, { position: "OWNER" });
    await createClubOrganizer(club.id);

    const response = await createDraft(
      { type: "CLUB", id: club.id },
      signTestToken("STUDENT", officer.id),
    );

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("CLUB_NOT_APPROVED");
  });

  it("validates dates, capacity, and points", async () => {
    const { club, token } = await clubManagerFixture();
    const valid = makeEventPayload({ type: "CLUB", id: club.id });

    const invalidPayloads = [
      { ...valid, endTime: valid.startTime },
      { ...valid, registrationDeadline: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString() },
      { ...valid, capacity: 0 },
      { ...valid, trainingPoints: -1 },
      { ...valid, extra: "not allowed" },
    ];

    for (const payload of invalidPayloads) {
      const response = await request(app)
        .post(api("/events"))
        .set("Authorization", `Bearer ${token}`)
        .send(payload);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });
});

describe("GET /api/v1/events", () => {
  it("hides DRAFT from outsiders but shows it to its manager", async () => {
    const { club, token } = await clubManagerFixture();
    const created = await createDraft({ type: "CLUB", id: club.id }, token);
    const id = created.body.data.id;

    const publicList = await request(app).get(api("/events")).query({ search: TEST_EVENT_PREFIX });
    expect(publicList.body.data.map((event: { id: number }) => event.id)).not.toContain(id);

    const publicDetail = await request(app).get(api(`/events/${id}`));
    expect(publicDetail.status).toBe(404);

    const managerDetail = await request(app)
      .get(api(`/events/${id}`))
      .set("Authorization", `Bearer ${token}`);
    expect(managerDetail.status).toBe(200);
    expect(managerDetail.body.data.status).toBe("DRAFT");
    expect(managerDetail.body.viewer).toEqual({ canManage: true });
  });

  it("returns a published event publicly after publish", async () => {
    const { club, token } = await clubManagerFixture();
    const created = await createDraft({ type: "CLUB", id: club.id }, token);
    const id = created.body.data.id;

    expect((await request(app).post(api(`/events/${id}/publish`)).set("Authorization", `Bearer ${token}`)).status).toBe(200);

    const publicList = await request(app).get(api("/events")).query({ search: TEST_EVENT_PREFIX });
    expect(publicList.body.data.map((event: { id: number }) => event.id)).toContain(id);

    const publicDetail = await request(app).get(api(`/events/${id}`));
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.data.status).toBe("PUBLISHED");
    expect(publicDetail.body.viewer).toBeNull();
  });
});

describe("PATCH /api/v1/events/:id", () => {
  it("updates only a DRAFT and only for its manager", async () => {
    const { club, token } = await clubManagerFixture();
    const created = await createDraft({ type: "CLUB", id: club.id }, token);
    const id = created.body.data.id;

    const updated = await request(app)
      .patch(api(`/events/${id}`))
      .set("Authorization", `Bearer ${token}`)
      .send({ name: `${TEST_EVENT_PREFIX}renamed` });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe(`${TEST_EVENT_PREFIX}renamed`);

    const outsider = await createTestUser("STUDENT");
    const denied = await request(app)
      .patch(api(`/events/${id}`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", outsider.id)}`)
      .send({ name: `${TEST_EVENT_PREFIX}hacked` });
    expect(denied.status).toBe(403);

    await request(app).post(api(`/events/${id}/publish`)).set("Authorization", `Bearer ${token}`);
    const publishedEdit = await request(app)
      .patch(api(`/events/${id}`))
      .set("Authorization", `Bearer ${token}`)
      .send({ name: `${TEST_EVENT_PREFIX}published-edited`, location: "Hall B" });
    expect(publishedEdit.status).toBe(200);
    expect(publishedEdit.body.data.name).toBe(`${TEST_EVENT_PREFIX}published-edited`);

    const detail = await request(app).get(api(`/events/${id}`));
    expect(detail.status).toBe(200);
    expect(detail.body.data.changes.length).toBeGreaterThanOrEqual(1);

    await request(app).post(api(`/events/${id}/cancel`)).set("Authorization", `Bearer ${token}`);
    const cancelledEdit = await request(app)
      .patch(api(`/events/${id}`))
      .set("Authorization", `Bearer ${token}`)
      .send({ name: `${TEST_EVENT_PREFIX}late` });
    expect(cancelledEdit.status).toBe(409);
    expect(cancelledEdit.body.error.code).toBe("EVENT_STATE_CONFLICT");
  });

  it("rejects update dates that become inconsistent", async () => {
    const { club, token } = await clubManagerFixture();
    const created = await createDraft({ type: "CLUB", id: club.id }, token);
    const id = created.body.data.id;

    const response = await request(app)
      .patch(api(`/events/${id}`))
      .set("Authorization", `Bearer ${token}`)
      .send({ endTime: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString() });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("event state transitions", () => {
  it("publishes only from DRAFT", async () => {
    const { club, token } = await clubManagerFixture();
    const created = await createDraft({ type: "CLUB", id: club.id }, token);
    const id = created.body.data.id;

    const first = await request(app)
      .post(api(`/events/${id}/publish`))
      .set("Authorization", `Bearer ${token}`);
    expect(first.status).toBe(200);
    expect(first.body.data.status).toBe("PUBLISHED");

    const second = await request(app)
      .post(api(`/events/${id}/publish`))
      .set("Authorization", `Bearer ${token}`);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("EVENT_STATE_CONFLICT");
  });

  it("cancels PUBLISHED and ONGOING events only", async () => {
    const { club, token } = await clubManagerFixture();
    const draft = await createDraft({ type: "CLUB", id: club.id }, token);
    const draftId = draft.body.data.id;

    const draftCancel = await request(app)
      .post(api(`/events/${draftId}/cancel`))
      .set("Authorization", `Bearer ${token}`);
    expect(draftCancel.status).toBe(409);

    const published = await createDraft({ type: "CLUB", id: club.id }, token);
    const publishedId = published.body.data.id;
    await request(app).post(api(`/events/${publishedId}/publish`)).set("Authorization", `Bearer ${token}`);
    const cancelled = await request(app)
      .post(api(`/events/${publishedId}/cancel`))
      .set("Authorization", `Bearer ${token}`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe("CANCELLED");

    const ongoing = await createDraft({ type: "CLUB", id: club.id }, token);
    const ongoingId = ongoing.body.data.id;
    await prisma.event.update({ where: { id: ongoingId }, data: { status: "ONGOING" } });
    const ongoingCancel = await request(app)
      .post(api(`/events/${ongoingId}/cancel`))
      .set("Authorization", `Bearer ${token}`);
    expect(ongoingCancel.status).toBe(200);
    expect(ongoingCancel.body.data.status).toBe("CANCELLED");

    const publicCancelled = await request(app).get(api(`/events/${publishedId}`));
    expect(publicCancelled.status).toBe(404);
  });

  it("preserves registeredCount when rescheduling or cancelling an event", async () => {
    const { club, token } = await clubManagerFixture();
    const student = await createTestUser("STUDENT");
    await prisma.studentProfile.create({
      data: {
        userId: student.id,
        studentId: String(25520000 + (student.id % 9999)).padStart(8, "0"),
        className: "KTPM2025",
      },
    });
    const studentToken = signTestToken("STUDENT", student.id);

    const created = await createDraft({ type: "CLUB", id: club.id }, token);
    const eventId = created.body.data.id;
    await request(app).post(api(`/events/${eventId}/publish`)).set("Authorization", `Bearer ${token}`);

    const reg = await request(app)
      .post(api(`/events/${eventId}/registrations`))
      .set("Authorization", `Bearer ${studentToken}`);
    expect(reg.status).toBe(201);

    const newStart = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const newEnd = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString();
    const rescheduled = await request(app)
      .post(api(`/events/${eventId}/reschedule`))
      .set("Authorization", `Bearer ${token}`)
      .send({ startTime: newStart, endTime: newEnd });
    expect(rescheduled.status).toBe(200);
    expect(rescheduled.body.data.registeredCount).toBe(1);

    const cancelled = await request(app)
      .post(api(`/events/${eventId}/cancel`))
      .set("Authorization", `Bearer ${token}`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.registeredCount).toBe(1);
  });
});

describe("GET /api/v1/events timeframes", () => {
  it("shows the newest event first", async () => {
    const club = await createTestClub();
    const organizer = await createClubOrganizer(club.id);
    const base = {
      organizerId: organizer.id,
      status: "PUBLISHED" as const,
      location: "Test Location",
      capacity: 10,
      trainingPoints: 0,
    };
    const olderStart = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const newerStart = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);

    await prisma.event.create({
      data: {
        ...base,
        name: `${TEST_EVENT_PREFIX}sort-older`,
        startTime: olderStart,
        endTime: new Date(olderStart.getTime() + 60 * 60 * 1000),
        registrationDeadline: new Date(olderStart.getTime() - 60 * 60 * 1000),
      },
    });
    await prisma.event.create({
      data: {
        ...base,
        name: `${TEST_EVENT_PREFIX}sort-newer`,
        startTime: newerStart,
        endTime: new Date(newerStart.getTime() + 60 * 60 * 1000),
        registrationDeadline: new Date(newerStart.getTime() - 60 * 60 * 1000),
      },
    });

    const response = await request(app).get(api("/events?timeframe=all&limit=100"));
    const names = response.body.data.map((event: { name: string }) => event.name);
    expect(names.indexOf(`${TEST_EVENT_PREFIX}sort-newer`)).toBeLessThan(
      names.indexOf(`${TEST_EVENT_PREFIX}sort-older`),
    );
  });

  it("keeps a finished event in past whether its status is ENDED or PUBLISHED", async () => {
    const club = await createTestClub();
    const organizer = await createClubOrganizer(club.id);
    const pastStart = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    const pastEnd = new Date(pastStart.getTime() + 2 * 60 * 60 * 1000);
    const base = {
      organizerId: organizer.id,
      location: "Test Location",
      capacity: 10,
      trainingPoints: 0,
      startTime: pastStart,
      endTime: pastEnd,
      registrationDeadline: new Date(pastStart.getTime() - 24 * 60 * 60 * 1000),
    };

    await prisma.event.create({
      data: { ...base, name: `${TEST_EVENT_PREFIX}ended-status`, status: "ENDED" },
    });
    await prisma.event.create({
      data: { ...base, name: `${TEST_EVENT_PREFIX}published-past`, status: "PUBLISHED" },
    });
    await prisma.event.create({
      data: { ...base, name: `${TEST_EVENT_PREFIX}draft-past`, status: "DRAFT" },
    });
    await prisma.event.create({
      data: { ...base, name: `${TEST_EVENT_PREFIX}cancelled-past`, status: "CANCELLED" },
    });

    const past = await request(app).get(api("/events?timeframe=past&limit=100"));
    const pastNames = past.body.data.map((event: { name: string }) => event.name);
    expect(pastNames).toContain(`${TEST_EVENT_PREFIX}ended-status`);
    expect(pastNames).toContain(`${TEST_EVENT_PREFIX}published-past`);
    expect(pastNames).not.toContain(`${TEST_EVENT_PREFIX}draft-past`);
    expect(pastNames).not.toContain(`${TEST_EVENT_PREFIX}cancelled-past`);

    const upcoming = await request(app).get(api("/events?timeframe=upcoming&limit=100"));
    const upcomingNames = upcoming.body.data.map((event: { name: string }) => event.name);
    expect(upcomingNames).not.toContain(`${TEST_EVENT_PREFIX}ended-status`);
    expect(upcomingNames).not.toContain(`${TEST_EVENT_PREFIX}published-past`);
  });

  it("judges an event without an end time by the same estimate as phase", async () => {
    const club = await createTestClub();
    const organizer = await createClubOrganizer(club.id);
    const longAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);

    await prisma.event.create({
      data: {
        name: `${TEST_EVENT_PREFIX}open-end`,
        organizerId: organizer.id,
        status: "PUBLISHED",
        location: "Test Location",
        capacity: null,
        trainingPoints: 0,
        startTime: longAgo,
        endTime: null,
        registrationDeadline: new Date(longAgo.getTime() - 60 * 60 * 1000),
      },
    });

    const past = await request(app).get(api("/events?timeframe=past&limit=100"));
    expect(past.body.data.map((event: { name: string }) => event.name)).toContain(
      `${TEST_EVENT_PREFIX}open-end`,
    );
  });
});
