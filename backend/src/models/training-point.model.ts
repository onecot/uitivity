import { Prisma } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";
import { isUniqueConstraintError } from "./prisma-errors.ts";

export const pointLogSelect = {
  id: true,
  points: true,
  semester: true,
  createdAt: true,
  event: {
    select: { id: true, name: true, startTime: true, status: true },
  },
} satisfies Prisma.TrainingPointLogSelect;

export type PointLogRecord = Prisma.TrainingPointLogGetPayload<{
  select: typeof pointLogSelect;
}>;

export type NewPointLog = {
  studentId: string;
  eventId: number;
  points: number;
  semester: string;
};

function whereFor(studentId: string, semester?: string) {
  return { studentId, ...(semester ? { semester } : {}) };
}

/** One row per (student, event); the unique index rejects a second award. */
export function createPointLog(
  data: NewPointLog,
  db: Prisma.TransactionClient = prisma,
) {
  return db.trainingPointLog.create({ data, select: pointLogSelect });
}

/** Totals are always summed in MySQL; no running total is stored anywhere. */
export async function sumPoints(
  studentId: string,
  semester?: string,
  db: Prisma.TransactionClient = prisma,
): Promise<number> {
  const result = await db.trainingPointLog.aggregate({
    where: whereFor(studentId, semester),
    _sum: { points: true },
  });
  return result._sum.points ?? 0;
}

export function listPointLogs(
  studentId: string,
  semester?: string,
  db: Prisma.TransactionClient = prisma,
) {
  return db.trainingPointLog.findMany({
    where: whereFor(studentId, semester),
    select: pointLogSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}

/**
 * Every semester the student has points in, with its own total. Independent of
 * the requested semester; `<year>-<term>` sorts newest first as a string.
 */
export function sumPointsBySemester(
  studentId: string,
  db: Prisma.TransactionClient = prisma,
) {
  return db.trainingPointLog.groupBy({
    by: ["semester"],
    where: { studentId },
    _sum: { points: true },
    orderBy: { semester: "desc" },
  });
}

/**
 * The unique `(student_id, event_id)` constraint is the final guard against a
 * double award. It must roll the check-in back, not be treated as a server error.
 */
export function isDuplicatePointLogError(error: unknown): boolean {
  return isUniqueConstraintError(error, "student_id", "studentid");
}
