import type { Request, RequestHandler } from "express";
import { ApiError } from "../middlewares/error-handler.ts";
import type { EventActor } from "../services/event.service.ts";
import {
  listManagedEvents,
  listManagedOrganizers,
} from "../services/me-event.service.ts";
import type { ListMyEventsQuery } from "../validators/me-event.ts";
import { buildPaginationMeta, toPrismaPagination } from "../validators/pagination.ts";

function actorFrom(req: Request): EventActor {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }
  return req.auth;
}

/** GET /api/v1/me/events */
export const listMyEventsHandler: RequestHandler = async (req, res) => {
  const actor = actorFrom(req);
  const query = req.query as unknown as ListMyEventsQuery;
  const result = await listManagedEvents(actor, {
    status: query.status,
    ...toPrismaPagination(query),
  });

  res.status(200).json({
    data: result.data,
    meta: buildPaginationMeta(query, result.total),
  });
};

/** GET /api/v1/me/organizers */
export const listMyOrganizersHandler: RequestHandler = async (req, res) => {
  const data = await listManagedOrganizers(actorFrom(req));
  res.status(200).json({ data });
};
