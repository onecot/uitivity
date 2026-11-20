import type { RequestHandler } from "express";
import { semesterFor } from "../config/semester.ts";
import { ApiError } from "../middlewares/error-handler.ts";
import * as studentProfileModel from "../models/student-profile.model.ts";
import * as trainingPointModel from "../models/training-point.model.ts";
import type { TrainingPointsQuery } from "../validators/training-point.ts";

/**
 * `GET /api/v1/me/training-points` — the caller's own point history.
 *
 * Without `semester`, the current Vietnam-time semester is used. The total is
 * always `SUM(points)` for that student; no running total is stored on the
 * profile.
 */
export const getMyTrainingPoints: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }

  const profile = await studentProfileModel.findStudentProfileByUserId(req.auth.id);
  if (!profile) {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "A student profile is required to view training points",
    );
  }

  const { semester } = req.query as TrainingPointsQuery;
  const selected = semester ?? semesterFor(new Date());
  const [totalPoints, logs, semesterTotals] = await Promise.all([
    trainingPointModel.sumPoints(profile.studentId, selected),
    trainingPointModel.listPointLogs(profile.studentId, selected),
    trainingPointModel.sumPointsBySemester(profile.studentId),
  ]);

  const semesters = semesterTotals.map((row) => ({
    semester: row.semester,
    total: row._sum.points ?? 0,
  }));

  res.status(200).json({
    data: { semester: selected, totalPoints, logs, semesters },
  });
};
