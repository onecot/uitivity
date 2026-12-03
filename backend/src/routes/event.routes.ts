import { Router } from "express";
import type { Request } from "express";
import { z } from "zod";
import { ApiError } from "../middlewares/error-handler.ts";
import {
  addEventManager,
  listEventManagers,
  removeEventManager,
  type EventActor,
} from "../services/event.service.ts";
import {
  cancelEventHandler,
  rescheduleEventHandler,
  createEventHandler,
  deleteEventHandler,
  getEventHandler,
  listEventsHandler,
  publishEventHandler,
  updateEventHandler,
} from "../controllers/event.controller.ts";
import {
  createAnnouncementHandler,
  listAnnouncementsHandler,
} from "../controllers/announcement.controller.ts";
import {
  listEventRegistrationsHandler,
  registerForEventHandler,
  removeEventRegistrationHandler,
} from "../controllers/registration.controller.ts";
import {
  downloadRegistrationsCsvHandler,
  getEventReportHandler,
} from "../controllers/report.controller.ts";
import { authenticate, optionalAuthenticate, requireRole } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import {
  eventCreateSchema,
  eventIdParamsSchema,
  eventRescheduleSchema,
  eventUpdateSchema,
  listEventsQuerySchema,
  type EventIdParams,
} from "../validators/event.ts";
import { eventRegistrationParamsSchema } from "../validators/registration.ts";

export const eventRouter = Router();

/** Co-manager routes: the body is one email, the params add the user id. */
const managerEmailSchema = z
  .object({ email: z.string().trim().toLowerCase().email().max(191) })
  .strict();
const eventManagerParamsSchema = eventIdParamsSchema
  .extend({ userId: z.coerce.number().int().positive() })
  .strict();
/** One organizer message to the ticket holders, 1–500 characters. */
const announcementBodySchema = z
  .object({ message: z.string().trim().min(1).max(500) })
  .strict();

function actorFrom(req: Request): EventActor {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }
  return req.auth;
}

eventRouter.get("/", optionalAuthenticate, validate({ query: listEventsQuerySchema }), listEventsHandler);
eventRouter.get(
  "/:id",
  optionalAuthenticate,
  validate({ params: eventIdParamsSchema }),
  getEventHandler,
);
eventRouter.get(
  "/:id/report",
  authenticate,
  validate({ params: eventIdParamsSchema }),
  getEventReportHandler,
);
eventRouter.get(
  "/:id/registrations.csv",
  authenticate,
  validate({ params: eventIdParamsSchema }),
  downloadRegistrationsCsvHandler,
);

eventRouter.post(
  "/",
  authenticate,
  validate({ body: eventCreateSchema }),
  createEventHandler,
);
eventRouter.patch(
  "/:id",
  authenticate,
  validate({ params: eventIdParamsSchema, body: eventUpdateSchema }),
  updateEventHandler,
);
eventRouter.delete(
  "/:id",
  authenticate,
  validate({ params: eventIdParamsSchema }),
  deleteEventHandler,
);
eventRouter.post(
  "/:id/publish",
  authenticate,
  validate({ params: eventIdParamsSchema }),
  publishEventHandler,
);
eventRouter.post(
  "/:id/reschedule",
  authenticate,
  validate({ params: eventIdParamsSchema, body: eventRescheduleSchema }),
  rescheduleEventHandler,
);
eventRouter.post(
  "/:id/cancel",
  authenticate,
  validate({ params: eventIdParamsSchema }),
  cancelEventHandler,
);
eventRouter.get(
  "/:id/registrations",
  authenticate,
  validate({ params: eventIdParamsSchema }),
  listEventRegistrationsHandler,
);
eventRouter.delete(
  "/:id/registrations/:registrationId",
  authenticate,
  validate({ params: eventRegistrationParamsSchema }),
  removeEventRegistrationHandler,
);
eventRouter.post(
  "/:id/registrations",
  authenticate,
  requireRole("STUDENT"),
  validate({ params: eventIdParamsSchema }),
  registerForEventHandler,
);

/*
 * Announcement routes. Reading is public like the event detail; sending is
 * limited to whoever may manage the event.
 */
eventRouter.get(
  "/:id/announcements",
  optionalAuthenticate,
  validate({ params: eventIdParamsSchema }),
  listAnnouncementsHandler,
);
eventRouter.post(
  "/:id/announcements",
  authenticate,
  validate({ params: eventIdParamsSchema, body: announcementBodySchema }),
  createAnnouncementHandler,
);

/*
 * Co-manager routes. Each one is a single service call, so the handler stays
 * beside the path and its validation.
 */
eventRouter.get(
  "/:id/managers",
  authenticate,
  validate({ params: eventIdParamsSchema }),
  async (req, res) => {
    const { id } = req.params as unknown as EventIdParams;
    const data = await listEventManagers(id, actorFrom(req));
    res.status(200).json({ data });
  },
);
eventRouter.post(
  "/:id/managers",
  authenticate,
  validate({ params: eventIdParamsSchema, body: managerEmailSchema }),
  async (req, res) => {
    const { id } = req.params as unknown as EventIdParams;
    const { email } = req.body as { email: string };
    const data = await addEventManager(id, email, actorFrom(req));
    res.status(201).json({ data });
  },
);
eventRouter.delete(
  "/:id/managers/:userId",
  authenticate,
  validate({ params: eventManagerParamsSchema }),
  async (req, res) => {
    const { id, userId } = req.params as unknown as EventIdParams & { userId: number };
    await removeEventManager(id, userId, actorFrom(req));
    res.status(204).send();
  },
);
