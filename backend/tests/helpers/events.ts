import { randomUUID } from "node:crypto";
import type { ClubPosition, ClubStatus, MemberStatus, Role } from "../../generated/prisma/client.ts";
import { prisma } from "../../src/config/prisma.ts";

export const TEST_EVENT_PREFIX = "event-test-";

export function uniqueEmail(): string {
  return `${TEST_EVENT_PREFIX}${randomUUID()}@uit.edu.vn`;
}

export function createTestUser(role: Role = "STUDENT") {
  return prisma.user.create({
    data: {
      name: "Event Test User",
      email: uniqueEmail(),
      passwordHash: "not-used-by-event-tests",
      role,
    },
    select: { id: true, role: true, email: true },
  });
}

export function createTestClub(
  options: { name?: string; status?: ClubStatus } = {},
) {
  return prisma.club.create({
    data: {
      name: options.name ?? `${TEST_EVENT_PREFIX}club-${randomUUID()}`,
      status: options.status ?? "APPROVED",
    },
    select: { id: true, name: true, status: true },
  });
}

export function createTestDepartment() {
  return prisma.department.create({
    data: { name: `${TEST_EVENT_PREFIX}department-${randomUUID()}` },
    select: { id: true, name: true },
  });
}

export function addMembership(
  clubId: number,
  userId: number,
  options: { status?: MemberStatus; position?: ClubPosition } = {},
) {
  return prisma.clubMember.create({
    data: {
      clubId,
      userId,
      status: options.status ?? "ACTIVE",
      position: options.position ?? "MEMBER",
    },
    select: { id: true },
  });
}

export function addDepartmentStaff(userId: number, departmentId: number) {
  return prisma.departmentStaff.create({
    data: { userId, departmentId },
    select: { userId: true, departmentId: true },
  });
}

export function createClubOrganizer(clubId: number) {
  return prisma.organizer.create({
    data: { type: "CLUB", clubId },
    select: { id: true },
  });
}

export function createDepartmentOrganizer(departmentId: number) {
  return prisma.organizer.create({
    data: { type: "DEPARTMENT", departmentId },
    select: { id: true },
  });
}

export type EventPayload = {
  organizer: { type: "CLUB" | "DEPARTMENT"; id: number };
  name: string;
  description?: string | null;
  coverUrl?: string | null;
  speaker?: string | null;
  startTime: string;
  endTime: string | null;
  location: string;
  trainingPoints: number;
  capacity: number | null;
  registrationDeadline: string;
};

export function makeEventPayload(
  organizer: EventPayload["organizer"],
  overrides: Partial<Omit<EventPayload, "organizer">> = {},
): EventPayload {
  const start = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const deadline = new Date(start.getTime() - 24 * 60 * 60 * 1000);

  return {
    organizer,
    name: `${TEST_EVENT_PREFIX}${randomUUID()}`,
    description: "Fixture event",
    coverUrl: null,
    speaker: "Test Speaker",
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    location: "Test Location",
    trainingPoints: 5,
    capacity: 50,
    registrationDeadline: deadline.toISOString(),
    ...overrides,
  };
}

export async function removeEventTestData(): Promise<void> {
  await prisma.event.deleteMany({
    where: { name: { startsWith: TEST_EVENT_PREFIX } },
  });
  await prisma.organizer.deleteMany({
    where: {
      OR: [
        { club: { name: { startsWith: TEST_EVENT_PREFIX } } },
        { department: { name: { startsWith: TEST_EVENT_PREFIX } } },
        { user: { email: { startsWith: TEST_EVENT_PREFIX } } },
      ],
    },
  });
  await prisma.club.deleteMany({
    where: { name: { startsWith: TEST_EVENT_PREFIX } },
  });
  await prisma.department.deleteMany({
    where: { name: { startsWith: TEST_EVENT_PREFIX } },
  });
  await prisma.user.deleteMany({
    where: { email: { startsWith: TEST_EVENT_PREFIX } },
  });
}
