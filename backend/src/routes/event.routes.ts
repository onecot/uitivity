import { Router } from "express";
import {
  cancelEventHandler,
  createEventHandler,
  getEventHandler,
  listEventsHandler,
  publishEventHandler,
  updateEventHandler,
} from "../controllers/event.controller.ts";
import { authenticate, optionalAuthenticate } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import {
  eventCreateSchema,
  eventIdParamsSchema,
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
  "/:id/cancel",
  authenticate,
  validate({ params: eventIdParamsSchema }),
  cancelEventHandler,
);
