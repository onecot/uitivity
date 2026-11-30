import { Prisma } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";

/**
 * The only user projection allowed to leave the API. `passwordHash` is omitted
 * here, so every query built from this object is safe by construction.
 */
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  avatarUrl: true,
  role: true,
  createdAt: true,
  studentProfile: {
    select: {
      studentId: true,
      className: true,
      department: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.UserSelect;

export const loginUserSelect = {
  ...publicUserSelect,
  passwordHash: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;
export type UserForLogin = Prisma.UserGetPayload<{ select: typeof loginUserSelect }>;

type CreateUserData = {
  name: string;
  email: string;
  passwordHash: string;
  phone: string | null;
};

type UpdateUserData = {
  name?: string;
  phone?: string | null;
  avatarUrl?: string | null;
};

export function emailExists(email: string, db: Prisma.TransactionClient = prisma) {
  return db.user.findUnique({ where: { email }, select: { id: true } });
}

export function createUser(data: CreateUserData, db: Prisma.TransactionClient = prisma) {
  return db.user.create({
    data: { ...data, role: "STUDENT" },
    select: { id: true },
  });
}

export function findPublicUserById(id: number, db: Prisma.TransactionClient = prisma) {
  return db.user.findUnique({ where: { id }, select: publicUserSelect });
}

export function findUserForLogin(email: string, db: Prisma.TransactionClient = prisma) {
  return db.user.findUnique({ where: { email }, select: loginUserSelect });
}

export function findUserPasswordById(id: number, db: Prisma.TransactionClient = prisma) {
  return db.user.findUnique({ where: { id }, select: { passwordHash: true } });
}

export function updateUserProfile(
  id: number,
  data: Pick<UpdateUserData, "name" | "phone" | "avatarUrl">,
  db: Prisma.TransactionClient = prisma,
) {
  return db.user.update({ where: { id }, data, select: publicUserSelect });
}

export function updateUserPassword(
  id: number,
  passwordHash: string,
  db: Prisma.TransactionClient = prisma,
) {
  return db.user.update({ where: { id }, data: { passwordHash }, select: { id: true } });
}
