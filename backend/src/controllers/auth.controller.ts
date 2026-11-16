import type { RequestHandler } from "express";
import { login, register } from "../services/auth.service.ts";
import type { LoginInput, RegisterInput } from "../validators/auth.ts";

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
