import { Router } from "express";
import { cancelRegistrationHandler } from "../controllers/registration.controller.ts";
import { authenticate } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import { registrationIdParamsSchema } from "../validators/registration.ts";

/** `/registrations` covers actions addressed by ticket ID, not by event. */
export const registrationRouter = Router();

registrationRouter.use(authenticate);
registrationRouter.delete(
  "/:id",
  validate({ params: registrationIdParamsSchema }),
  cancelRegistrationHandler,
);
