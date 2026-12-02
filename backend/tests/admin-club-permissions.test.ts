import request from "supertest";
import { createApp } from "../src/app.ts";
import { signTestToken } from "./helpers/auth.ts";
import {
  createClubOrganizer,
  createDepartmentOrganizer,
  createTestClub,
  createTestDepartment,
  createTestUser,
  makeEventPayload,
  removeEventTestData,
} from "./helpers/events.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;

afterEach(async () => {
  await removeEventTestData();
});

describe("admin club permissions & organizer access", () => {
  it("allows ADMIN to update club logo, assign/update STUDENT positions, reject non-STUDENT, and remove members", async () => {
    const admin = await createTestUser("ADMIN");
    const adminToken = signTestToken("ADMIN", admin.id);
    const student = await createTestUser("STUDENT");
    const staff = await createTestUser("STAFF");
    const club = await createTestClub({ status: "APPROVED" });
    await createClubOrganizer(club.id);

    const logoRes = await request(app)
      .patch(api(`/admin/clubs/${club.id}`))
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ logoUrl: "https://example.com/club-logo.png" });
    expect(logoRes.status).toBe(200);
    expect(logoRes.body.data.logoUrl).toBe("https://example.com/club-logo.png");

    // Non-STUDENT cannot be assigned to a club
    const staffAssign = await request(app)
      .post(api(`/admin/clubs/${club.id}/members`))
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ email: staff.email, position: "OFFICER" });
    expect(staffAssign.status).toBe(422);

    // Assign STUDENT as OWNER
    const assignRes = await request(app)
      .post(api(`/admin/clubs/${club.id}/members`))
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ email: student.email, position: "OWNER" });
    expect(assignRes.status).toBe(201);
    expect(assignRes.body.data.position).toBe("OWNER");

    // Club appears with active members in GET /admin/clubs
    const listRes = await request(app)
      .get(api("/admin/clubs?status=APPROVED"))
      .set("Authorization", `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    const found = listRes.body.data.find((c: { id: number }) => c.id === club.id);
    expect(found.members).toHaveLength(1);
    expect(found.members[0].userId).toBe(student.id);
    expect(found.members[0].position).toBe("OWNER");

    // Club detail endpoint returns the club with active members
    const detailRes = await request(app)
      .get(api(`/admin/clubs/${club.id}`))
      .set("Authorization", `Bearer ${adminToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.members).toHaveLength(1);
    expect(detailRes.body.data.members[0].userId).toBe(student.id);

    // Remove member
    const delRes = await request(app)
      .delete(api(`/admin/clubs/${club.id}/members/${student.id}`))
      .set("Authorization", `Bearer ${adminToken}`);
    expect(delRes.status).toBe(204);
  });

  it("returns approved clubs and departments from GET /me/organizers for ADMIN and allows creating events for any of them", async () => {
    const admin = await createTestUser("ADMIN");
    const adminToken = signTestToken("ADMIN", admin.id);
    const approvedClub = await createTestClub({ status: "APPROVED" });
    const pendingClub = await createTestClub({ status: "PENDING" });
    const department = await createTestDepartment();
    await createClubOrganizer(approvedClub.id);
    await createClubOrganizer(pendingClub.id);
    await createDepartmentOrganizer(department.id);

    const orgRes = await request(app)
      .get(api("/me/organizers"))
      .set("Authorization", `Bearer ${adminToken}`);
    expect(orgRes.status).toBe(200);

    const items = orgRes.body.data as { type: string; id: number }[];
    expect(items.some((o) => o.type === "CLUB" && o.id === approvedClub.id)).toBe(true);
    expect(items.some((o) => o.type === "CLUB" && o.id === pendingClub.id)).toBe(false);
    expect(items.some((o) => o.type === "DEPARTMENT" && o.id === department.id)).toBe(true);

    const createForClub = await request(app)
      .post(api("/events"))
      .set("Authorization", `Bearer ${adminToken}`)
      .send(makeEventPayload({ type: "CLUB", id: approvedClub.id }));
    expect(createForClub.status).toBe(201);

    const createForDept = await request(app)
      .post(api("/events"))
      .set("Authorization", `Bearer ${adminToken}`)
      .send(makeEventPayload({ type: "DEPARTMENT", id: department.id }));
    expect(createForDept.status).toBe(201);
  });
});
