import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Prisma } from "../../generated/prisma/client.ts";
import { ACCESS_TOKEN_TTL, BCRYPT_COST, JWT_ALGORITHM } from "../config/auth.ts";
import { env } from "../config/env.ts";
import { prisma } from "../config/prisma.ts";
import { ApiError } from "../middlewares/error-handler.ts";
import * as studentProfileModel from "../models/student-profile.model.ts";
import * as userModel from "../models/user.model.ts";
import type { RegisterInput } from "../validators/auth.ts";

export type AuthResult = {
  user: userModel.PublicUser;
  accessToken: string;
};

function signAccessToken(user: Pick<userModel.PublicUser, "id" | "role">): string {
  return jwt.sign({ id: user.id, role: user.role }, env.JWT_SECRET, {
    algorithm: JWT_ALGORITHM,
    expiresIn: ACCESS_TOKEN_TTL,
  });
}

function uniqueConflict(error: unknown): ApiError | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return null;
  }

  const target = error.meta?.target;
  const fields = Array.isArray(target) ? target.map(String) : [String(target ?? "")];
  const joined = fields.join(",").toLowerCase();

  if (joined.includes("email")) {
    return new ApiError(409, "EMAIL_TAKEN", "Email is already registered");
  }
  if (joined.includes("student_id") || joined.includes("studentid")) {
    return new ApiError(409, "STUDENT_ID_TAKEN", "Student ID is already registered");
  }

  // A unique violation on an unexpected constraint is not a client conflict we
  // understand; let the generic error handler report it without leaking details.
  return null;
}

export async function register(input: RegisterInput): Promise<AuthResult> {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  try {
    return await prisma.$transaction(async (tx) => {
      if (await userModel.emailExists(input.email, tx)) {
        throw new ApiError(409, "EMAIL_TAKEN", "Email is already registered");
      }
      if (await studentProfileModel.studentIdExists(input.studentId, tx)) {
        throw new ApiError(409, "STUDENT_ID_TAKEN", "Student ID is already registered");
      }

      const created = await userModel.createUser(
        {
          name: input.name,
          email: input.email,
          passwordHash,
          phone: input.phone ?? null,
        },
        tx,
      );

      await studentProfileModel.createStudentProfile(
        { userId: created.id, studentId: input.studentId },
        tx,
      );

      const user = await userModel.findPublicUserById(created.id, tx);
      if (!user) {
        throw new Error("Created user could not be read back");
      }

      return { user, accessToken: signAccessToken(user) };
    });
  } catch (error) {
    const conflict = uniqueConflict(error);
    if (conflict) {
      throw conflict;
    }
    throw error;
  }
}
