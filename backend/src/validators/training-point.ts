import { z } from "zod";

/** Stored as `<year>-<term>`, for example `2026-1`. */
export const semesterSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-[12]$/, "Semester must look like 2026-1 or 2025-2");

export const trainingPointsQuerySchema = z
  .object({ semester: semesterSchema.optional() })
  .strict();

export type TrainingPointsQuery = z.infer<typeof trainingPointsQuerySchema>;
