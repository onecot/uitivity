import { randomBytes, randomUUID } from "node:crypto";
import type {
  ClubPosition,
  ClubStatus,
  EventStatus,
  MemberStatus,
  Role,
} from "../../generated/prisma/client.ts";
import { prisma } from "../../src/config/prisma.ts";
import { signTestToken } from "./auth.ts";

export const TEST_ME_EVENTS_PREFIX = "me-events-test-";

export async function createTestUser(role: Role = "STUDENT") {
  const user = await prisma.user.create({
    data: {
      name: "Me Events Test User",
      email: `${TEST_ME_EVENTS_PREFIX}${randomUUID()}@uit.edu.vn`,
      passwordHash: "not-used-by-me-events-tests",
      role,
    },
    select: { id: true, role: true },
  });

  return { id: user.id, role: user.role, token: signTestToken(user.role, user.id) };
}

export function createTestClub(name?: string, status: ClubStatus = "APPROVED") {
  return prisma.club.create({
    data: {
      name: name ?? `${TEST_ME_EVENTS_PREFIX}club-${randomUUID()}`,
      status,
    },
    select: { id: true, name: true, status: true },
  });
}

export function createTestDepartment() {
  return prisma.department.create({
    data: { name: `${TEST_ME_EVENTS_PREFIX}dept-${randomUUID()}` },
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

export function createUserOrganizer(userId: number) {
  return prisma.organizer.create({
    data: { type: "USER", userId },
    select: { id: true },
  });
}

export type TestEventOptions = {
  status?: EventStatus;
  startTime?: Date;
  capacity?: number;
};

export function createTestEvent(organizerId: number, options: TestEventOptions = {}) {
  const start = options.startTime ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  return prisma.event.create({
    data: {
      name: `${TEST_ME_EVENTS_PREFIX}event-${randomUUID()}`,
      organizerId,
      status: options.status ?? "PUBLISHED",
      startTime: start,
      endTime: new Date(start.getTime() + 2 * 60 * 60 * 1000),
      location: "Test Hall",
      trainingPoints: 5,
      capacity: options.capacity ?? 10,
      registrationDeadline: new Date(start.getTime() - 24 * 60 * 60 * 1000),
    },
    select: { id: true, name: true, status: true, startTime: true, capacity: true },
  });
}

export function addRegistration(
  eventId: number,
  userId: number,
  status: "REGISTERED" | "WAITLISTED",
  checkedInAt: Date | null = null,
) {
  return prisma.registration.create({
    data: {
      eventId,
      userId,
      status,
      qrToken: status === "REGISTERED" ? randomBytes(32).toString("hex") : null,
      checkedInAt,
    },
    select: { id: true },
  });
}

export async function removeMeEventsTestData(): Promise<void> {
  await prisma.event.deleteMany({
    where: { name: { startsWith: TEST_ME_EVENTS_PREFIX } },
  });
  await prisma.organizer.deleteMany({
    where: {
      OR: [
        { club: { name: { startsWith: TEST_ME_EVENTS_PREFIX } } },
        { department: { name: { startsWith: TEST_ME_EVENTS_PREFIX } } },
        { user: { email: { startsWith: TEST_ME_EVENTS_PREFIX } } },
      ],
    },
  });
  await prisma.club.deleteMany({
    where: { name: { startsWith: TEST_ME_EVENTS_PREFIX } },
  });
  await prisma.department.deleteMany({
    where: { name: { startsWith: TEST_ME_EVENTS_PREFIX } },
  });
  await prisma.user.deleteMany({
    where: { email: { startsWith: TEST_ME_EVENTS_PREFIX } },
  });
}
