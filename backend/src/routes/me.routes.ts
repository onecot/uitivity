import { Router } from "express";
import { getMyClubs } from "../controllers/club.controller.ts";
import { listMyEventsHandler, listMyOrganizersHandler } from "../controllers/me-event.controller.ts";
import { listMyRegistrationsHandler } from "../controllers/registration.controller.ts";
import { getMyTrainingPoints } from "../controllers/training-point.controller.ts";
import { authenticate, requireRole } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import { listMyEventsQuerySchema } from "../validators/me-event.ts";
import { trainingPointsQuerySchema } from "../validators/training-point.ts";

/**
 * `/me` endpoints always describe the authenticated caller, so the whole router
 * is behind `authenticate`.
 *
 * Static paths come first so a future `/:something` route can never capture
 * `/events` or `/organizers`.
 */
export const meRouter = Router();

meRouter.use(authenticate);

meRouter.get("/events", validate({ query: listMyEventsQuerySchema }), listMyEventsHandler);
meRouter.get("/organizers", listMyOrganizersHandler);

meRouter.get("/clubs", getMyClubs);
meRouter.get("/registrations", listMyRegistrationsHandler);
meRouter.get(
  "/training-points",
  requireRole("STUDENT"),
  validate({ query: trainingPointsQuerySchema }),
  getMyTrainingPoints,
);
