import type { Request, RequestHandler } from "express";
import { ApiError } from "../middlewares/error-handler.ts";
import {
  buildRegistrationsCsv,
  getEventReport,
} from "../services/report.service.ts";
import type { EventActor } from "../services/event.service.ts";
import type { EventIdParams } from "../validators/event.ts";

function actorFrom(req: Request): EventActor {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }
  return req.auth;
}

/** GET /api/v1/events/:id/report */
export const getEventReportHandler: RequestHandler = async (req, res) => {
  const { id } = req.params as unknown as EventIdParams;
  const data = await getEventReport(id, actorFrom(req));

  res.status(200).json({ data });
};

/** GET /api/v1/events/:id/registrations.csv */
export const downloadRegistrationsCsvHandler: RequestHandler = async (req, res) => {
  const { id } = req.params as unknown as EventIdParams;
  const csv = await buildRegistrationsCsv(id, actorFrom(req));

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="event-${id}-registrations.csv"`,
  );
  res.send(csv);
};
