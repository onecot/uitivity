import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import {
  makeRegisterPayload,
  newStudentId,
  removeAuthTestData,
  signExpiredTestToken,
  signTestToken,
  TEST_EMAIL_PREFIX,
} from "./helpers/auth.ts";

const app = createApp();

async function register(payload = makeRegisterPayload()) {
  return request(app).post("/api/v1/auth/register").send(payload);
}

afterEach(async () => {
  await removeAuthTestData();
});

describe("POST /api/v1/auth/register", () => {
  it("creates a student user and profile in one flow without exposing the hash", async () => {
    const payload = makeRegisterPayload({ studentId: `  ${newStudentId()}  ` });

    const response = await register(payload);

    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      role: "STUDENT",
      studentProfile: {
        studentId: payload.studentId.trim(),
        className: null,
        department: null,
      },
    });
    expect(response.body.data.accessToken).toEqual(expect.any(String));
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|password_hash/);

    const stored = await prisma.user.findUnique({
      where: { email: payload.email },
      select: {
        passwordHash: true,
        role: true,
        studentProfile: { select: { studentId: true } },
      },
    });

    expect(stored?.role).toBe("STUDENT");
    expect(stored?.studentProfile?.studentId).toBe(payload.studentId.trim());
    expect(stored?.passwordHash).not.toBe(payload.password);
    await expect(bcrypt.compare(payload.password, stored?.passwordHash ?? "")).resolves.toBe(true);
  });

  it("returns the expected JWT claims and one-day lifetime", async () => {
    const payload = makeRegisterPayload();

    const response = await register(payload);

    expect(response.status).toBe(201);
    const decoded = jwt.verify(response.body.data.accessToken, process.env.JWT_SECRET ?? "") as {
      id: number;
      role: string;
      iat: number;
      exp: number;
    };
    expect(decoded).toMatchObject({ id: response.body.data.user.id, role: "STUDENT" });
    expect(decoded.exp - decoded.iat).toBe(24 * 60 * 60);
  });

  it("returns 409 EMAIL_TAKEN for a duplicate email", async () => {
    const first = makeRegisterPayload();
    const second = makeRegisterPayload({
      email: first.email,
      studentId: newStudentId(),
    });

    expect((await register(first)).status).toBe(201);
    const response = await register(second);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        code: "EMAIL_TAKEN",
        message: "Email is already registered",
      },
    });
    await expect(prisma.user.count({ where: { email: first.email } })).resolves.toBe(1);
    await expect(
      prisma.studentProfile.count({ where: { studentId: second.studentId } }),
    ).resolves.toBe(0);
  });

  it("returns 409 STUDENT_ID_TAKEN for a duplicate student ID", async () => {
    const first = makeRegisterPayload();
    const second = makeRegisterPayload({ studentId: first.studentId });

    expect((await register(first)).status).toBe(201);
    const response = await register(second);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        code: "STUDENT_ID_TAKEN",
        message: "Student ID is already registered",
      },
    });
    await expect(prisma.user.count({ where: { email: second.email } })).resolves.toBe(0);
  });

  it("rejects a student ID that is not exactly eight digits and writes nothing", async () => {
    const payload = makeRegisterPayload({ studentId: "1234567" });

    const response = await request(app).post("/api/v1/auth/register").send(payload);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details).toContainEqual({
      path: "studentId",
      message: "Student ID must be exactly 8 digits",
    });
    await expect(prisma.user.count({ where: { email: payload.email } })).resolves.toBe(0);
  });
});

describe("POST /api/v1/auth/login", () => {
  it("logs in with normalized email and returns a usable token without the hash", async () => {
    const payload = makeRegisterPayload();
    expect((await register(payload)).status).toBe(201);

    const response = await request(app).post("/api/v1/auth/login").send({
      email: `  ${payload.email.toUpperCase()}  `,
      password: payload.password,
    });

    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({
      email: payload.email,
      role: "STUDENT",
      studentProfile: { studentId: payload.studentId },
    });
    expect(response.body.data.accessToken).toEqual(expect.any(String));
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|password_hash/);

    const decoded = jwt.verify(response.body.data.accessToken, process.env.JWT_SECRET ?? "") as {
      id: number;
      role: string;
    };
    expect(decoded).toMatchObject({ id: response.body.data.user.id, role: "STUDENT" });
  });

  it("returns the same generic 401 for an unknown email and a wrong password", async () => {
    const payload = makeRegisterPayload();
    expect((await register(payload)).status).toBe(201);

    const unknownEmail = await request(app).post("/api/v1/auth/login").send({
      email: `${TEST_EMAIL_PREFIX}missing@uit.edu.vn`,
      password: payload.password,
    });
    const wrongPassword = await request(app).post("/api/v1/auth/login").send({
      email: payload.email,
      password: "WrongPassword1!",
    });

    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(unknownEmail.body).toEqual({
      error: {
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password",
      },
    });
  });
});

describe("GET /api/v1/auth/me", () => {
  it("returns the current user and profile for a valid Bearer token", async () => {
    const payload = makeRegisterPayload();
    const registered = await register(payload);

    const response = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${registered.body.data.accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: registered.body.data.user.id,
      email: payload.email,
      role: "STUDENT",
      studentProfile: { studentId: payload.studentId },
    });
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|password_hash/);
  });

  it("returns 401 UNAUTHENTICATED when the token is missing or malformed", async () => {
    const missing = await request(app).get("/api/v1/auth/me");
    const malformed = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer definitely-not-a-jwt");

    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe("UNAUTHENTICATED");
    expect(malformed.status).toBe(401);
    expect(malformed.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("returns 401 TOKEN_EXPIRED for a correctly signed but expired token", async () => {
    const response = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${signExpiredTestToken("STUDENT", 1)}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: {
        code: "TOKEN_EXPIRED",
        message: "Access token has expired",
      },
    });
  });

  it("returns 401 UNAUTHENTICATED when the token owner no longer exists", async () => {
    const response = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${signTestToken("STUDENT", 999_999_999)}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });
});
