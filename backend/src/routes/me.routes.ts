import { Router } from "express";
import { getMyClubs } from "../controllers/club.controller.ts";
import { listMyRegistrationsHandler } from "../controllers/registration.controller.ts";
import { getMyTrainingPoints } from "../controllers/training-point.controller.ts";
import { authenticate, requireRole } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import { trainingPointsQuerySchema } from "../validators/training-point.ts";

/**
 * `/me` endpoints always describe the authenticated caller, so the whole router
 * is behind `authenticate`.
 */
export const meRouter = Router();

meRouter.use(authenticate);
meRouter.get("/clubs", getMyClubs);
meRouter.get("/registrations", listMyRegistrationsHandler);
meRouter.get(
  "/training-points",
  requireRole("STUDENT"),
  validate({ query: trainingPointsQuerySchema }),
  getMyTrainingPoints,
);
