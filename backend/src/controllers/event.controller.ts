import type { Request, RequestHandler } from "express";
import { ApiError } from "../middlewares/error-handler.ts";
import {
  cancelEvent,
  createEvent,
  deleteEvent,
  getEvent,
  listEvents,
  publishEvent,
  rescheduleEvent,
  updateEvent,
  type EventActor,
} from "../services/event.service.ts";
import { buildPaginationMeta } from "../validators/pagination.ts";
import type {
  EventCreateInput,
  EventIdParams,
  EventRescheduleInput,
  EventUpdateInput,
  ListEventsQuery,
} from "../validators/event.ts";

function actorFrom(req: Request): EventActor {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }
  return req.auth;
}

/** GET /api/v1/events */
export const listEventsHandler: RequestHandler = async (req, res) => {
  const query = req.query as unknown as ListEventsQuery;
  const result = await listEvents(query, req.auth);

  res.status(200).json({
    data: result.data,
    meta: buildPaginationMeta(query, result.total),
  });
};

/** GET /api/v1/events/:id */
export const getEventHandler: RequestHandler = async (req, res) => {
  const { id } = req.params as unknown as EventIdParams;
  const result = await getEvent(id, req.auth);

  res.status(200).json(result);
};

/** POST /api/v1/events */
export const createEventHandler: RequestHandler = async (req, res) => {
  const data = await createEvent(req.body as EventCreateInput, actorFrom(req));
  res.status(201).json({ data });
};

/** PATCH /api/v1/events/:id */
export const updateEventHandler: RequestHandler = async (req, res) => {
  const { id } = req.params as unknown as EventIdParams;
  const data = await updateEvent(id, req.body as EventUpdateInput, actorFrom(req));
  res.status(200).json({ data });
};

/** POST /api/v1/events/:id/publish */
export const publishEventHandler: RequestHandler = async (req, res) => {
  const { id } = req.params as unknown as EventIdParams;
  const data = await publishEvent(id, actorFrom(req));
  res.status(200).json({ data });
};

/** POST /api/v1/events/:id/cancel */
export const cancelEventHandler: RequestHandler = async (req, res) => {
  const { id } = req.params as unknown as EventIdParams;
  const data = await cancelEvent(id, actorFrom(req));
  res.status(200).json({ data });
};

/** POST /api/v1/events/:id/reschedule */
export const rescheduleEventHandler: RequestHandler = async (req, res) => {
  const event = await rescheduleEvent(
    Number(req.params.id),
    req.body as EventRescheduleInput,
    actorFrom(req),
  );
  res.json({ data: event });
};

/** DELETE /api/v1/events/:id */
export const deleteEventHandler: RequestHandler = async (req, res) => {
  const { id } = req.params as unknown as EventIdParams;
  await deleteEvent(id, actorFrom(req));
  res.status(204).send();
};
