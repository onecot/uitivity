import type { RequestHandler } from "express";
import {
  changePassword as changeOwnPassword,
  getCurrentUser as getCurrentUserProfile,
  login,
  register,
  updateProfile as updateOwnProfile,
} from "../services/auth.service.ts";
import { ApiError } from "../middlewares/error-handler.ts";
import type {
  ChangePasswordInput,
  LoginInput,
  ProfileUpdateInput,
  RegisterInput,
} from "../validators/auth.ts";

/** POST /api/v1/auth/register */
export const registerUser: RequestHandler = async (req, res) => {
  const result = await register(req.body as RegisterInput);
  res.status(201).json({ data: result });
};

/** POST /api/v1/auth/login */
export const loginUser: RequestHandler = async (req, res) => {
  const result = await login(req.body as LoginInput);
  res.status(200).json({ data: result });
};

/** GET /api/v1/auth/me */
export const getCurrentUser: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }

  const user = await getCurrentUserProfile(req.auth.id);
  res.status(200).json({ data: user });
};

/** PATCH /api/v1/auth/profile */
export const updateProfile: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }

  const user = await updateOwnProfile(req.auth.id, req.body as ProfileUpdateInput);
  res.status(200).json({ data: user });
};

/** POST /api/v1/auth/password */
export const changePassword: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }

  await changeOwnPassword(req.auth.id, req.body as ChangePasswordInput);
  res.status(204).send();
};
