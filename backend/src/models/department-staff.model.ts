import { Prisma } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";

export function findDepartmentStaff(
  userId: number,
  departmentId: number,
  db: Prisma.TransactionClient = prisma,
) {
  return db.departmentStaff.findUnique({
    where: { userId_departmentId: { userId, departmentId } },
    select: { userId: true, departmentId: true },
  });
}
