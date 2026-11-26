import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import { signTestToken } from "./helpers/auth.ts";
import {
  addMembership,
  createTestClub,
  createTestUser,
  removeClubTestData,
} from "./helpers/clubs.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;
const LOGO = "https://example.public.blob.vercel-storage.com/logos/2026/club.png";

afterEach(async () => {
  await removeClubTestData();
});

describe("PATCH /api/v1/clubs/:id", () => {
  it.each(["OWNER", "OFFICER"] as const)(
    "lets an ACTIVE %s set the logo and persists it",
    async (position) => {
      const club = await createTestClub();
      const manager = await createTestUser();
      await addMembership(club.id, manager.id, { status: "ACTIVE", position });

      const response = await request(app)
        .patch(api(`/clubs/${club.id}`))
        .set("Authorization", `Bearer ${signTestToken("STUDENT", manager.id)}`)
        .send({ logoUrl: LOGO });

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual({ id: club.id, logoUrl: LOGO });

      const stored = await prisma.club.findUnique({
        where: { id: club.id },
        select: { logoUrl: true },
      });
      expect(stored?.logoUrl).toBe(LOGO);
    },
  );

  it("forbids a plain student member", async () => {
    const club = await createTestClub();
    const student = await createTestUser();
    await addMembership(club.id, student.id, { status: "ACTIVE", position: "MEMBER" });

    const response = await request(app)
      .patch(api(`/clubs/${club.id}`))
      .set("Authorization", `Bearer ${signTestToken("STUDENT", student.id)}`)
      .send({ logoUrl: LOGO });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");

    const stored = await prisma.club.findUnique({
      where: { id: club.id },
      select: { logoUrl: true },
    });
    expect(stored?.logoUrl).toBeNull();
  });

  it("lets an admin set the logo of any club", async () => {
    const club = await createTestClub();
    const admin = await createTestUser({ role: "ADMIN" });

    const response = await request(app)
      .patch(api(`/clubs/${club.id}`))
      .set("Authorization", `Bearer ${signTestToken("ADMIN", admin.id)}`)
      .send({ logoUrl: LOGO });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ id: club.id, logoUrl: LOGO });

    const stored = await prisma.club.findUnique({
      where: { id: club.id },
      select: { logoUrl: true },
    });
    expect(stored?.logoUrl).toBe(LOGO);
  });

  it("rejects a non-https URL", async () => {
    const club = await createTestClub();
    const admin = await createTestUser({ role: "ADMIN" });

    const response = await request(app)
      .patch(api(`/clubs/${club.id}`))
      .set("Authorization", `Bearer ${signTestToken("ADMIN", admin.id)}`)
      .send({ logoUrl: "http://example.com/club.png" });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 404 for a club that does not exist", async () => {
    const admin = await createTestUser({ role: "ADMIN" });

    const response = await request(app)
      .patch(api("/clubs/99999999"))
      .set("Authorization", `Bearer ${signTestToken("ADMIN", admin.id)}`)
      .send({ logoUrl: LOGO });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});
