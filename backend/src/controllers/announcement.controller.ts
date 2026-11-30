import type { Request, RequestHandler } from "express";
import { ApiError } from "../middlewares/error-handler.ts";
import {
  createAnnouncement,
  listAnnouncements,
} from "../services/announcement.service.ts";
import type { EventActor } from "../services/event.service.ts";
import type { EventIdParams } from "../validators/event.ts";

function actorFrom(req: Request): EventActor {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }
  return req.auth;
}

/** GET /api/v1/events/:id/announcements */
export const listAnnouncementsHandler: RequestHandler = async (req, res) => {
  const { id } = req.params as unknown as EventIdParams;
  const data = await listAnnouncements(id);

  res.status(200).json({ data });
};

/** POST /api/v1/events/:id/announcements */
export const createAnnouncementHandler: RequestHandler = async (req, res) => {
  const { id } = req.params as unknown as EventIdParams;
  const { message } = req.body as { message: string };
  const data = await createAnnouncement(id, message, actorFrom(req));

  res.status(201).json({ data });
};
