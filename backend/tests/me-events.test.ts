import request from "supertest";
import { createApp } from "../src/app.ts";
import {
  addDepartmentStaff,
  addMembership,
  addRegistration,
  createClubOrganizer,
  createDepartmentOrganizer,
  createTestClub,
  createTestDepartment,
  createTestEvent,
  createTestUser,
  createUserOrganizer,
  removeMeEventsTestData,
} from "./helpers/me-events.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;

function auth(token?: string) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

afterEach(async () => {
  await removeMeEventsTestData();
});

describe("GET /api/v1/me/events", () => {
  it("shows a club officer every status of their club, and nothing from another club", async () => {
    const clubA = await createTestClub();
    const clubB = await createTestClub();
    const organizerA = await createClubOrganizer(clubA.id);
    const organizerB = await createClubOrganizer(clubB.id);

    const officer = await createTestUser("STUDENT");
    await addMembership(clubA.id, officer.id, { position: "OFFICER" });

    const draftA = await createTestEvent(organizerA.id, { status: "DRAFT" });
    const publishedA = await createTestEvent(organizerA.id, { status: "PUBLISHED" });
    const cancelledA = await createTestEvent(organizerA.id, { status: "CANCELLED" });
    await createTestEvent(organizerB.id, { status: "PUBLISHED" });

    // A USER organizer is never manageable in this delivery.
    await createUserOrganizer(officer.id);

    const response = await request(app).get(api("/me/events")).set(auth(officer.token));

    expect(response.status).toBe(200);
    expect(response.body.meta.total).toBe(3);
    const ids = response.body.data.map((event: { id: number }) => event.id);
    expect(ids.sort()).toEqual([draftA.id, publishedA.id, cancelledA.id].sort());
    expect(response.body.data[0]).toMatchObject({
      organizer: { type: "CLUB", id: clubA.id, name: clubA.name },
    });
    expect(response.body.data.every((event: { checkedInCount: number }) => event.checkedInCount === 0)).toBe(
      true,
    );
  });

  it("lets matching department staff see their department, and only theirs", async () => {
    const departmentX = await createTestDepartment();
    const departmentY = await createTestDepartment();
    const organizerX = await createDepartmentOrganizer(departmentX.id);
    const organizerY = await createDepartmentOrganizer(departmentY.id);

    const staffX = await createTestUser("STAFF");
    await addDepartmentStaff(staffX.id, departmentX.id);
    const staffY = await createTestUser("STAFF");
    await addDepartmentStaff(staffY.id, departmentY.id);

    const eventX = await createTestEvent(organizerX.id, { status: "DRAFT" });
    const eventY = await createTestEvent(organizerY.id, { status: "PUBLISHED" });

    const xResponse = await request(app).get(api("/me/events")).set(auth(staffX.token));
    expect(xResponse.status).toBe(200);
    expect(xResponse.body.data.map((event: { id: number }) => event.id)).toEqual([eventX.id]);

    const yResponse = await request(app).get(api("/me/events")).set(auth(staffY.token));
    expect(yResponse.status).toBe(200);
    expect(yResponse.body.data.map((event: { id: number }) => event.id)).toEqual([eventY.id]);
  });

  it("returns an empty list for plain members, pending members, students without a role, and admins", async () => {
    const club = await createTestClub();
    const organizer = await createClubOrganizer(club.id);
    await createTestEvent(organizer.id, { status: "PUBLISHED" });

    const member = await createTestUser("STUDENT");
    await addMembership(club.id, member.id, { position: "MEMBER" });

    const pendingOwner = await createTestUser("STUDENT");
    await addMembership(club.id, pendingOwner.id, { status: "PENDING", position: "OWNER" });

    const student = await createTestUser("STUDENT");
    const admin = await createTestUser("ADMIN");

    for (const actor of [member, pendingOwner, student]) {
      const events = await request(app).get(api("/me/events")).set(auth(actor.token));
      expect(events.status).toBe(200);
      expect(events.body.data).toEqual([]);
      expect(events.body.meta.total).toBe(0);

      const organizers = await request(app).get(api("/me/organizers")).set(auth(actor.token));
      expect(organizers.status).toBe(200);
      expect(organizers.body.data).toEqual([]);
    }

    const adminEvents = await request(app).get(api("/me/events")).set(auth(admin.token));
    expect(adminEvents.status).toBe(200);
    expect(adminEvents.body.meta.total).toBeGreaterThanOrEqual(1);

    const adminOrganizers = await request(app).get(api("/me/organizers")).set(auth(admin.token));
    expect(adminOrganizers.status).toBe(200);
    expect(
      adminOrganizers.body.data.some((o: { type: string; id: number }) => o.type === "CLUB" && o.id === club.id),
    ).toBe(true);
  });

  it("counts seats, waitlist, and check-ins for the page", async () => {
    const club = await createTestClub();
    const organizer = await createClubOrganizer(club.id);
    const officer = await createTestUser("STUDENT");
    await addMembership(club.id, officer.id, { position: "OWNER" });

    const event = await createTestEvent(organizer.id, { capacity: 10 });

    const student1 = await createTestUser("STUDENT");
    const student2 = await createTestUser("STUDENT");
    const student3 = await createTestUser("STUDENT");
    await addRegistration(event.id, student1.id, "REGISTERED", new Date());
    await addRegistration(event.id, student2.id, "REGISTERED");
    await addRegistration(event.id, student3.id, "WAITLISTED");

    const response = await request(app).get(api("/me/events")).set(auth(officer.token));

    expect(response.status).toBe(200);
    expect(response.body.data[0]).toMatchObject({
      id: event.id,
      registeredCount: 2,
      waitlistCount: 1,
      checkedInCount: 1,
      seatsLeft: 8,
      isFull: false,
    });
  });

  it("filters by status, paginates, and orders by start time descending", async () => {
    const club = await createTestClub();
    const organizer = await createClubOrganizer(club.id);
    const officer = await createTestUser("STUDENT");
    await addMembership(club.id, officer.id, { position: "OFFICER" });

    const day = 24 * 60 * 60 * 1000;
    const oldest = await createTestEvent(organizer.id, {
      status: "DRAFT",
      startTime: new Date(Date.now() + day),
    });
    const middle = await createTestEvent(organizer.id, {
      status: "PUBLISHED",
      startTime: new Date(Date.now() + 2 * day),
    });
    const newest = await createTestEvent(organizer.id, {
      status: "CANCELLED",
      startTime: new Date(Date.now() + 3 * day),
    });

    const firstPage = await request(app)
      .get(api("/me/events?limit=2&page=1"))
      .set(auth(officer.token));
    expect(firstPage.status).toBe(200);
    expect(firstPage.body.meta).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });
    expect(firstPage.body.data.map((event: { id: number }) => event.id)).toEqual([
      newest.id,
      middle.id,
    ]);

    const secondPage = await request(app)
      .get(api("/me/events?limit=2&page=2"))
      .set(auth(officer.token));
    expect(secondPage.body.data.map((event: { id: number }) => event.id)).toEqual([oldest.id]);

    const drafts = await request(app)
      .get(api("/me/events?status=DRAFT"))
      .set(auth(officer.token));
    expect(drafts.status).toBe(200);
    expect(drafts.body.data.map((event: { id: number }) => event.id)).toEqual([oldest.id]);

    const invalid = await request(app)
      .get(api("/me/events?status=NOPE"))
      .set(auth(officer.token));
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("requires authentication", async () => {
    const events = await request(app).get(api("/me/events"));
    expect(events.status).toBe(401);

    const organizers = await request(app).get(api("/me/organizers"));
    expect(organizers.status).toBe(401);
  });
});

describe("GET /api/v1/me/organizers", () => {
  it("returns the caller's club, department, and nothing unconfigured", async () => {
    const clubA = await createTestClub();
    const clubWithoutOrganizer = await createTestClub();
    await createClubOrganizer(clubA.id);

    const department = await createTestDepartment();
    await createDepartmentOrganizer(department.id);

    const officer = await createTestUser("STUDENT");
    await addMembership(clubA.id, officer.id, { position: "OWNER" });
    await addMembership(clubWithoutOrganizer.id, officer.id, { position: "OWNER" });

    const clubOnly = await request(app)
      .get(api("/me/organizers"))
      .set(auth(officer.token));
    expect(clubOnly.status).toBe(200);
    expect(clubOnly.body.data).toEqual([
      { type: "CLUB", id: clubA.id, name: clubA.name, logoUrl: null },
    ]);

    const staff = await createTestUser("STAFF");
    await addDepartmentStaff(staff.id, department.id);

    const departmentOnly = await request(app)
      .get(api("/me/organizers"))
      .set(auth(staff.token));
    expect(departmentOnly.status).toBe(200);
    expect(departmentOnly.body.data).toEqual([
      { type: "DEPARTMENT", id: department.id, name: department.name, logoUrl: null },
    ]);
  });
});
