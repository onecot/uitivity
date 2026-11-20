import { Router } from "express";
import { getMyClubs } from "../controllers/club.controller.ts";
import { listMyRegistrationsHandler } from "../controllers/registration.controller.ts";
import { authenticate } from "../middlewares/auth.ts";

/**
 * `/me` endpoints always describe the authenticated caller, so the whole router
 * is behind `authenticate`. Training points will join here.
 */
export const meRouter = Router();

meRouter.use(authenticate);
meRouter.get("/clubs", getMyClubs);
meRouter.get("/registrations", listMyRegistrationsHandler);
