import type { Request, RequestHandler } from "express";
import { ApiError } from "../middlewares/error-handler.ts";
import { checkIn } from "../services/checkin.service.ts";
import type { EventActor } from "../services/event.service.ts";
import type { CheckInInput } from "../validators/checkin.ts";

function actorFrom(req: Request): EventActor {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }
  return req.auth;
}

/** POST /api/v1/check-in */
export const checkInHandler: RequestHandler = async (req, res) => {
  const { qrToken, eventId } = req.body as CheckInInput;
  const data = await checkIn(qrToken, actorFrom(req), eventId);
  res.status(200).json({ data });
};
