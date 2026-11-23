import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import { signTestToken } from "./helpers/auth.ts";
import {
  createTestClub,
  createTestDepartment,
  createTestUser,
  makeEventPayload,
  removeEventTestData,
  TEST_EVENT_PREFIX,
} from "./helpers/events.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;
const adminToken = (id: number) => signTestToken("ADMIN", id);

afterEach(async () => {
  await removeEventTestData();
  await prisma.user.deleteMany({ where: { email: { startsWith: "admin-test-" } } });
});

async function adminFixture() {
  const admin = await createTestUser("ADMIN");
  return { admin, token: adminToken(admin.id) };
}

describe("admin console", () => {
  it("rejects every route without the ADMIN role", async () => {
    const student = await createTestUser("STUDENT");
    const token = signTestToken("STUDENT", student.id);

    for (const path of ["/admin/clubs", "/admin/departments", "/admin/events", "/admin/users"]) {
      const response = await request(app).get(api(path)).set("Authorization", `Bearer ${token}`);
      expect(response.status).toBe(403);
    }
  });

  it("approves a pending club", async () => {
    const { token } = await adminFixture();
    const club = await createTestClub({ status: "PENDING" });

    const response = await request(app)
      .patch(api(`/admin/clubs/${club.id}`))
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "APPROVED" });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("APPROVED");
  });

  it("assigns department staff and promotes a student to STAFF", async () => {
    const { token } = await adminFixture();
    const department = await createTestDepartment();
    const student = await prisma.user.create({
      data: {
        name: "Admin Test Staff",
        email: `admin-test-${Date.now()}@uit.edu.vn`,
        passwordHash: "not-used",
        role: "STUDENT",
      },
      select: { id: true, email: true },
    });

    const response = await request(app)
      .post(api(`/admin/departments/${department.id}/staff`))
      .set("Authorization", `Bearer ${token}`)
      .send({ email: student.email });

    expect(response.status).toBe(201);
    const updated = await prisma.user.findUniqueOrThrow({
      where: { id: student.id },
      select: { role: true },
    });
    expect(updated.role).toBe("STAFF");
    expect(
      await prisma.departmentStaff.count({
        where: { userId: student.id, departmentId: department.id },
      }),
    ).toBe(1);
  });

  it("creates an account with a role and a student profile", async () => {
    const { token } = await adminFixture();
    const email = `admin-test-created-${Date.now()}@uit.edu.vn`;

    const response = await request(app)
      .post(api("/admin/users"))
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Tạo bởi admin", email, password: "Secret123!", role: "STUDENT", studentId: "12345678" });

    expect(response.status).toBe(201);
    expect(response.body.data.role).toBe("STUDENT");
    expect(response.body.data.studentProfile.studentId).toBe("12345678");
  });

  it("changes another user's role but not its own", async () => {
    const { admin, token } = await adminFixture();
    const student = await createTestUser("STUDENT");

    const promoted = await request(app)
      .patch(api(`/admin/users/${student.id}`))
      .set("Authorization", `Bearer ${token}`)
      .send({ role: "STAFF" });
    expect(promoted.status).toBe(200);
    expect(promoted.body.data.role).toBe("STAFF");

    const self = await request(app)
      .patch(api(`/admin/users/${admin.id}`))
      .set("Authorization", `Bearer ${token}`)
      .send({ role: "STUDENT" });
    expect(self.status).toBe(422);
  });

  it("lets an admin manage an event of another organizer", async () => {
    const { token } = await adminFixture();
    const club = await createTestClub();
    const organizer = await prisma.organizer.create({
      data: { type: "CLUB", clubId: club.id },
      select: { id: true },
    });
    const event = await prisma.event.create({
      data: {
        name: `${TEST_EVENT_PREFIX}admin-manage`,
        organizerId: organizer.id,
        status: "PUBLISHED",
        startTime: new Date(Date.now() + 86400000),
        endTime: new Date(Date.now() + 90000000),
        location: "Test Location",
        capacity: 10,
        trainingPoints: 1,
        registrationDeadline: new Date(Date.now() + 3600000),
      },
      select: { id: true },
    });

    const response = await request(app)
      .post(api(`/events/${event.id}/cancel`))
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("CANCELLED");
  });

  it("lists every event and every user", async () => {
    const { token } = await adminFixture();

    const events = await request(app)
      .get(api("/admin/events?limit=5"))
      .set("Authorization", `Bearer ${token}`);
    expect(events.status).toBe(200);
    expect(Array.isArray(events.body.data)).toBe(true);

    const users = await request(app)
      .get(api("/admin/users?limit=5"))
      .set("Authorization", `Bearer ${token}`);
    expect(users.status).toBe(200);
    expect(users.body.data.every((user: { passwordHash?: string }) => !user.passwordHash)).toBe(true);
  });
});
