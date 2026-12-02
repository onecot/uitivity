import type { EventStatus } from "../../generated/prisma/client.ts";
import * as eventModel from "../models/event.model.ts";
import * as organizerModel from "../models/organizer.model.ts";
import {
  canManageOrganizer,
  organizerReference,
  toEventResponse,
  type EventActor,
  type EventResponse,
} from "./event.service.ts";

export type ManagedEvent = EventResponse & { checkedInCount: number };

export type MyOrganizer = {
  type: "CLUB" | "DEPARTMENT";
  id: number;
  name: string;
  logoUrl: string | null;
};

/**
 * Resolves every organizer the actor may act for by reusing `canManageOrganizer`.
 * The number of organizer rows is small (one per club/department), so this is
 * the single source of truth for the permission rule instead of a second copy.
 */
async function managedOrganizers(
  actor: EventActor,
): Promise<organizerModel.OrganizerRecord[]> {
  const organizers = await organizerModel.listOrganizers();
  if (actor.role === "ADMIN") {
    return organizers.filter(
      (organizer) =>
        organizer.type === "DEPARTMENT" ||
        (organizer.type === "CLUB" && organizer.club?.status === "APPROVED"),
    );
  }
  const allowed = await Promise.all(
    organizers.map(async (organizer) => ({
      organizer,
      canManage: await canManageOrganizer(organizer, actor),
    })),
  );

  return allowed.filter((item) => item.canManage).map((item) => item.organizer);
}

export async function listManagedOrganizers(actor: EventActor): Promise<MyOrganizer[]> {
  const organizers = await managedOrganizers(actor);
  const result: MyOrganizer[] = [];

  for (const organizer of organizers) {
    const reference = organizerReference(organizer);
    if (reference.type === "CLUB" || reference.type === "DEPARTMENT") {
      result.push({
        type: reference.type,
        id: reference.id,
        name: reference.name,
        logoUrl: reference.logoUrl,
      });
    }
  }

  return result;
}

export async function listManagedEvents(
  actor: EventActor,
  query: { status?: EventStatus; skip: number; take: number },
): Promise<{ data: ManagedEvent[]; total: number }> {
  const organizers = await managedOrganizers(actor);

  const [events, total] = await eventModel.listEventsByOrganizers({
    organizerIds: organizers.map((organizer) => organizer.id),
    // Co-managed events are in the same list, even with no unit authority.
    userId: actor.id,
    status: query.status,
    skip: query.skip,
    take: query.take,
  });

  const counts = await eventModel.getEventCountsWithCheckIns(
    events.map((event) => event.id),
  );

  return {
    data: events.map((event) => {
      const eventCounts = counts.get(event.id);
      return {
        ...toEventResponse(event, eventCounts),
        checkedInCount: eventCounts?.checkedInCount ?? 0,
      };
    }),
    total,
  };
}
