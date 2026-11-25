import bcrypt from "bcrypt";
import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import { makeRegisterPayload, removeAuthTestData } from "./helpers/auth.ts";

const app = createApp();

async function registerStudent() {
  const payload = makeRegisterPayload();
  const response = await request(app).post("/api/v1/auth/register").send(payload);

  return {
    payload,
    userId: response.body.data.user.id as number,
    token: response.body.data.accessToken as string,
  };
}

function patchProfile(token: string, body: object) {
  return request(app).patch("/api/v1/auth/profile").set("Authorization", `Bearer ${token}`).send(body);
}

function postPassword(token: string, body: object) {
  return request(app)
    .post("/api/v1/auth/password")
    .set("Authorization", `Bearer ${token}`)
    .send(body);
}

afterEach(async () => {
  await removeAuthTestData();
});

describe("PATCH /api/v1/auth/profile", () => {
  it("updates name and phone and returns the same shape as /auth/me", async () => {
    const { payload, token, userId } = await registerStudent();
    const uniqueSuffix = String(userId % 100).padStart(2, "0");

    const response = await patchProfile(token, {
      name: "  Trần Thị B  ",
      phone: `031234${uniqueSuffix}12`,
    });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: userId,
      name: "Trần Thị B",
      email: payload.email,
      role: "STUDENT",
      studentProfile: { studentId: payload.studentId },
    });
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|password_hash/);

    const stored = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, phone: true, email: true },
    });
    expect(stored).toEqual({
      name: "Trần Thị B",
      phone: `031234${uniqueSuffix}12`,
      email: payload.email,
    });
  });

  it("clears the phone when it is sent as an empty string", async () => {
    const { token, userId } = await registerStudent();

    const response = await patchProfile(token, { phone: "" });

    expect(response.status).toBe(200);
    expect(response.body.data.phone).toBeNull();
    await expect(
      prisma.user.findUnique({ where: { id: userId }, select: { phone: true } }),
    ).resolves.toEqual({ phone: null });
  });

  it("rejects an immutable field and an out-of-range name with VALIDATION_ERROR", async () => {
    const { payload, token } = await registerStudent();

    const emailChange = await patchProfile(token, { email: "someone-else@uit.edu.vn" });
    const shortName = await patchProfile(token, { name: "A" });
    const badPhone = await patchProfile(token, { phone: "090123456" });

    expect(emailChange.status).toBe(400);
    expect(emailChange.body.error.code).toBe("VALIDATION_ERROR");
    expect(shortName.status).toBe(400);
    expect(shortName.body.error.details).toContainEqual({
      path: "name",
      message: "Name must be at least 2 characters",
    });
    expect(badPhone.status).toBe(400);
    expect(badPhone.body.error.details).toContainEqual({
      path: "phone",
      message: "Phone must be exactly 10 digits",
    });
    await expect(
      prisma.user.findUnique({ where: { email: payload.email }, select: { email: true } }),
    ).resolves.toEqual({ email: payload.email });
  });

  it("returns 401 UNAUTHENTICATED without a token", async () => {
    const response = await request(app).patch("/api/v1/auth/profile").send({ name: "Trần Thị B" });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });
});

describe("POST /api/v1/auth/password", () => {
  it("changes the password so only the new one can log in", async () => {
    const { payload, token, userId } = await registerStudent();
    const newPassword = "BrandNew123!";

    const response = await postPassword(token, {
      currentPassword: payload.password,
      newPassword,
    });

    expect(response.status).toBe(204);
    expect(response.body).toEqual({});

    const stored = await prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    expect(stored?.passwordHash).not.toBe(newPassword);
    await expect(bcrypt.compare(newPassword, stored?.passwordHash ?? "")).resolves.toBe(true);

    const oldLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: payload.email, password: payload.password });
    const newLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: payload.email, password: newPassword });

    expect(oldLogin.status).toBe(401);
    expect(newLogin.status).toBe(200);
  });

  it("returns 401 INVALID_CREDENTIALS for a wrong current password and keeps the old hash", async () => {
    const { payload, token, userId } = await registerStudent();

    const response = await postPassword(token, {
      currentPassword: "WrongPassword1!",
      newPassword: "BrandNew123!",
    });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("INVALID_CREDENTIALS");

    const stored = await prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    await expect(bcrypt.compare(payload.password, stored?.passwordHash ?? "")).resolves.toBe(true);
  });

  it("rejects a new password shorter than 8 characters", async () => {
    const { payload, token } = await registerStudent();

    const response = await postPassword(token, {
      currentPassword: payload.password,
      newPassword: "short",
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details).toContainEqual({
      path: "newPassword",
      message: "Password must be at least 8 characters",
    });
  });

  it("returns 401 UNAUTHENTICATED without a token", async () => {
    const response = await request(app)
      .post("/api/v1/auth/password")
      .send({ currentPassword: "Secret123!", newPassword: "BrandNew123!" });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });
});
