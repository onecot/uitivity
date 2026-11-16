import type { RequestHandler } from "express";
import { register } from "../services/auth.service.ts";
import type { RegisterInput } from "../validators/auth.ts";

/** POST /api/v1/auth/register */
export const registerUser: RequestHandler = async (req, res) => {
  const result = await register(req.body as RegisterInput);
  res.status(201).json({ data: result });
};
