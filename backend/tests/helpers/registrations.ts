import { randomInt, randomUUID } from "node:crypto";
import type { EventStatus, Role } from "../../generated/prisma/client.ts";
import { prisma } from "../../src/config/prisma.ts";
import { signTestToken } from "./auth.ts";

/** Every row created here carries this prefix and is safe to remove. */
export const TEST_REGISTRATION_PREFIX = "reg-test-";

function uniqueEmail(): string {
  return `${TEST_REGISTRATION_PREFIX}${randomUUID()}@uit.edu.vn`;
}

async function createUser(role: Role) {
  const user = await prisma.user.create({
    data: {
      name: "Registration Test User",
      email: uniqueEmail(),
      passwordHash: "not-used-by-registration-tests",
      role,
    },
    select: { id: true, role: true },
  });
  return { id: user.id, token: signTestToken(user.role, user.id) };
}

/** STUDENT with a student_profiles row, as the registration rule requires. */
export async function createTestStudent() {
  const user = await createUser("STUDENT");
  await prisma.studentProfile.create({
    data: { userId: user.id, studentId: String(randomInt(10_000_000, 100_000_000)) },
  });
  return user;
}

/** STUDENT without a profile, to prove registration needs one. */
export function createTestStudentWithoutProfile() {
  return createUser("STUDENT");
}

export function createTestStaff() {
  return createUser("STAFF");
}

export function createTestAdmin() {
  return createUser("ADMIN");
}

export type TestEventOptions = {
  capacity?: number;
  status?: EventStatus;
  registrationDeadline?: Date;
};

export async function createTestEvent(options: TestEventOptions = {}) {
  const club = await prisma.club.create({
    data: { name: `${TEST_REGISTRATION_PREFIX}club-${randomUUID()}`, status: "APPROVED" },
    select: { id: true },
  });
  const organizer = await prisma.organizer.create({
    data: { type: "CLUB", clubId: club.id },
    select: { id: true },
  });

  const start = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return prisma.event.create({
    data: {
      name: `${TEST_REGISTRATION_PREFIX}event-${randomUUID()}`,
      organizerId: organizer.id,
      startTime: start,
      endTime: new Date(start.getTime() + 2 * 60 * 60 * 1000),
      location: "Test Hall",
      trainingPoints: 5,
      capacity: options.capacity ?? 1,
      status: options.status ?? "PUBLISHED",
      registrationDeadline:
        options.registrationDeadline ?? new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
    select: { id: true, capacity: true, status: true, organizerId: true },
  });
}

export async function removeRegistrationTestData(): Promise<void> {
  await prisma.event.deleteMany({
    where: { name: { startsWith: TEST_REGISTRATION_PREFIX } },
  });
  await prisma.organizer.deleteMany({
    where: { club: { name: { startsWith: TEST_REGISTRATION_PREFIX } } },
  });
  await prisma.club.deleteMany({
    where: { name: { startsWith: TEST_REGISTRATION_PREFIX } },
  });
  await prisma.user.deleteMany({
    where: { email: { startsWith: TEST_REGISTRATION_PREFIX } },
  });
}
