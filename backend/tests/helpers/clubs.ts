import { randomUUID } from "node:crypto";
import type { ClubPosition, ClubStatus, MemberStatus, Role } from "../../generated/prisma/client.ts";
import { prisma } from "../../src/config/prisma.ts";

/** Every row created by these tests carries this prefix and is safe to remove. */
export const TEST_CLUB_PREFIX = "club-test-";

export function uniqueClubName(): string {
  return `${TEST_CLUB_PREFIX}${randomUUID()}`;
}

export function uniqueEmail(): string {
  return `${TEST_CLUB_PREFIX}${randomUUID()}@uit.edu.vn`;
}

/**
 * Users are created directly. Tests sign their own tokens, so no password or
 * login round-trip is needed; `passwordHash` is never read by these endpoints.
 */
export function createTestUser(options: { role?: Role } = {}) {
  return prisma.user.create({
    data: {
      name: "Club Test User",
      email: uniqueEmail(),
      passwordHash: "not-used-by-club-tests",
      role: options.role ?? "STUDENT",
    },
    select: { id: true, role: true, email: true },
  });
}

export function createTestClub(options: { status?: ClubStatus; name?: string } = {}) {
  return prisma.club.create({
    data: {
      name: options.name ?? uniqueClubName(),
      status: options.status ?? "APPROVED",
    },
    select: { id: true, name: true, status: true },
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

/**
 * Clubs go first: `club_members` cascades from `clubs`, so deleting the clubs
 * removes the memberships before the users are removed.
 */
export async function removeClubTestData(): Promise<void> {
  await prisma.club.deleteMany({ where: { name: { startsWith: TEST_CLUB_PREFIX } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: TEST_CLUB_PREFIX } } });
}
