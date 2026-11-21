import { Router } from "express";
import { checkInHandler } from "../controllers/checkin.controller.ts";
import { authenticate } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import { checkInBodySchema } from "../validators/checkin.ts";

/**
 * Scanner endpoint. Which organizer the caller may scan for is decided inside
 * the service from the scanned ticket's event; a JWT role cannot express it.
 */
export const checkinRouter = Router();

checkinRouter.post(
  "/",
  authenticate,
  validate({ body: checkInBodySchema }),
  checkInHandler,
);
