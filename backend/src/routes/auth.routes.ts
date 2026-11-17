import { Router } from "express";
import { getCurrentUser, loginUser, registerUser } from "../controllers/auth.controller.ts";
import { authenticate } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import { loginSchema, registerSchema } from "../validators/auth.ts";

export const authRouter = Router();

authRouter.post("/register", validate({ body: registerSchema }), registerUser);
authRouter.post("/login", validate({ body: loginSchema }), loginUser);
authRouter.get("/me", authenticate, getCurrentUser);
