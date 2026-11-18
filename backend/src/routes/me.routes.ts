import { Router } from "express";
import { getMyClubs } from "../controllers/club.controller.ts";
import { authenticate } from "../middlewares/auth.ts";

/**
 * `/me` endpoints always describe the authenticated caller, so the whole router
 * is behind `authenticate`. Registrations and training points will join here.
 */
export const meRouter = Router();

meRouter.use(authenticate);
meRouter.get("/clubs", getMyClubs);
