import { Prisma } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";

export const tagSelect = { id: true, name: true, slug: true, sortOrder: true } satisfies Prisma.TagSelect;
export type TagRow = Prisma.TagGetPayload<{ select: typeof tagSelect }>;

/** Public tags with the number of events that would show on the public list. */
export function listTags() {
  return prisma.tag.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      ...tagSelect,
      _count: {
        select: {
          events: { where: { event: { status: { in: ["PUBLISHED", "ONGOING", "ENDED"] } } } },
        },
      },
    },
  });
}

export function findTagBySlug(slug: string) {
  return prisma.tag.findUnique({ where: { slug }, select: tagSelect });
}

export function findTagById(id: number) {
  return prisma.tag.findUnique({ where: { id }, select: tagSelect });
}

export function createTag(data: { name: string; slug: string; sortOrder: number }) {
  return prisma.tag.create({ data, select: tagSelect });
}

export function updateTag(id: number, data: { name?: string; sortOrder?: number }) {
  return prisma.tag.update({ where: { id }, data, select: tagSelect });
}

export function tagUsage(id: number) {
  return prisma.tag.findUnique({
    where: { id },
    select: { _count: { select: { events: true, followers: true } } },
  });
}

export function deleteTag(id: number) {
  return prisma.tag.delete({ where: { id }, select: { id: true } });
}

/** Tags per event, for response mapping. */
export async function tagsForEvents(eventIds: number[]) {
  if (eventIds.length === 0) {
    return new Map<number, TagRow[]>();
  }

  const rows = await prisma.eventTag.findMany({
    where: { eventId: { in: eventIds } },
    select: { eventId: true, tag: { select: tagSelect } },
  });

  const map = new Map<number, TagRow[]>();
  for (const row of rows) {
    const list = map.get(row.eventId) ?? [];
    list.push(row.tag);
    map.set(row.eventId, list);
  }
  return map;
}

export async function replaceEventTags(eventId: number, tagIds: number[]) {
  await prisma.$transaction([
    prisma.eventTag.deleteMany({ where: { eventId } }),
    prisma.eventTag.createMany({ data: tagIds.map((tagId) => ({ eventId, tagId })) }),
  ]);
}

export async function followTag(userId: number, tagId: number) {
  await prisma.userTag.upsert({
    where: { userId_tagId: { userId, tagId } },
    create: { userId, tagId },
    update: {},
  });
}

export async function unfollowTag(userId: number, tagId: number) {
  await prisma.userTag.deleteMany({ where: { userId, tagId } });
}

export async function followUnit(
  userId: number,
  unit: { clubId: number } | { departmentId: number },
) {
  try {
    await prisma.followedUnit.create({ data: { userId, ...unit } });
  } catch (error) {
    // The endpoint is idempotent: a second follow is a no-op, not a 500.
    if ((error as { code?: string }).code !== "P2002") {
      throw error;
    }
  }
}

export async function unfollowClub(userId: number, clubId: number) {
  await prisma.followedUnit.deleteMany({ where: { userId, clubId } });
}

export async function unfollowDepartment(userId: number, departmentId: number) {
  await prisma.followedUnit.deleteMany({ where: { userId, departmentId } });
}

export function listUserFollows(userId: number) {
  return prisma.$transaction([
    prisma.userTag.findMany({
      where: { userId },
      select: { tag: { select: tagSelect } },
    }),
    prisma.followedUnit.findMany({
      where: { userId },
      select: { clubId: true, departmentId: true },
    }),
  ]);
}

export function listDepartments() {
  return prisma.department.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, logoUrl: true },
  });
}

export function listClubsForFollow() {
  return prisma.club.findMany({
    where: { status: "APPROVED" },
    orderBy: { name: "asc" },
    select: { id: true, name: true, logoUrl: true },
  });
}

export function findClub(id: number) {
  return prisma.club.findUnique({
    where: { id },
    select: { id: true, name: true, logoUrl: true, status: true },
  });
}

export function findDepartment(id: number) {
  return prisma.department.findUnique({
    where: { id },
    select: { id: true, name: true, logoUrl: true },
  });
}
