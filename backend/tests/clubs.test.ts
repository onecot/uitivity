import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import { signTestToken } from "./helpers/auth.ts";
import {
  addMembership,
  createTestClub,
  createTestUser,
  removeClubTestData,
  uniqueClubName,
} from "./helpers/clubs.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;

/** Unique substring so search assertions never collide with other rows. */
function tag(): string {
  return randomUUID().slice(0, 8);
}

afterEach(async () => {
  await removeClubTestData();
});

describe("GET /api/v1/clubs", () => {
  it("lists only APPROVED clubs and reports active member counts", async () => {
    const marker = tag();
    const approved = await createTestClub({ name: `club-test-${marker}-approved` });
    const pending = await createTestClub({
      name: `club-test-${marker}-pending`,
      status: "PENDING",
    });
    const member = await createTestUser();
    const applicant = await createTestUser();
    await addMembership(approved.id, member.id, { status: "ACTIVE" });
    await addMembership(approved.id, applicant.id, { status: "PENDING" });

    const response = await request(app).get(api("/clubs")).query({ search: marker });

    expect(response.status).toBe(200);
    expect(response.body.meta).toMatchObject({ page: 1, limit: 20, total: 1, totalPages: 1 });
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      id: approved.id,
      status: "APPROVED",
      memberCount: 1,
    });
    expect(response.body.data.map((club: { id: number }) => club.id)).not.toContain(pending.id);
  });

  it("searches case-insensitively and paginates", async () => {
    const marker = tag().toUpperCase();
    await createTestClub({ name: `club-test-${marker}-alpha` });
    await createTestClub({ name: `club-test-${marker}-beta` });
    await createTestClub({ name: `club-test-${marker}-gamma` });

    const response = await request(app)
      .get(api("/clubs"))
      .query({ search: marker.toLowerCase(), limit: 2, page: 1 });

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.meta).toMatchObject({ page: 1, limit: 2, total: 3, totalPages: 2 });
  });

  it("rejects limit above the maximum", async () => {
    const response = await request(app).get(api("/clubs")).query({ limit: 101 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("GET /api/v1/clubs/:id", () => {
  it("returns viewer permissions for an active officer", async () => {
    const club = await createTestClub();
    const officer = await createTestUser();
    await addMembership(club.id, officer.id, { status: "ACTIVE", position: "OFFICER" });

    const response = await request(app)
      .get(api(`/clubs/${club.id}`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", officer.id)}`);

    expect(response.status).toBe(200);
    expect(response.body.data.viewer).toMatchObject({
      canManage: true,
      myMembership: { status: "ACTIVE", position: "OFFICER" },
    });
  });

  it("reports canManage false for a plain active member", async () => {
    const club = await createTestClub();
    const member = await createTestUser();
    await addMembership(club.id, member.id, { status: "ACTIVE", position: "MEMBER" });

    const response = await request(app)
      .get(api(`/clubs/${club.id}`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", member.id)}`);

    expect(response.status).toBe(200);
    expect(response.body.data.viewer).toMatchObject({
      canManage: false,
      myMembership: { position: "MEMBER" },
    });
  });

  it("returns viewer null for anonymous callers", async () => {
    const club = await createTestClub();

    const response = await request(app).get(api(`/clubs/${club.id}`));

    expect(response.status).toBe(200);
    expect(response.body.data.viewer).toBeNull();
  });

  it("hides an unapproved club from outsiders but shows it to its members", async () => {
    const club = await createTestClub({ status: "PENDING" });
    const member = await createTestUser();
    await addMembership(club.id, member.id, { status: "ACTIVE" });

    const anonymous = await request(app).get(api(`/clubs/${club.id}`));
    expect(anonymous.status).toBe(404);

    const insider = await request(app)
      .get(api(`/clubs/${club.id}`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", member.id)}`);
    expect(insider.status).toBe(200);
    expect(insider.body.data.status).toBe("PENDING");
  });

  it("returns 404 for a club that does not exist", async () => {
    const response = await request(app).get(api("/clubs/99999999"));

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});

describe("GET /api/v1/me/clubs", () => {
  it("returns pending and active memberships but not left ones", async () => {
    const user = await createTestUser();
    const active = await createTestClub();
    const pending = await createTestClub();
    const left = await createTestClub();
    await addMembership(active.id, user.id, { status: "ACTIVE" });
    await addMembership(pending.id, user.id, { status: "PENDING" });
    await addMembership(left.id, user.id, { status: "LEFT" });

    const response = await request(app)
      .get(api("/me/clubs"))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", user.id)}`);

    expect(response.status).toBe(200);
    const clubIds = response.body.data.map((row: { club: { id: number } }) => row.club.id);
    expect(clubIds).toEqual(expect.arrayContaining([active.id, pending.id]));
    expect(clubIds).not.toContain(left.id);
  });

  it("requires authentication", async () => {
    const response = await request(app).get(api("/me/clubs"));

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });
});

describe("POST /api/v1/clubs/:id/join", () => {
  it("creates a PENDING request without a join date", async () => {
    const club = await createTestClub();
    const user = await createTestUser();

    const response = await request(app)
      .post(api(`/clubs/${club.id}/join`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", user.id)}`);

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ status: "PENDING", position: "MEMBER" });

    const stored = await prisma.clubMember.findUnique({
      where: { clubId_userId: { clubId: club.id, userId: user.id } },
    });
    expect(stored?.joinedAt).toBeNull();
  });

  it("returns 409 on a second request", async () => {
    const club = await createTestClub();
    const user = await createTestUser();
    const token = signTestToken("STUDENT", user.id);

    const first = await request(app)
      .post(api(`/clubs/${club.id}/join`))
      .set("Authorization", `Bearer ${token}`);
    expect(first.status).toBe(201);

    const second = await request(app)
      .post(api(`/clubs/${club.id}/join`))
      .set("Authorization", `Bearer ${token}`);

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("ALREADY_MEMBER");
    await expect(
      prisma.clubMember.count({ where: { clubId: club.id, userId: user.id } }),
    ).resolves.toBe(1);
  });

  it("reuses a LEFT row instead of inserting a second one", async () => {
    const club = await createTestClub();
    const user = await createTestUser();
    await addMembership(club.id, user.id, { status: "LEFT", position: "OFFICER" });

    const response = await request(app)
      .post(api(`/clubs/${club.id}/join`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", user.id)}`);

    expect(response.status).toBe(201);
    const rows = await prisma.clubMember.findMany({
      where: { clubId: club.id, userId: user.id },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: "PENDING", position: "MEMBER", leftAt: null });
  });

  it("forbids non-student roles", async () => {
    const club = await createTestClub();
    const staff = await createTestUser({ role: "STAFF" });

    const response = await request(app)
      .post(api(`/clubs/${club.id}/join`))
      .set("Authorization", `Bearer ${signTestToken("STAFF", staff.id)}`);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("refuses a club that is not approved", async () => {
    const club = await createTestClub({ status: "PENDING" });
    const user = await createTestUser();

    const response = await request(app)
      .post(api(`/clubs/${club.id}/join`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", user.id)}`);

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("CLUB_NOT_APPROVED");
  });

  it("returns 404 for a missing club", async () => {
    const user = await createTestUser();

    const response = await request(app)
      .post(api("/clubs/99999999/join"))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", user.id)}`);

    expect(response.status).toBe(404);
  });
});

describe("GET /api/v1/clubs/:id/members", () => {
  it("lists members filtered by status for an officer", async () => {
    const club = await createTestClub();
    const officer = await createTestUser();
    const active = await createTestUser();
    const applicantA = await createTestUser();
    const applicantB = await createTestUser();
    await addMembership(club.id, officer.id, { status: "ACTIVE", position: "OFFICER" });
    await addMembership(club.id, active.id, { status: "ACTIVE" });
    await addMembership(club.id, applicantA.id, { status: "PENDING" });
    await addMembership(club.id, applicantB.id, { status: "PENDING" });

    const response = await request(app)
      .get(api(`/clubs/${club.id}/members`))
      .query({ status: "PENDING" })
      .set("Authorization", `Bearer ${signTestToken("STUDENT", officer.id)}`);

    expect(response.status).toBe(200);
    expect(response.body.meta).toMatchObject({ total: 2, totalPages: 1 });
    expect(response.body.data).toHaveLength(2);
    expect(response.body.data.every((row: { status: string }) => row.status === "PENDING")).toBe(
      true,
    );
    expect(response.body.data[0]).not.toHaveProperty("email");
  });

  it("shows the ACTIVE roster publicly without student IDs", async () => {
    const club = await createTestClub();
    const active = await createTestUser();
    const applicant = await createTestUser();
    await addMembership(club.id, active.id, { status: "ACTIVE", position: "OFFICER" });
    await addMembership(club.id, applicant.id, { status: "PENDING" });

    const response = await request(app).get(api(`/clubs/${club.id}/members`));

    expect(response.status).toBe(200);
    expect(response.body.meta).toMatchObject({ total: 1 });
    expect(response.body.data[0]).toMatchObject({
      userId: active.id,
      status: "ACTIVE",
      position: "OFFICER",
    });
    expect(response.body.data[0]).not.toHaveProperty("studentId");
    expect(response.body.data[0]).not.toHaveProperty("className");
  });

  it("forbids a non-manager from filtering by another status", async () => {
    const club = await createTestClub();
    const member = await createTestUser();
    await addMembership(club.id, member.id, { status: "ACTIVE", position: "MEMBER" });

    const response = await request(app)
      .get(api(`/clubs/${club.id}/members`))
      .query({ status: "PENDING" })
      .set("Authorization", `Bearer ${signTestToken("STUDENT", member.id)}`);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("does not let a pending applicant read the pending list", async () => {
    const club = await createTestClub();
    const applicant = await createTestUser();
    await addMembership(club.id, applicant.id, { status: "PENDING", position: "OFFICER" });

    const response = await request(app)
      .get(api(`/clubs/${club.id}/members`))
      .query({ status: "PENDING" })
      .set("Authorization", `Bearer ${signTestToken("STUDENT", applicant.id)}`);

    expect(response.status).toBe(403);
  });

  it("returns 404 for a missing club even without a token", async () => {
    const response = await request(app).get(api("/clubs/99999999/members"));

    expect(response.status).toBe(404);
  });
});

describe("DELETE /api/v1/clubs/:id/membership", () => {
  it("leaves an ACTIVE membership", async () => {
    const club = await createTestClub();
    const member = await createTestUser();
    await addMembership(club.id, member.id, { status: "ACTIVE" });

    const response = await request(app)
      .delete(api(`/clubs/${club.id}/membership`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", member.id)}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ status: "LEFT" });
    expect(response.body.data.leftAt).toEqual(expect.any(String));

    const stored = await prisma.clubMember.findUnique({
      where: { clubId_userId: { clubId: club.id, userId: member.id } },
    });
    expect(stored?.status).toBe("LEFT");
  });

  it("refuses to leave a pending application", async () => {
    const club = await createTestClub();
    const applicant = await createTestUser();
    await addMembership(club.id, applicant.id, { status: "PENDING" });

    const response = await request(app)
      .delete(api(`/clubs/${club.id}/membership`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", applicant.id)}`);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("NOT_ACTIVE_MEMBER");
  });

  it("returns 404 when the caller has no membership", async () => {
    const club = await createTestClub();
    const outsider = await createTestUser();

    const response = await request(app)
      .delete(api(`/clubs/${club.id}/membership`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", outsider.id)}`);

    expect(response.status).toBe(404);
  });

  it("requires authentication", async () => {
    const club = await createTestClub();

    const response = await request(app).delete(api(`/clubs/${club.id}/membership`));

    expect(response.status).toBe(401);
  });

  it("allows rejoining after leaving and keeps one row", async () => {
    const club = await createTestClub();
    const member = await createTestUser();
    await addMembership(club.id, member.id, { status: "ACTIVE" });
    const token = signTestToken("STUDENT", member.id);

    await request(app)
      .delete(api(`/clubs/${club.id}/membership`))
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    const rejoin = await request(app)
      .post(api(`/clubs/${club.id}/join`))
      .set("Authorization", `Bearer ${token}`);

    expect(rejoin.status).toBe(201);
    const rows = await prisma.clubMember.findMany({
      where: { clubId: club.id, userId: member.id },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.status).toBe("PENDING");
  });
});

describe("PATCH /api/v1/clubs/:id/members/:userId", () => {
  it("approves a pending request and sets joinedAt", async () => {
    const club = await createTestClub();
    const officer = await createTestUser();
    const applicant = await createTestUser();
    await addMembership(club.id, officer.id, { status: "ACTIVE", position: "OFFICER" });
    await addMembership(club.id, applicant.id, { status: "PENDING" });

    const response = await request(app)
      .patch(api(`/clubs/${club.id}/members/${applicant.id}`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", officer.id)}`)
      .send({ action: "APPROVE" });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ userId: applicant.id, status: "ACTIVE" });
    expect(response.body.data.joinedAt).toEqual(expect.any(String));
  });

  it("rejects a pending request as LEFT and sets leftAt", async () => {
    const club = await createTestClub();
    const officer = await createTestUser();
    const applicant = await createTestUser();
    await addMembership(club.id, officer.id, { status: "ACTIVE", position: "OWNER" });
    await addMembership(club.id, applicant.id, { status: "PENDING" });

    const response = await request(app)
      .patch(api(`/clubs/${club.id}/members/${applicant.id}`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", officer.id)}`)
      .send({ action: "REJECT" });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ status: "LEFT" });
    expect(response.body.data.leftAt).toEqual(expect.any(String));
  });

  it("blocks an officer of another club", async () => {
    const clubA = await createTestClub();
    const clubB = await createTestClub();
    const officerA = await createTestUser();
    const applicantB = await createTestUser();
    await addMembership(clubA.id, officerA.id, { status: "ACTIVE", position: "OFFICER" });
    await addMembership(clubB.id, applicantB.id, { status: "PENDING" });

    const response = await request(app)
      .patch(api(`/clubs/${clubB.id}/members/${applicantB.id}`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", officerA.id)}`)
      .send({ action: "APPROVE" });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");

    const unchanged = await prisma.clubMember.findUnique({
      where: { clubId_userId: { clubId: clubB.id, userId: applicantB.id } },
    });
    expect(unchanged?.status).toBe("PENDING");
  });

  it("returns 409 when the membership is no longer pending", async () => {
    const club = await createTestClub();
    const officer = await createTestUser();
    const member = await createTestUser();
    await addMembership(club.id, officer.id, { status: "ACTIVE", position: "OFFICER" });
    await addMembership(club.id, member.id, { status: "ACTIVE" });

    const response = await request(app)
      .patch(api(`/clubs/${club.id}/members/${member.id}`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", officer.id)}`)
      .send({ action: "APPROVE" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("NOT_PENDING");
  });

  it("returns 404 when the target has no membership in this club", async () => {
    const club = await createTestClub();
    const officer = await createTestUser();
    const outsider = await createTestUser();
    await addMembership(club.id, officer.id, { status: "ACTIVE", position: "OFFICER" });

    const response = await request(app)
      .patch(api(`/clubs/${club.id}/members/${outsider.id}`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", officer.id)}`)
      .send({ action: "APPROVE" });

    expect(response.status).toBe(404);
  });

  it("does not let a non-manager probe membership existence", async () => {
    const club = await createTestClub();
    const outsider = await createTestUser();
    const applicant = await createTestUser();
    await addMembership(club.id, applicant.id, { status: "PENDING" });

    const response = await request(app)
      .patch(api(`/clubs/${club.id}/members/${applicant.id}`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", outsider.id)}`)
      .send({ action: "APPROVE" });

    expect(response.status).toBe(403);
  });

  it("rejects an unknown action", async () => {
    const club = await createTestClub();
    const officer = await createTestUser();
    await addMembership(club.id, officer.id, { status: "ACTIVE", position: "OFFICER" });

    const response = await request(app)
      .patch(api(`/clubs/${club.id}/members/${officer.id}`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", officer.id)}`)
      .send({ action: "SET_POSITION" });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});
