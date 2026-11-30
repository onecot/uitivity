import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Prisma } from "../../generated/prisma/client.ts";
import { ACCESS_TOKEN_TTL, BCRYPT_COST, JWT_ALGORITHM } from "../config/auth.ts";
import { env } from "../config/env.ts";
import { prisma } from "../config/prisma.ts";
import { ApiError } from "../middlewares/error-handler.ts";
import * as studentProfileModel from "../models/student-profile.model.ts";
import * as userModel from "../models/user.model.ts";
import type { ChangePasswordInput, LoginInput, ProfileUpdateInput, RegisterInput } from "../validators/auth.ts";

// Compared against when no account exists, so unknown-email and wrong-password
// requests take comparable bcrypt time. This literal is not a usable password.
const DUMMY_PASSWORD_HASH = "$2b$10$MJjihi0BJOBztC/3jmp.bOdCCrAkmAzL8DMzBncEppKGFnBhO/QXq";
const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password";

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

export async function getCurrentUser(userId: number): Promise<userModel.PublicUser> {
  const user = await userModel.findPublicUserById(userId);
  if (!user) {
    throw new ApiError(401, "UNAUTHENTICATED", "Account no longer exists");
  }
  return user;
}

/** Name and phone only; email, student ID and role never reach this query. */
export async function updateProfile(
  userId: number,
  input: ProfileUpdateInput,
): Promise<userModel.PublicUser> {
  try {
    return await userModel.updateUserProfile(userId, input);
  } catch (error) {
    // A valid token can outlive its row; treat that as an ended session.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new ApiError(401, "UNAUTHENTICATED", "Account no longer exists");
    }
    throw error;
  }
}

export async function changePassword(userId: number, input: ChangePasswordInput): Promise<void> {
  const stored = await userModel.findUserPasswordById(userId);
  const passwordMatches = await bcrypt.compare(
    input.currentPassword,
    stored?.passwordHash ?? DUMMY_PASSWORD_HASH,
  );

  if (!stored || !passwordMatches) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Current password is incorrect");
  }

  const passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_COST);
  await userModel.updateUserPassword(userId, passwordHash);
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const found = await userModel.findUserForLogin(input.email);
  const passwordMatches = await bcrypt.compare(
    input.password,
    found?.passwordHash ?? DUMMY_PASSWORD_HASH,
  );

  if (!found || !passwordMatches) {
    throw new ApiError(401, "INVALID_CREDENTIALS", INVALID_CREDENTIALS_MESSAGE);
  }

  const { passwordHash, ...user } = found;
  void passwordHash;

  return { user, accessToken: signAccessToken(user) };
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
