import { Router } from "express";
import { getMyClubs } from "../controllers/club.controller.ts";
import { listMyEventsHandler, listMyOrganizersHandler } from "../controllers/me-event.controller.ts";
import { listMyRegistrationsHandler } from "../controllers/registration.controller.ts";
import { getMyTrainingPoints } from "../controllers/training-point.controller.ts";
import {
  followTagHandler,
  followUnitHandler,
  getNotificationSettingsHandler,
  listFollowsHandler,
  markNotificationsSeenHandler,
  notificationsHandler,
  unfollowTagHandler,
  unfollowUnitHandler,
  updateNotificationSettingsHandler,
} from "../controllers/topic.controller.ts";
import { authenticate, requireRole } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import { listMyEventsQuerySchema } from "../validators/me-event.ts";
import { trainingPointsQuerySchema } from "../validators/training-point.ts";
import {
  followUnitParamsSchema,
  notificationSettingsSchema,
  tagIdParamsSchema,
} from "../validators/topic.ts";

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

meRouter.get("/follows", listFollowsHandler);
meRouter.put("/tags/:tagId", validate({ params: tagIdParamsSchema }), followTagHandler);
meRouter.delete("/tags/:tagId", validate({ params: tagIdParamsSchema }), unfollowTagHandler);
meRouter.put("/units/:type/:id", validate({ params: followUnitParamsSchema }), followUnitHandler);
meRouter.delete(
  "/units/:type/:id",
  validate({ params: followUnitParamsSchema }),
  unfollowUnitHandler,
);

meRouter.get("/notifications", notificationsHandler);
meRouter.post("/notifications/seen", markNotificationsSeenHandler);
meRouter.get("/settings/notifications", getNotificationSettingsHandler);
meRouter.patch(
  "/settings/notifications",
  validate({ body: notificationSettingsSchema }),
  updateNotificationSettingsHandler,
);
