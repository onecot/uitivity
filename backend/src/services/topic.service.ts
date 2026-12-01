import { ApiError } from "../middlewares/error-handler.ts";
import * as topicModel from "../models/topic.model.ts";

/** Topics, follows and per-user notification settings. */

export async function listTags() {
  const rows = await topicModel.listTags();
  return rows.map(({ _count, ...tag }) => ({ ...tag, eventCount: _count.events }));
}

export async function createTag(input: { name: string; slug: string; sortOrder?: number }) {
  try {
    return await topicModel.createTag({
      name: input.name,
      slug: input.slug,
      sortOrder: input.sortOrder ?? 0,
    });
  } catch (error) {
    if ((error as { code?: string }).code !== "P2002") {
      throw error;
    }
    throw new ApiError(409, "TAG_TAKEN", "A tag with this slug already exists");
  }
}

export async function updateTag(id: number, input: { name?: string; sortOrder?: number }) {
  const tag = await topicModel.findTagById(id);
  if (!tag) {
    throw new ApiError(404, "NOT_FOUND", "Tag not found");
  }
  return topicModel.updateTag(id, input);
}

export async function deleteTag(id: number) {
  const usage = await topicModel.tagUsage(id);
  if (!usage) {
    throw new ApiError(404, "NOT_FOUND", "Tag not found");
  }
  if (usage._count.events > 0 || usage._count.followers > 0) {
    throw new ApiError(409, "TAG_IN_USE", "Remove the tag from events and followers first");
  }
  await topicModel.deleteTag(id);
}

export async function followTag(userId: number, tagId: number) {
  const tag = await topicModel.findTagById(tagId);
  if (!tag) {
    throw new ApiError(404, "NOT_FOUND", "Tag not found");
  }
  await topicModel.followTag(userId, tagId);
}

export async function unfollowTag(userId: number, tagId: number) {
  await topicModel.unfollowTag(userId, tagId);
}

export async function followUnit(
  userId: number,
  type: "club" | "department",
  id: number,
) {
  if (type === "club") {
    const club = await topicModel.findClub(id);
    if (!club || club.status !== "APPROVED") {
      throw new ApiError(404, "NOT_FOUND", "Club not found");
    }
    await topicModel.followUnit(userId, { clubId: id });
    return;
  }

  const department = await topicModel.findDepartment(id);
  if (!department) {
    throw new ApiError(404, "NOT_FOUND", "Department not found");
  }
  await topicModel.followUnit(userId, { departmentId: id });
}

export async function unfollowUnit(userId: number, type: "club" | "department", id: number) {
  if (type === "club") {
    await topicModel.unfollowClub(userId, id);
    return;
  }
  await topicModel.unfollowDepartment(userId, id);
}

export async function listFollows(userId: number) {
  const [tags, units] = await topicModel.listUserFollows(userId);
  const clubIds = units.map((unit) => unit.clubId).filter((id): id is number => id !== null);
  const departmentIds = units
    .map((unit) => unit.departmentId)
    .filter((id): id is number => id !== null);

  const [clubs, departments] = await Promise.all([
    Promise.all(clubIds.map((id) => topicModel.findClub(id))),
    Promise.all(departmentIds.map((id) => topicModel.findDepartment(id))),
  ]);

  return {
    tags: tags.map((row) => row.tag),
    clubs: clubs
      .filter(Boolean)
      .map((club) => ({ id: club!.id, name: club!.name, logoUrl: club!.logoUrl })),
    departments: departments
      .filter(Boolean)
      .map((department) => ({
        id: department!.id,
        name: department!.name,
        logoUrl: department!.logoUrl,
      })),
  };
}

export function listClubs() {
  return topicModel.listClubsForFollow();
}

export function listDepartments() {
  return topicModel.listDepartments();
}

/** The event form attaches at most three curated topics. */
export async function setEventTags(eventId: number, tagIds: number[]) {
  if (tagIds.length > 3) {
    throw new ApiError(422, "VALIDATION_ERROR", "At most 3 topics per event");
  }

  const unique = [...new Set(tagIds)];
  const found = await Promise.all(unique.map((id) => topicModel.findTagById(id)));
  if (found.some((tag) => tag === null)) {
    throw new ApiError(422, "VALIDATION_ERROR", "Unknown topic");
  }

  await topicModel.replaceEventTags(eventId, unique);
  return unique.map((id) => found.find((tag) => tag?.id === id)!);
}
