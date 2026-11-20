import { randomInt, randomUUID } from "node:crypto";
import type { EventStatus, Role } from "../../generated/prisma/client.ts";
import { prisma } from "../../src/config/prisma.ts";
import { signTestToken } from "./auth.ts";

/** Every row created here carries this prefix and is safe to remove. */
export const TEST_CHECKIN_PREFIX = "checkin-test-";

function uniqueEmail(): string {
  return `${TEST_CHECKIN_PREFIX}${randomUUID()}@uit.edu.vn`;
}

async function createUser(role: Role) {
  const user = await prisma.user.create({
    data: {
      name: "Check-in Test User",
      email: uniqueEmail(),
      passwordHash: "not-used-by-checkin-tests",
      role,
    },
    select: { id: true, role: true },
  });
  return { id: user.id, token: signTestToken(user.role, user.id) };
}

export async function createTestStudent() {
  const user = await createUser("STUDENT");
  const studentId = String(randomInt(10_000_000, 100_000_000));
  await prisma.studentProfile.create({
    data: { userId: user.id, studentId },
  });
  return {
    id: user.id,
    token: user.token,
    name: "Check-in Test User",
    studentId,
  };
}

/** STUDENT without a student profile. */
export function createTestStudentWithoutProfile() {
  return createUser("STUDENT");
}

export function createTestStaff() {
  return createUser("STAFF");
}

export type TestEventOptions = {
  capacity?: number;
  trainingPoints?: number;
  status?: EventStatus;
  startTime?: Date;
};

async function createEventRows(
  organizerId: number,
  options: TestEventOptions,
) {
  const start = options.startTime ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  return prisma.event.create({
    data: {
      name: `${TEST_CHECKIN_PREFIX}event-${randomUUID()}`,
      organizerId,
      startTime: start,
      endTime: end,
      location: "Test Hall",
      trainingPoints: options.trainingPoints ?? 5,
      capacity: options.capacity ?? 5,
      status: options.status ?? "PUBLISHED",
      // Registration must still be open for the API-based fixtures.
      registrationDeadline: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
    select: { id: true, name: true, capacity: true, status: true, startTime: true },
  });
}

/** A club event with an ACTIVE officer who may scan tickets. */
export async function createManagedEvent(options: TestEventOptions = {}) {
  const club = await prisma.club.create({
    data: { name: `${TEST_CHECKIN_PREFIX}club-${randomUUID()}`, status: "APPROVED" },
    select: { id: true },
  });
  const officer = await createUser("STUDENT");
  await prisma.clubMember.create({
    data: { clubId: club.id, userId: officer.id, status: "ACTIVE", position: "OFFICER" },
  });
  const organizer = await prisma.organizer.create({
    data: { type: "CLUB", clubId: club.id },
    select: { id: true },
  });

  const event = await createEventRows(organizer.id, options);
  return { event, officer: { id: officer.id, token: officer.token } };
}

/** An officer of a different club, used to prove cross-event scans are refused. */
export async function createOtherClubOfficer() {
  const club = await prisma.club.create({
    data: { name: `${TEST_CHECKIN_PREFIX}other-club-${randomUUID()}`, status: "APPROVED" },
    select: { id: true },
  });
  const officer = await createUser("STUDENT");
  await prisma.clubMember.create({
    data: { clubId: club.id, userId: officer.id, status: "ACTIVE", position: "OWNER" },
  });
  await prisma.organizer.create({ data: { type: "CLUB", clubId: club.id } });
  return { id: officer.id, token: officer.token };
}

/** A department event with a matching STAFF scanner. */
export async function createDepartmentManagedEvent(options: TestEventOptions = {}) {
  const department = await prisma.department.create({
    data: { name: `${TEST_CHECKIN_PREFIX}department-${randomUUID()}` },
    select: { id: true },
  });
  const staff = await createUser("STAFF");
  await prisma.departmentStaff.create({
    data: { userId: staff.id, departmentId: department.id },
  });
  const organizer = await prisma.organizer.create({
    data: { type: "DEPARTMENT", departmentId: department.id },
    select: { id: true },
  });

  const event = await createEventRows(organizer.id, options);
  return { event, staff: { id: staff.id, token: staff.token } };
}

export async function removeCheckinTestData(): Promise<void> {
  await prisma.event.deleteMany({
    where: { name: { startsWith: TEST_CHECKIN_PREFIX } },
  });
  await prisma.organizer.deleteMany({
    where: {
      OR: [
        { club: { name: { startsWith: TEST_CHECKIN_PREFIX } } },
        { department: { name: { startsWith: TEST_CHECKIN_PREFIX } } },
      ],
    },
  });
  await prisma.club.deleteMany({
    where: { name: { startsWith: TEST_CHECKIN_PREFIX } },
  });
  await prisma.department.deleteMany({
    where: { name: { startsWith: TEST_CHECKIN_PREFIX } },
  });
  await prisma.user.deleteMany({
    where: { email: { startsWith: TEST_CHECKIN_PREFIX } },
  });
}
