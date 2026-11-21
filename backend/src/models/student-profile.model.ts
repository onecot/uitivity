import { Prisma } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";

export function findStudentProfileByUserId(
  userId: number,
  db: Prisma.TransactionClient = prisma,
) {
  return db.studentProfile.findUnique({
    where: { userId },
    select: { userId: true, studentId: true },
  });
}

export function studentIdExists(studentId: string, db: Prisma.TransactionClient = prisma) {
  return db.studentProfile.findUnique({ where: { studentId }, select: { userId: true } });
}

export function createStudentProfile(
  data: { userId: number; studentId: string },
  db: Prisma.TransactionClient = prisma,
) {
  return db.studentProfile.create({
    data,
    select: { userId: true, studentId: true },
  });
}
