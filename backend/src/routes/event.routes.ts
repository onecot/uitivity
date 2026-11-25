import { Router } from "express";
import {
  cancelEventHandler,
  rescheduleEventHandler,
  createEventHandler,
  getEventHandler,
  listEventsHandler,
  publishEventHandler,
  updateEventHandler,
} from "../controllers/event.controller.ts";
import { registerForEventHandler } from "../controllers/registration.controller.ts";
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
} from "../validators/event.ts";

export const eventRouter = Router();

eventRouter.get("/", validate({ query: listEventsQuerySchema }), listEventsHandler);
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
eventRouter.post(
  "/:id/registrations",
  authenticate,
  requireRole("STUDENT"),
  validate({ params: eventIdParamsSchema }),
  registerForEventHandler,
);
