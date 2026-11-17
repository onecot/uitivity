import { randomInt, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import type { Role } from "../../generated/prisma/client.ts";
import { ACCESS_TOKEN_TTL, JWT_ALGORITHM } from "../../src/config/auth.ts";
import { env } from "../../src/config/env.ts";
import { prisma } from "../../src/config/prisma.ts";

/** Every row created by auth tests carries this prefix and is safe to remove. */
export const TEST_EMAIL_PREFIX = "auth-test-";

export type RegisterPayload = {
  name: string;
  email: string;
  password: string;
  phone: string;
  studentId: string;
};

export function newStudentId(): string {
  return String(randomInt(10_000_000, 100_000_000));
}

export function makeRegisterPayload(overrides: Partial<RegisterPayload> = {}): RegisterPayload {
  return {
    name: "Auth Test Student",
    email: `${TEST_EMAIL_PREFIX}${randomUUID()}@uit.edu.vn`,
    password: "Secret123!",
    phone: "0901234567",
    studentId: newStudentId(),
    ...overrides,
  };
}

export function signTestToken(role: Role = "STUDENT", id = 1): string {
  return jwt.sign({ id, role }, env.JWT_SECRET, {
    algorithm: JWT_ALGORITHM,
    expiresIn: ACCESS_TOKEN_TTL,
  });
}

export function signExpiredTestToken(role: Role = "STUDENT", id = 1): string {
  return jwt.sign(
    { id, role, exp: Math.floor(Date.now() / 1000) - 60 },
    env.JWT_SECRET,
    { algorithm: JWT_ALGORITHM },
  );
}

export async function removeAuthTestData(): Promise<void> {
  await prisma.user.deleteMany({
    where: { email: { startsWith: TEST_EMAIL_PREFIX } },
  });
}
