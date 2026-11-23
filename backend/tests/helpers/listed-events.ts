import { randomUUID } from "node:crypto";
import { prisma } from "../../src/config/prisma.ts";
import {
  makeEventPayload,
  createTestDepartment,
  createTestUser,
  type EventPayload,
} from "./events.ts";

/** Every row created here carries this prefix and is safe to remove. */
export const TEST_LISTED_PREFIX = "listed-test-";

const createdDepartmentIds: number[] = [];

export function uniqueSourceUrl(): string {
  return `https://forum.uit.edu.vn/t/${TEST_LISTED_PREFIX}${randomUUID()}`;
}

type ListedEventOptions = {
  startTime: Date;
  endTime: Date;
  sourceUrl?: string;
  name?: string;
  status?: "PUBLISHED" | "CANCELLED" | "DRAFT";
  capacity?: number;
  trainingPoints?: number;
};

/**
 * Creates a LISTED event the importer would produce: its own department and
 * DEPARTMENT organizer, zero capacity and points.
 */
export async function createListedEvent(options: ListedEventOptions) {
  const department = await createTestDepartment();
  createdDepartmentIds.push(department.id);
  const organizer = await prisma.organizer.create({
    data: { type: "DEPARTMENT", departmentId: department.id },
    select: { id: true },
  });

  const event = await prisma.event.create({
    data: {
      name: options.name ?? `${TEST_LISTED_PREFIX}event-${randomUUID()}`,
      description: "Sự kiện thông tin dùng cho test.",
      organizerId: organizer.id,
      status: options.status ?? "PUBLISHED",
      startTime: options.startTime,
      endTime: options.endTime,
      location: "Phòng test",
      capacity: options.capacity ?? 0,
      trainingPoints: options.trainingPoints ?? 0,
      registrationDeadline: options.startTime,
      listingType: "LISTED",
      sourceUrl: options.sourceUrl ?? uniqueSourceUrl(),
      registrationUrl: "https://forms.gle/test-listed",
      partnerName: "Doanh nghiệp test",
      sourceChannel: "OFFICIAL_SITE",
      sourceCheckedAt: new Date("2026-11-22T03:00:00.000Z"),
    },
    select: { id: true, name: true, organizerId: true },
  });

  return { event, department, organizer };
}

/** Removes events, organizers and departments created by this helper. */
export async function removeListedTestData(): Promise<void> {
  await prisma.event.deleteMany({
    where: {
      OR: [
        { name: { startsWith: TEST_LISTED_PREFIX } },
        { sourceUrl: { startsWith: `https://forum.uit.edu.vn/t/${TEST_LISTED_PREFIX}` } },
      ],
    },
  });

  if (createdDepartmentIds.length > 0) {
    await prisma.organizer.deleteMany({
      where: { departmentId: { in: createdDepartmentIds } },
    });
    await prisma.department.deleteMany({ where: { id: { in: createdDepartmentIds } } });
    createdDepartmentIds.length = 0;
  }
}

/** A department manager (STAFF with a department_staff row) for a LISTED row. */
export async function listedManagerFor(organizerId: number) {
  const organizer = await prisma.organizer.findUniqueOrThrow({
    where: { id: organizerId },
    select: { departmentId: true },
  });
  const staff = await createTestUser("STAFF");
  await prisma.departmentStaff.create({
    data: { userId: staff.id, departmentId: organizer.departmentId ?? 0 },
  });
  return staff;
}

export { makeEventPayload, type EventPayload };
