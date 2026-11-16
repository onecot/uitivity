import { Router } from "express";
import { registerUser } from "../controllers/auth.controller.ts";
import { validate } from "../middlewares/validate.ts";
import { registerSchema } from "../validators/auth.ts";

export const authRouter = Router();

authRouter.post("/register", validate({ body: registerSchema }), registerUser);
