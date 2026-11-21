import type { Request, RequestHandler } from "express";
import { ApiError } from "../middlewares/error-handler.ts";
import type { EventActor } from "../services/event.service.ts";
import {
  cancelRegistration,
  listMyRegistrations,
  registerForEvent,
} from "../services/registration.service.ts";
import type { EventIdParams } from "../validators/event.ts";
import type { RegistrationIdParams } from "../validators/registration.ts";

function actorFrom(req: Request): EventActor {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }
  return req.auth;
}

/** POST /api/v1/events/:id/registrations */
export const registerForEventHandler: RequestHandler = async (req, res) => {
  const { id } = req.params as unknown as EventIdParams;
  const data = await registerForEvent(id, actorFrom(req));
  res.status(201).json({ data });
};

/** GET /api/v1/me/registrations */
export const listMyRegistrationsHandler: RequestHandler = async (req, res) => {
  const data = await listMyRegistrations(actorFrom(req));
  res.status(200).json({ data });
};

/** DELETE /api/v1/registrations/:id */
export const cancelRegistrationHandler: RequestHandler = async (req, res) => {
  const { id } = req.params as unknown as RegistrationIdParams;
  await cancelRegistration(id, actorFrom(req));
  res.status(204).send();
};
